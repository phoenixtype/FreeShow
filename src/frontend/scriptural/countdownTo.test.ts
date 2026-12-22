import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
vi.mock("../stores", async () => {
    const { writable } = await import("svelte/store")
    return { outLocked: writable(false), outputs: writable({}), overlays: writable({}), styles: writable({}), timers: writable({}) }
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
import { outLocked, outputs, overlays, timers } from "../stores"
import { COUNTDOWN_OVERLAY_ID, COUNTDOWN_TIMER_ID, nextTimeFor, screenCountdown, startCountdownTo, stopCountdown } from "./countdownTo"

// Sunday 27 December 2026, by the clock on the wall
const at = (hour: number, minute = 0, day = 27) => new Date(2026, 11, day, hour, minute)
const up = (id = "main") => (get(outputs) as any)[id].out.overlays || []

describe("nextTimeFor", () => {
    it("counts to the time coming next when am or pm is not said", () => {
        expect(nextTimeFor(10, 30, at(9, 50))).toEqual(at(10, 30))
        expect((nextTimeFor(10, 30, at(9, 50)).getTime() - at(9, 50).getTime()) / 60000).toBe(40)
        expect(nextTimeFor(7, 0, at(22, 0))).toEqual(at(7, 0, 28))
        expect(nextTimeFor(9, 0, at(9, 0))).toEqual(at(21, 0))
        expect(nextTimeFor(10, 30, at(11, 0))).toEqual(at(22, 30))
    })
    it("keeps to am or pm when told", () => {
        expect(nextTimeFor(9, 0, at(9, 0), "am")).toEqual(at(9, 0, 28))
        expect(nextTimeFor(9, 0, at(9, 0), "pm")).toEqual(at(21, 0))
        expect(nextTimeFor(7, 0, at(22, 0), "pm")).toEqual(at(19, 0, 28))
    })
    it("reads 12 as midnight or noon", () => {
        expect(nextTimeFor(12, 0, at(23, 30))).toEqual(at(0, 0, 28))
        expect(nextTimeFor(12, 0, at(9, 0))).toEqual(at(12, 0))
        expect(nextTimeFor(12, 0, at(9, 0), "am")).toEqual(at(0, 0, 28))
        expect(nextTimeFor(12, 15, at(9, 0), "pm")).toEqual(at(12, 15))
    })
    it("takes 0 and 13 to 23 as the 24-hour clock", () => {
        expect(nextTimeFor(19, 0, at(9, 0))).toEqual(at(19, 0))
        expect(nextTimeFor(0, 0, at(23, 30))).toEqual(at(0, 0, 28))
        expect(nextTimeFor(13, 0, at(14, 0))).toEqual(at(13, 0, 28))
    })
    it("rolls over the end of a month and a year", () => {
        expect(nextTimeFor(7, 0, at(22, 0, 31))).toEqual(new Date(2027, 0, 1, 7, 0))
    })
    it("refuses what is not on a clock", () => {
        expect(() => nextTimeFor(24, 0, at(9, 0))).toThrow(RangeError)
        expect(() => nextTimeFor(10, 60, at(9, 0))).toThrow(RangeError)
        expect(() => nextTimeFor(10.5, 0, at(9, 0))).toThrow(RangeError)
    })
})

describe("startCountdownTo", () => {
    beforeEach(() => {
        vi.useFakeTimers()
        vi.setSystemTime(at(9, 50))
        outLocked.set(false)
        outputs.set({ main: { active: true, out: { overlays: ["watermark"] } }, foyer: { active: true, out: {} } } as any)
        overlays.set({})
        timers.set({})
    })
    afterEach(() => {
        stopCountdown()
        vi.useRealTimers()
    })

    it("puts one clock timer and one overlay up, over what is showing", () => {
        expect(startCountdownTo(10, 30)).toEqual({ ok: true, at: "10:30" })
        expect(get(timers)).toEqual({ [COUNTDOWN_TIMER_ID]: { name: "operator.countdown_name", type: "clock", time: "10:30", until: expect.any(Number) } })
        const items = get(overlays)[COUNTDOWN_OVERLAY_ID].items
        expect(items[0].lines?.[0].text[0].value).toBe("operator.countdown_label")
        expect(items[1]).toMatchObject({ type: "timer", timer: { id: COUNTDOWN_TIMER_ID } })
        expect(up()).toEqual(["watermark", COUNTDOWN_OVERLAY_ID])
        expect(up("foyer")).toEqual([COUNTDOWN_OVERLAY_ID])
        expect(get(screenCountdown)).toEqual({ at: "10:30" })
    })

    it("changes the same timer the next time, and keeps how the church styled the overlay", () => {
        startCountdownTo(10, 30)
        overlays.update((all) => ({ ...all, [COUNTDOWN_OVERLAY_ID]: { ...all[COUNTDOWN_OVERLAY_ID], name: "Our countdown", items: [] } }))
        timers.update((all) => ({ ...all, [COUNTDOWN_TIMER_ID]: { ...all[COUNTDOWN_TIMER_ID], name: "Ours" } }))
        expect(startCountdownTo(11, 5, "am")).toEqual({ ok: true, at: "11:05" })
        expect(get(timers)).toEqual({ [COUNTDOWN_TIMER_ID]: { name: "Ours", type: "clock", time: "11:05", until: expect.any(Number) } })
        expect(get(overlays)).toEqual({ [COUNTDOWN_OVERLAY_ID]: expect.objectContaining({ name: "Our countdown", items: [] }) })
        expect(up()).toEqual(["watermark", COUNTDOWN_OVERLAY_ID])
    })

    it("takes itself down at zero, and not before", () => {
        startCountdownTo(10, 30)
        vi.advanceTimersByTime(40 * 60000 - 1000)
        expect(up()).toContain(COUNTDOWN_OVERLAY_ID)
        vi.advanceTimersByTime(1000)
        expect(up()).toEqual(["watermark"])
        expect(up("foyer")).toEqual([])
        expect(get(screenCountdown)).toBeNull()
    })

    it("counts to the new time only, when started again", () => {
        startCountdownTo(10, 0)
        startCountdownTo(10, 30)
        vi.advanceTimersByTime(15 * 60000)
        expect(up()).toContain(COUNTDOWN_OVERLAY_ID)
    })

    it("comes down when stopped, and leaves other overlays up", () => {
        startCountdownTo(10, 30)
        stopCountdown()
        expect(up()).toEqual(["watermark"])
        expect(get(screenCountdown)).toBeNull()
    })

    it("knows it is down when the overlays were cleared another way", () => {
        startCountdownTo(10, 30)
        outputs.set({ main: { active: true, out: { overlays: [] } } } as any)
        expect(get(screenCountdown)).toBeNull()
    })

    it("does nothing on a locked screen, and says why", () => {
        outLocked.set(true)
        expect(startCountdownTo(10, 30)).toEqual({ ok: false, reason: "operator.screen_locked" })
        expect(get(timers)).toEqual({})
        expect(up()).toEqual(["watermark"])
        outLocked.set(false)
        startCountdownTo(10, 30)
        outLocked.set(true)
        stopCountdown()
        expect(up()).toContain(COUNTDOWN_OVERLAY_ID)
        outLocked.set(false)
    })

    it("refuses what is not a time", () => {
        expect(startCountdownTo(25, 0)).toEqual({ ok: false, reason: "operator.countdown_not_a_time" })
        expect(get(timers)).toEqual({})
        expect(up()).toEqual(["watermark"])
    })

    it("runs past midnight, for a crossover night", () => {
        vi.setSystemTime(at(23, 50))
        expect(startCountdownTo(0, 0)).toEqual({ ok: true, at: "00:00" })
        const midnight = new Date(at(23, 50).getTime() + 10 * 60 * 1000)
        expect((get(timers) as any)[COUNTDOWN_TIMER_ID]).toMatchObject({ type: "clock", time: "00:00", until: midnight.getTime() })
        // still up a minute before midnight, down at midnight
        vi.advanceTimersByTime(9 * 60 * 1000)
        expect(up()).toContain(COUNTDOWN_OVERLAY_ID)
        vi.advanceTimersByTime(60 * 1000)
        expect(up()).not.toContain(COUNTDOWN_OVERLAY_ID)
    })
})
