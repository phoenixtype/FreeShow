import { get } from "svelte/store"
import { errorHasOccurred, outputs, special } from "../stores"

/** anything up on any screen, also one that is not selected right now */
export function isScreenShowing(all = get(outputs)): boolean {
    return Object.values(all).some(({ enabled, stageOutput, out }) => enabled && !stageOutput && !!(out?.slide || out?.background || out?.overlays?.length || out?.effects?.length))
}

/** one wrong click must not take the words down in the middle of a service */
export function shouldAskBeforeClosing(): boolean {
    // after an error nothing is saved by itself, in case it breaks something
    return !!get(special).showClosePopup || !!get(errorHasOccurred) || isScreenShowing()
}
