import { beforeEach, describe, expect, it, vi } from "vitest"
const theme = vi.hoisted(() => ({ worn: null as any, apply: vi.fn(), remove: vi.fn() }))
const check = vi.hoisted(() => ({ found: [] as any[] }))
vi.mock("../../stores", async () => {
    const { writable } = await import("svelte/store")
    return { outLocked: writable(false) }
})
vi.mock("../../scriptural/applyServiceTheme", () => ({ activeServiceTheme: () => theme.worn, applyServiceTheme: theme.apply, removeServiceTheme: theme.remove }))
const screen = vi.hoisted(() => ({ show: vi.fn(), clear: vi.fn(), start: vi.fn(), stop: vi.fn() }))
vi.mock("../../scriptural/screenMessage", () => ({ showScreenMessage: screen.show, clearScreenMessage: screen.clear }))
vi.mock("../../scriptural/countdownTo", () => ({ startCountdownTo: screen.start, stopCountdown: screen.stop }))
vi.mock("../../scriptural/serviceFacts", () => ({ runServiceCheck: async () => check.found }))
vi.mock("../../utils/language", () => ({ translateText: (key: string, _: any, fill: string[] = []) => [key, ...fill].join(" ") }))
import { outLocked } from "../../stores"
import { serviceTools } from "./serviceTools"

const run = (name: string, args: any = {}) => serviceTools.find((tool) => tool.name === name)!.run(args) as Promise<any>

beforeEach(() => {
    outLocked.set(false)
    theme.worn = null
    theme.apply.mockReset()
    theme.apply.mockImplementation(async (id: string, option: number) => ({ ok: true, option, backgroundSaved: true, theme: { id } }))
    theme.remove.mockReset()
    theme.remove.mockReturnValue(true)
})

describe("set_theme", () => {
    it("lists the themes with their backgrounds when none is named", async () => {
        const listed = await run("set_theme")
        expect(listed.themes.find((a: any) => a.name === "Christmas").backgrounds).toContain("Night sky")
        expect(listed.on_now).toBeNull()
        expect(theme.apply).not.toHaveBeenCalled()
    })

    it("puts on the theme by what it was called, with its first background", async () => {
        expect(await run("set_theme", { theme: "the Christmas theme" })).toEqual({ theme: "Christmas", background: "Night sky" })
        expect(theme.apply).toHaveBeenCalledWith("christmas", 0, true)
    })

    it("takes a named background and a still picture", async () => {
        await run("set_theme", { theme: "christmas", background: "warm lights", moving: false })
        expect(theme.apply).toHaveBeenCalledWith("christmas", 1, false)
    })

    it("says which themes and backgrounds there are when the name is not one", async () => {
        await expect(run("set_theme", { theme: "halloween" })).rejects.toThrow(/Christmas/)
        await expect(run("set_theme", { theme: "christmas", background: "lava" })).rejects.toThrow(/Night sky/)
    })

    it("says so when the background could not be saved", async () => {
        theme.apply.mockResolvedValue({ ok: true, option: 0, backgroundSaved: false })
        expect((await run("set_theme", { theme: "easter" })).note).toMatch(/offline/)
    })

    it("takes the theme off, and says when none was on", async () => {
        expect(await run("set_theme", { off: true })).toEqual({ theme: null })
        theme.remove.mockReturnValue(false)
        await expect(run("set_theme", { off: true })).rejects.toThrow("No theme is on.")
    })

    it("leaves a locked screen alone", async () => {
        outLocked.set(true)
        await expect(run("set_theme", { theme: "christmas" })).rejects.toThrow(/locked/)
        await expect(run("set_theme", { off: true })).rejects.toThrow(/locked/)
        expect(theme.apply).not.toHaveBeenCalled()
    })
})

describe("check_service", () => {
    it("gives what to fix, what is worth knowing and what is fine, as sentences", async () => {
        check.found = [
            { id: "media", level: "fix", key: "media_missing", fill: ["a.mp4"] },
            { id: "internet", level: "note", key: "offline", fill: [] },
            { id: "bible", level: "ok", key: "bible_ok", fill: ["2"] }
        ]
        expect(await run("check_service")).toEqual({ ready: false, fix: ["ready.media_missing a.mp4"], good_to_know: ["ready.offline"], fine: ["ready.bible_ok 2"] })
    })

    it("is ready when nothing needs fixing, and changes nothing", async () => {
        check.found = [{ id: "bible", level: "ok", key: "bible_ok", fill: ["1"] }]
        expect((await run("check_service")).ready).toBe(true)
        expect(serviceTools.find((tool) => tool.name === "check_service")?.readOnly).toBe(true)
    })
})

describe("show_message", () => {
    beforeEach(() => {
        Object.values(screen).forEach((mock) => mock.mockReset())
        screen.show.mockReturnValue({ ok: true })
        screen.start.mockReturnValue({ ok: true, at: "10:30" })
    })

    it("puts the words up for the usual time, or for the time given", async () => {
        expect(await run("show_message", { text: " A parent is needed in the nursery " })).toEqual({ message: "A parent is needed in the nursery" })
        expect(screen.show).toHaveBeenCalledWith(" A parent is needed in the nursery ", undefined)
        await run("show_message", { text: "Please move your car", seconds: 0 })
        expect(screen.show).toHaveBeenLastCalledWith("Please move your car", 0)
    })

    it("passes on why a message was refused", async () => {
        screen.show.mockReturnValue({ ok: false, reason: "Type the message first." })
        await expect(run("show_message", { text: "" })).rejects.toThrow("Type the message first.")
    })

    it("takes it down, and leaves a locked screen alone", async () => {
        expect(await run("show_message", { off: true })).toEqual({ message: null })
        expect(screen.clear).toHaveBeenCalled()
        outLocked.set(true)
        await expect(run("show_message", { text: "x" })).rejects.toThrow(/locked/)
    })
})

describe("countdown_to", () => {
    it("starts a countdown to the clock time and says the time back", async () => {
        screen.start.mockReturnValue({ ok: true, at: "10:30" })
        expect(await run("countdown_to", { hour: 10, minute: 30 })).toEqual({ countdown_to: "10:30" })
        expect(screen.start).toHaveBeenCalledWith(10, 30, undefined)
        await run("countdown_to", { hour: 6, meridiem: "pm" })
        expect(screen.start).toHaveBeenLastCalledWith(6, 0, "pm")
    })

    it("refuses a time that is not on a clock", async () => {
        await expect(run("countdown_to", { hour: 25, minute: 0 })).rejects.toThrow(/hour and a minute/)
        await expect(run("countdown_to", { hour: 10, minute: 75 })).rejects.toThrow(/hour and a minute/)
    })

    it("takes it down", async () => {
        expect(await run("countdown_to", { off: true })).toEqual({ countdown: null })
        expect(screen.stop).toHaveBeenCalled()
    })
})
