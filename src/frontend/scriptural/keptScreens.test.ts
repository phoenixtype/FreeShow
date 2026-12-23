import { beforeEach, describe, expect, it, vi } from "vitest"
const { requestMain } = vi.hoisted(() => ({ requestMain: vi.fn() }))
vi.mock("../IPC/main", () => ({ requestMain }))
vi.mock("../stores", async () => {
    const { writable } = await import("svelte/store")
    return { outputs: writable({}), styles: writable({}), templates: writable({}), overlays: writable({}), showsCache: writable({}), timers: writable({}), activeTimers: writable([]), variables: writable({}), outputDisplay: writable(false) }
})
import { get } from "svelte/store"
import { activeTimers, outputDisplay, outputs, showsCache, styles } from "../stores"
import { askForKeptScreens, screensWereKept, takeBackScreens } from "./keptScreens"

const calls = () => requestMain.mock.calls.map(([id]) => id)

beforeEach(() => {
    requestMain.mockReset()
    outputs.set({ main: { name: "Primary" } } as any)
    styles.set({ default: { name: "Saved" } } as any)
    showsCache.set({ other: { name: "Already open" } } as any)
    activeTimers.set([])
    outputDisplay.set(false)
})

describe("a window that was loaded again", () => {
    it("takes back what was on screen, including what was not saved yet", async () => {
        requestMain.mockResolvedValueOnce({ presenting: true, told: { OUTPUTS: { main: { name: "Primary", out: { slide: { id: "s1" } } } }, STYLES: { default: { name: "Christmas" } }, SHOWS: { s1: { name: "Joy" } }, ACTIVE_TIMERS: [{ id: "t" }] } })
        await askForKeptScreens()
        expect(screensWereKept()).toBe(true)
        await takeBackScreens()

        expect((get(outputs) as any).main.out.slide.id).toBe("s1")
        expect((get(styles) as any).default.name).toBe("Christmas")
        expect(Object.keys(get(showsCache)).sort()).toEqual(["other", "s1"])
        expect(get(activeTimers)).toHaveLength(1)
        expect(get(outputDisplay)).toBe(true)
        // only then do the screens listen again
        expect(calls()).toEqual(["KEPT_SCREENS", "KEPT_SCREENS_TAKEN"])
    })

    it("leaves a normal start exactly as it was", async () => {
        requestMain.mockResolvedValueOnce(null)
        await askForKeptScreens()
        expect(screensWereKept()).toBe(false)
        await takeBackScreens()
        expect((get(styles) as any).default.name).toBe("Saved")
        expect(calls()).toEqual(["KEPT_SCREENS"])
    })
})
