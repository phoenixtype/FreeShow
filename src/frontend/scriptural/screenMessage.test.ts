import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
vi.mock("../stores", async () => {
    const { writable } = await import("svelte/store")
    return { outLocked: writable(false), outputs: writable({}), overlays: writable({}), styles: writable({}) }
})
vi.mock("../utils/language", () => ({ translateText: (key: string) => key }))
vi.mock("../utils/common", () => ({ newToast: vi.fn() }))
vi.mock("../ai/agent/mediaLibrary", () => ({ mediaList: () => [] }))
vi.mock("../components/actions/apiHelper", () => ({ playMedia: vi.fn() }))
vi.mock("../components/output/clear", () => ({ clearOverlays: vi.fn(), clearSlide: vi.fn() }))
// the app's own setOutput for overlays: add keeps what is up, toggle takes one off the screen named
vi.mock("../components/helpers/output", async () => {
    const { get } = await import("svelte/store")
    const { outputs } = (await import("../stores")) as any
    const all = () => get(outputs) as any
    const active = () => Object.keys(all()).filter((id) => all()[id].active)
    return {
        getActiveOutputs: active,
        getFirstActiveOutput: () => ({ id: active()[0], ...all()[active()[0]] }),
        getOutputResolution: () => ({ width: 1920, height: 1080 }),
        setOutput: (type: string, data: any, toggle = false, outputId = "", add = false) =>
            outputs.update((screens: any) => {
                for (const id of outputId ? [outputId] : active()) {
                    const up: string[] = screens[id].out.overlays || []
                    if (type !== "overlays" || Array.isArray(data)) screens[id].out[type] = data
                    else if (toggle && up.includes(data)) screens[id].out.overlays = up.filter((overlay) => overlay !== data)
                    else screens[id].out.overlays = toggle || add ? [...new Set([...up, data])] : [data]
                }
                return screens
            })
    }
})
import { get } from "svelte/store"
import { outLocked, outputs, overlays } from "../stores"
import { clearScreenMessage, MESSAGE_LIMIT, SCREEN_MESSAGE_ID, screenMessage, showScreenMessage } from "./screenMessage"

const up = (id = "main") => (get(outputs) as any)[id].out.overlays || []
const words = () => get(overlays)[SCREEN_MESSAGE_ID].items[0].lines![0].text[0]
const NOW = new Date(2026, 11, 27, 10, 0).getTime()

beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
    outLocked.set(false)
    overlays.set({})
    outputs.set({ main: { active: true, out: { slide: { id: "amazing" }, overlays: ["watermark"] } }, foyer: { active: true, out: {} } } as any)
})
afterEach(() => {
    clearScreenMessage()
    vi.useRealTimers()
})

describe("a message on the screen", () => {
    it("goes up over what is showing, on every screen that is on", () => {
        expect(get(screenMessage)).toBeNull()
        expect(showScreenMessage("  A parent is needed in the nursery ")).toEqual({ ok: true })
        expect(words().value).toBe("A parent is needed in the nursery")
        expect(get(overlays)[SCREEN_MESSAGE_ID].name).toBe("operator.message_overlay")
        expect(up()).toEqual(["watermark", SCREEN_MESSAGE_ID])
        expect(up("foyer")).toEqual([SCREEN_MESSAGE_ID])
        expect((get(outputs) as any).main.out.slide).toEqual({ id: "amazing" })
        expect(get(screenMessage)).toEqual({ text: "A parent is needed in the nursery", endsAt: NOW + 30_000 })
    })

    it("takes itself down when the time is up, and not before", () => {
        showScreenMessage("Please move your car: ABC 123", 120)
        vi.advanceTimersByTime(119_000)
        expect(up()).toContain(SCREEN_MESSAGE_ID)
        vi.advanceTimersByTime(1000)
        expect(up()).toEqual(["watermark"])
        expect(up("foyer")).toEqual([])
        expect(get(screenMessage)).toBeNull()
    })

    it("stays until it is taken down when the time is 0", () => {
        showScreenMessage("The service starts in 5 minutes", 0)
        expect(get(screenMessage)).toEqual({ text: "The service starts in 5 minutes", endsAt: null })
        vi.advanceTimersByTime(24 * 3600_000)
        expect(up()).toContain(SCREEN_MESSAGE_ID)
        clearScreenMessage()
        expect(up()).toEqual(["watermark"])
        expect(get(screenMessage)).toBeNull()
    })

    it("replaces the words and starts the time again", () => {
        showScreenMessage("First", 30)
        vi.advanceTimersByTime(20_000)
        showScreenMessage("Second", 30)
        expect(get(screenMessage)).toEqual({ text: "Second", endsAt: NOW + 50_000 })
        vi.advanceTimersByTime(20_000)
        expect(up()).toEqual(["watermark", SCREEN_MESSAGE_ID])
        vi.advanceTimersByTime(10_000)
        expect(up()).toEqual(["watermark"])
        // a timed message replaced by one that stays is not taken down by the old time
        showScreenMessage("Third", 30)
        showScreenMessage("Fourth", 0)
        vi.advanceTimersByTime(60_000)
        expect(up()).toContain(SCREEN_MESSAGE_ID)
    })

    it("keeps the one overlay as the church styled it, and changes only its words", () => {
        showScreenMessage("First")
        overlays.update((all) => {
            const overlay = all[SCREEN_MESSAGE_ID]
            overlay.name = "Notices"
            overlay.items = [{ style: "left:0px;top:0px;width:200px;height:200px;" }, { ...overlay.items[0], style: "left:10px;top:20px;width:900px;height:200px;", lines: [{ align: "text-align: left;", text: [{ value: "First", style: "font-size:90px;color:#FFD166;" }] }] }]
            return all
        })
        showScreenMessage("Second")
        expect(Object.keys(get(overlays))).toEqual([SCREEN_MESSAGE_ID])
        const overlay = get(overlays)[SCREEN_MESSAGE_ID]
        expect(overlay.name).toBe("Notices")
        expect(overlay.items).toEqual([{ style: "left:0px;top:0px;width:200px;height:200px;" }, expect.objectContaining({ style: "left:10px;top:20px;width:900px;height:200px;", lines: [{ align: "text-align: left;", text: [{ value: "Second", style: "font-size:90px;color:#FFD166;" }] }] })])
        expect(get(screenMessage)?.text).toBe("Second")
    })

    it("puts its words back when the church took the text box out of the overlay", () => {
        showScreenMessage("First")
        overlays.update((all) => ({ ...all, [SCREEN_MESSAGE_ID]: { ...all[SCREEN_MESSAGE_ID], items: [] } }))
        showScreenMessage("Second")
        expect(words().value).toBe("Second")
    })

    it("refuses no words", () => {
        expect(showScreenMessage("")).toEqual({ ok: false, reason: "operator.message_empty" })
        expect(showScreenMessage(" \n\t ")).toEqual({ ok: false, reason: "operator.message_empty" })
        expect(get(overlays)).toEqual({})
        expect(up()).toEqual(["watermark"])
    })

    it("does nothing on a locked screen, and says why", () => {
        outLocked.set(true)
        expect(showScreenMessage("Hello")).toEqual({ ok: false, reason: "operator.screen_locked" })
        expect(up()).toEqual(["watermark"])
        outLocked.set(false)
        showScreenMessage("Hello", 0)
        outLocked.set(true)
        clearScreenMessage()
        expect(up()).toContain(SCREEN_MESSAGE_ID)
        outLocked.set(false)
    })

    it("comes down at its time even when the screen was locked after it went up", () => {
        showScreenMessage("Hello", 30)
        outLocked.set(true)
        vi.advanceTimersByTime(30_000)
        expect(up()).toEqual(["watermark"])
        outLocked.set(false)
    })

    it("keeps to one line of at most 140 characters", () => {
        showScreenMessage("Line one\nline   two")
        expect(words().value).toBe("Line one line two")
        showScreenMessage("word ".repeat(40))
        expect(MESSAGE_LIMIT).toBe(140)
        expect(get(screenMessage)?.text).toHaveLength(139)
        expect(get(screenMessage)?.text.endsWith("word")).toBe(true)
        // the cut never leaves half an emoji, which would show as a broken character
        showScreenMessage("x".repeat(139) + "\u{1F600}")
        expect(get(screenMessage)?.text).toBe("x".repeat(139))
    })

    it("shows markup as the words typed, never as markup", () => {
        showScreenMessage('<img src=x onerror=alert(1)> Tom & "Jerry"')
        expect(words().value).toBe("&lt;img src=x onerror=alert(1)&gt; Tom &amp; &quot;Jerry&quot;")
        expect(get(screenMessage)?.text).toBe('<img src=x onerror=alert(1)> Tom & "Jerry"')
    })

    it("knows it is down when the overlays were cleared another way", () => {
        showScreenMessage("Hello", 0)
        outputs.update((all: any) => ({ ...all, main: { ...all.main, out: { ...all.main.out, overlays: [] } }, foyer: { ...all.foyer, out: {} } }))
        expect(get(screenMessage)).toBeNull()
    })

    it("stays 30 seconds when the time given is no time, so it cannot stay up by mistake", () => {
        showScreenMessage("Hello", Number.NaN)
        expect(get(screenMessage)?.endsAt).toBe(NOW + 30_000)
        showScreenMessage("Hello", -5)
        expect(get(screenMessage)?.endsAt).toBe(NOW + 30_000)
    })
})
