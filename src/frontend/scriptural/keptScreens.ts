// After the operator's window stopped and was loaded again, the screens still show what
// they did (electron/output/helpers/keptScreens.ts). This takes that state back, so the
// app carries on from it rather than from what was last saved.

import { get, type Writable } from "svelte/store"
import { Main } from "../../types/IPC/Main"
import { requestMain } from "../IPC/main"
import { activeTimers, outputDisplay, outputs, overlays, showsCache, styles, templates, timers, variables } from "../stores"

let kept: { told: { [channel: string]: any }; presenting: boolean } | null = null

/** asked first thing at startup, before the saved screens are set up again */
export async function askForKeptScreens() {
    kept = (await requestMain(Main.KEPT_SCREENS)) || null
}

/** true in a window that was loaded again: the screens are up already, so none are made anew */
export const screensWereKept = () => !!kept

/** once the saved data is in: what screens were told last wins over it */
export async function takeBackScreens() {
    if (!kept) return

    const { told, presenting } = kept
    const stores: [string, Writable<any>][] = [
        ["OUTPUTS", outputs],
        ["STYLES", styles],
        ["TEMPLATES", templates],
        ["OVERLAYS", overlays],
        ["TIMERS", timers],
        ["ACTIVE_TIMERS", activeTimers],
        ["VARIABLES", variables]
    ]
    for (const [channel, store] of stores) if (told[channel]) store.set(told[channel])
    // the shows on screen, with any change that was not saved; the rest stay as loaded
    if (told.SHOWS) showsCache.set({ ...get(showsCache), ...told.SHOWS })
    outputDisplay.set(presenting)

    await requestMain(Main.KEPT_SCREENS_TAKEN)
}
