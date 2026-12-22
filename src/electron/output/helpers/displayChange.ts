import type { Rectangle } from "electron"

// What plugging a screen in or out means for an output window. Free of Electron calls so it can be tested.

export type ConnectedDisplay = { id: number; bounds: Rectangle }

export interface OutputPlacement {
    /** where the output is meant to be shown */
    bounds: Rectangle
    /** its window is on a screen now */
    visible: boolean
    /** it was hidden because its screen was unplugged, and the operator has not switched it since */
    hiddenForUnplug: boolean
}

export function overlapArea(a: Rectangle, b: Rectangle): number {
    const width = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
    const height = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))
    return width * height
}

/** The display showing most of an area, or null when none shows any of it. Of two showing the same amount, the earlier in the list. */
export function displayShowing(area: Rectangle, displays: ConnectedDisplay[]): ConnectedDisplay | null {
    let showingMost: ConnectedDisplay | null = null
    let mostShown = 0
    for (const display of displays) {
        const shown = overlapArea(area, display.bounds)
        if (shown <= mostShown) continue
        showingMost = display
        mostShown = shown
    }
    return showingMost
}

/**
 * What a change of connected displays means for one output window.
 * "hide": the display it was on is the one just removed. Going by that display, not by where the
 * output's place falls now, leaves alone a window the operator keeps on their own screen and still
 * catches an output whose place has landed on the operator's screen.
 * "show": an output hidden that way has a display again that the operator's window is not on.
 */
export function afterDisplayChange(output: OutputPlacement, displays: ConnectedDisplay[], removedDisplay: ConnectedDisplay | null, mainWindowBounds: Rectangle | null): "hide" | "show" | "leave" {
    if (output.hiddenForUnplug) {
        const display = displayShowing(output.bounds, displays)
        const operatorDisplay = mainWindowBounds ? displayShowing(mainWindowBounds, displays) : null
        return display && display.id !== operatorDisplay?.id ? "show" : "leave"
    }

    if (!output.visible || !removedDisplay) return "leave"
    // the removed display is listed first so it wins over one that has since moved into its place
    const displayBefore = displayShowing(output.bounds, [removedDisplay, ...displays])
    return displayBefore?.id === removedDisplay.id ? "hide" : "leave"
}
