import { EventEmitter } from "events"
import type { WebContents } from "electron"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { recoverFrozenWindow, shouldReload } from "./recovery"

describe("shouldReload", () => {
    const now = 10_000_000

    it("loads a crashed or out-of-memory page again", () => {
        expect(shouldReload("crashed", [], now)).toBe(true)
        expect(shouldReload("oom", [], now)).toBe(true)
        expect(shouldReload("killed", [], now)).toBe(true)
    })
    it("leaves a page that was closed on purpose", () => {
        expect(shouldReload("clean-exit", [], now)).toBe(false)
    })
    it("stops after three in five minutes, and tries again later", () => {
        expect(shouldReload("crashed", [now - 1000, now - 2000, now - 3000], now)).toBe(false)
        expect(shouldReload("crashed", [now - 301_000, now - 302_000, now - 303_000], now)).toBe(true)
    })
})

describe("recoverFrozenWindow", () => {
    // stands in for an output window's page: it reports like one, and records being ended
    function watchedPage() {
        const page = Object.assign(new EventEmitter(), { closed: false, isDestroyed: () => page.closed, forcefullyCrashRenderer: vi.fn() })
        const report = vi.fn()
        recoverFrozenWindow(page as unknown as WebContents, report)
        return { page, report }
    }

    beforeEach(() => {
        vi.useFakeTimers()
    })
    afterEach(() => {
        vi.useRealTimers()
    })

    it("ends a page that stays frozen for ten seconds, which gets it loaded again", () => {
        const { page, report } = watchedPage()
        page.emit("unresponsive")

        vi.advanceTimersByTime(9_999)
        expect(page.forcefullyCrashRenderer).not.toHaveBeenCalled()

        vi.advanceTimersByTime(1)
        expect(page.forcefullyCrashRenderer).toHaveBeenCalledTimes(1)
        expect(report).toHaveBeenCalledTimes(1)
    })

    it("leaves a page that answers again in time", () => {
        const { page, report } = watchedPage()
        page.emit("unresponsive")
        vi.advanceTimersByTime(6_000)
        page.emit("responsive")

        vi.advanceTimersByTime(60_000)
        expect(page.forcefullyCrashRenderer).not.toHaveBeenCalled()
        expect(report).not.toHaveBeenCalled()
    })

    it("counts the ten seconds from the first report, not from a repeat of it", () => {
        const { page } = watchedPage()
        page.emit("unresponsive")
        vi.advanceTimersByTime(6_000)
        page.emit("unresponsive")

        vi.advanceTimersByTime(4_000)
        expect(page.forcefullyCrashRenderer).toHaveBeenCalledTimes(1)
    })

    it("does not end a page that has ended by itself and is being loaded again", () => {
        const { page } = watchedPage()
        page.emit("unresponsive")
        page.emit("render-process-gone")

        vi.advanceTimersByTime(60_000)
        expect(page.forcefullyCrashRenderer).not.toHaveBeenCalled()
    })

    it("does nothing once the window is closed", () => {
        const { page } = watchedPage()
        page.emit("unresponsive")
        page.closed = true
        page.emit("destroyed")

        vi.advanceTimersByTime(60_000)
        expect(page.forcefullyCrashRenderer).not.toHaveBeenCalled()
    })

    it("keeps watching after a page was ended once", () => {
        const { page } = watchedPage()
        page.emit("unresponsive")
        vi.advanceTimersByTime(10_000)
        page.emit("render-process-gone")
        page.emit("unresponsive")
        vi.advanceTimersByTime(10_000)

        expect(page.forcefullyCrashRenderer).toHaveBeenCalledTimes(2)
    })
})
