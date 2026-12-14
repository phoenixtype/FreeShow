import { readFileSync } from "node:fs"
import { join } from "node:path"
import { beforeEach, describe, expect, it, vi } from "vitest"

const server = vi.hoisted(() => ({ calls: [] as { path: string; init: any }[], answer: (_path: string): any => [], invoked: [] as { name: string; body: any }[], reply: { ok: true, status: 200, data: {} as any } }))
vi.mock("./connection", () => {
    class ScripturalError extends Error {}
    const rest = async (path: string, init: any = {}) => {
        server.calls.push({ path, init })
        return { data: server.answer(path) }
    }
    const invoke = async (name: string, body: any) => {
        server.invoked.push({ name, body })
        return server.reply
    }
    return { ScripturalError, churchLibrary: { getSession: () => ({ access_token: "a.e30.b" }), rest, invoke } }
})

import { deleteAccount, deleteChurch, exportSongs, isLive, PLANS, planState, priceId, rolesICanGive } from "./churchAccount"

describe("the church's plan", () => {
    const row = (plan: string, status: string | null, billed: boolean) => ({ plan, max_members: 10, status, billed })

    it("says when a payment failed", () => {
        expect(planState(row("church", "past_due", true)).paymentFailed).toBe(true)
        expect(planState(row("free", "unpaid", true)).paymentFailed).toBe(true)
        expect(planState(row("church", "active", true)).paymentFailed).toBe(false)
    })
    it("offers no billing page for a plan given by hand", () => {
        const given = planState(row("multi_campus", "active", false))
        expect([given.plan, given.comped, given.canManageBilling]).toEqual(["multi_campus", true, false])
        expect(planState(row("church", "active", true)).canManageBilling).toBe(true)
        expect(planState(row("free", null, false)).canManageBilling).toBe(false)
        expect(planState(undefined).plan).toBe("free")
    })
    it("reads the plan through church_plan_state, never the Stripe ids members cannot read", () => {
        const source = readFileSync(join(__dirname, "churchAccount.ts"), "utf8")
        expect(source).toContain('"church_plan_state"')
        expect(source).not.toContain("stripe_subscription_id")
    })
    it("can buy both paid plans, monthly or yearly", () => {
        expect(PLANS.map((p) => [p.monthly, p.yearly])).toEqual([
            [19, 190],
            [49, 490]
        ])
        expect(priceId("church", false)).toBe("church_monthly")
        expect(priceId("multi_campus", true)).toBe("multi_campus_yearly")
    })
})

// the last case before "from current_plan" in church_limits_internal
const AI_REQUESTS = /when 'multi_campus' then (\d+) when 'church' then (\d+) else (\d+) end\s+from current_plan/

describe("what Multi-campus is said to add", () => {
    const file = (path: string) => readFileSync(join(__dirname, "../../..", path), "utf8")
    const limits = file("supabase/migrations/20261214120000_free_plan_ai_and_plan_state.sql")
    const [, manyPeople, people] = limits.match(/when 'multi_campus' then (\d+) when 'church' then (\d+) else 3 end/)!
    const [, manyAsks, asks] = limits.match(AI_REQUESTS)!
    const spoken = (n: string) => Number(n).toLocaleString("en-US")
    const section = file("site/pricing/index.html").split("<h2>Multi-campus")[1].split("</ul>")[0]

    it("is, on the pricing page and in the app, the real extra room and nothing else", () => {
        for (const text of [section, PLANS.find((p) => p.id === "multi_campus")!.includes]) {
            expect(text).toContain(`${manyPeople} people instead of ${people}`)
            expect(text).toContain(`${spoken(manyAsks)} Scriptural AI requests a month instead of ${spoken(asks)}`)
            // songs are already unlimited on Church, and media sync is not sold
            expect(text).not.toMatch(/more songs|storage|media|\d\s?GB|per campus|across campuses/i)
        }
    })
})

describe("what Free is said to include", () => {
    const file = (path: string) => readFileSync(join(__dirname, "../../..", path), "utf8")
    const [, , , freeAsks] = file("supabase/migrations/20261214120000_free_plan_ai_and_plan_state.sql").match(AI_REQUESTS)!

    it("is the free allowance the database gives", () => {
        const free = file("site/pricing/index.html").split("<h2>Free</h2>")[1].split("</ul>")[0]
        expect(free).toContain(`${Number(freeAsks).toLocaleString("en-US")} Scriptural AI requests a month`)
    })
})

describe("people", () => {
    it("lets only the owner make admins, and nobody make an owner", () => {
        expect(rolesICanGive("owner")).toEqual(["admin", "editor", "viewer"])
        expect(rolesICanGive("admin")).toEqual(["editor", "viewer"])
        expect(rolesICanGive("editor")).toEqual([])
    })
})

describe("during a meeting", () => {
    it("counts as live while any screen shows something", () => {
        expect(isLive({ a: { out: { slide: null } } })).toBe(false)
        expect(isLive({ a: { out: {} }, b: { out: { slide: { id: "s" } } } })).toBe(true)
    })
})

describe("deleting and exporting", () => {
    beforeEach(() => {
        server.calls.length = 0
        server.invoked.length = 0
        server.reply = { ok: true, status: 200, data: { deleted: true } }
    })

    it("asks the server to delete the church by its typed name", async () => {
        await deleteChurch("c1", "Grace Church")
        expect(server.invoked[0]).toEqual({ name: "church-delete", body: { scope: "church", churchId: "c1", confirmName: "Grace Church" } })
    })
    it("shows the server's reason when the account cannot be deleted", async () => {
        server.reply = { ok: false, status: 409, data: { message: "Make someone else the owner of Grace first." } }
        await expect(deleteAccount()).rejects.toThrow("Make someone else the owner of Grace first.")
    })
    it("exports every song, a page at a time", async () => {
        const page = Array.from({ length: 1000 }, (_, i) => ({ id: String(i).padStart(4, "0"), title: "Song" }))
        server.answer = (path) => (path.includes("id=gt.0999") ? [{ id: "1000", title: "Last" }] : page)
        const file = JSON.parse(await exportSongs("c1", "Grace Church"))
        expect(file.church).toBe("Grace Church")
        expect(file.songs).toHaveLength(1001)
        expect(server.calls[0].path).toContain("deleted_at=is.null")
    })
})
