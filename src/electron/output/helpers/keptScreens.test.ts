import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { KeptScreens } from "./keptScreens"

beforeEach(() => {
    vi.useFakeTimers()
    KeptScreens.forget()
})
afterEach(() => vi.useRealTimers())

const words = { channel: "OUTPUTS", data: { main: { out: { slide: { id: "s1" } } } } }

describe("screens while the operator's window is loaded again", () => {
    it("gives back the last thing screens were told on each channel", () => {
        KeptScreens.remember({ channel: "OUTPUTS", data: {} })
        KeptScreens.remember(words)
        KeptScreens.remember({ channel: "STYLES", data: { default: { name: "Default" } } })
        KeptScreens.hold()
        expect(KeptScreens.kept()).toEqual({ OUTPUTS: words.data, STYLES: { default: { name: "Default" } } })
    })

    it("gives nothing back when nothing is held, as on a normal start", () => {
        KeptScreens.remember(words)
        expect(KeptScreens.isHeld()).toBe(false)
        expect(KeptScreens.kept()).toBeNull()
    })

    it("does not take what is meant for one screen only as what every screen was told", () => {
        KeptScreens.remember({ channel: "DRAW", data: { id: "main", data: null } })
        KeptScreens.hold()
        expect(KeptScreens.kept()).toEqual({})
    })

    it("lets go when the new window has taken them back", () => {
        KeptScreens.hold()
        KeptScreens.release()
        expect(KeptScreens.isHeld()).toBe(false)
    })

    it("lets go by itself if the new window never asks, so screens are not frozen for good", () => {
        KeptScreens.hold()
        vi.advanceTimersByTime(29_000)
        expect(KeptScreens.isHeld()).toBe(true)
        vi.advanceTimersByTime(2_000)
        expect(KeptScreens.isHeld()).toBe(false)
    })

    it("counts the time again for a window that stopped a second time", () => {
        KeptScreens.hold()
        vi.advanceTimersByTime(20_000)
        KeptScreens.hold()
        vi.advanceTimersByTime(20_000)
        expect(KeptScreens.isHeld()).toBe(true)
    })
})
