// A window whose page dies (out of memory, a graphics driver fault) is loaded
// again, so an operator is never left with a white window or a black screen
// in the middle of a meeting.

import type { WebContents } from "electron"

const WINDOW_MS = 5 * 60 * 1000
const MAX_RELOADS = 3

/** Whether to load a dead page again: not after a normal exit, and not for one that keeps dying. */
export function shouldReload(reason: string, earlier: number[], now: number): boolean {
    // "killed" is included: it is how the system ends a page when memory runs out
    if (reason === "clean-exit") return false
    return earlier.filter((at) => now - at < WINDOW_MS).length < MAX_RELOADS
}

export function recoverWindow(contents: WebContents, report: (message: string) => void, beforeReload: () => void = () => undefined) {
    const reloads: number[] = []
    contents.on("render-process-gone", (_event, details) => {
        const now = Date.now()
        const again = shouldReload(details.reason, reloads, now)
        report(`A window stopped (${details.reason}, code ${details.exitCode})${again ? ", loading it again" : ""}`)
        if (!again) return

        reloads.push(now)
        beforeReload()
        // after the event returns: reloading from inside it can crash the app
        setTimeout(() => {
            if (!contents.isDestroyed()) contents.reload()
        }, 500)
    })
}

const FROZEN_MS = 10 * 1000

/**
 * A frozen page is still alive, so recoverWindow never hears of it and the screen keeps its last picture.
 * One that stays frozen is ended here, which recoverWindow answers by loading it again, within its limit.
 * For the windows that draw a screen only: the operator's window can be busy this long with an import.
 */
export function recoverFrozenWindow(contents: WebContents, report: (message: string) => void) {
    let frozenTimer: NodeJS.Timeout | null = null
    const stopWaiting = () => {
        if (frozenTimer) clearTimeout(frozenTimer)
        frozenTimer = null
    }

    contents.on("unresponsive", () => {
        if (frozenTimer) return
        frozenTimer = setTimeout(() => {
            frozenTimer = null
            if (contents.isDestroyed()) return
            report("A screen window stopped responding, ending it so it is loaded again")
            contents.forcefullyCrashRenderer()
        }, FROZEN_MS)
    })
    contents.on("responsive", stopWaiting)
    // every reload here follows the page ending (recoverWindow): the wait belonged to the page that is gone
    contents.on("render-process-gone", stopWaiting)
    contents.on("destroyed", stopWaiting)
}
