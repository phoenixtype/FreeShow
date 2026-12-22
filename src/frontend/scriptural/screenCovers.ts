// Black, the logo, and one overlay on or off: what an operator reaches for between items.
// The buttons, the keys and the agent all call these, so each does the same thing.

import { get } from "svelte/store"
import type { Outputs } from "../../types/Output"
import type { OutSlide } from "../../types/Show"
import { mediaList } from "../ai/agent/mediaLibrary"
import { matchTitle } from "../ai/voice/matthias"
import { playMedia } from "../components/actions/apiHelper"
import { getActiveOutputs, getFirstActiveOutput, getOutputResolution, setOutput } from "../components/helpers/output"
import { clearOverlays, clearSlide } from "../components/output/clear"
import { outLocked, outputs, overlays, styles } from "../stores"
import { newToast } from "../utils/common"

// the slide's name is how the black box is told from other words put up without a song
const BLACK_SCREEN = "Black screen"

const isBlack = (slide: OutSlide | null | undefined) => slide?.id === "tempText" && slide.name === BLACK_SCREEN

/** true while the black box is what the slide layer shows, on a screen that is switched on */
export function isBlackScreen(all: Outputs = get(outputs)): boolean {
    // the same screens setOutput writes to, so black that went up can always be found and taken off
    return getActiveOutputs(all, true, false, true).some((id) => isBlack(all[id]?.out?.slide))
}

export function blackScreen() {
    if (get(outLocked)) return
    // the black covers the background, which stays under it for when the black comes off;
    // overlays sit above, so they go
    clearOverlays()
    const { width, height } = getOutputResolution(getFirstActiveOutput()?.id || "", get(outputs), true, "", get(styles))
    // a box of its own, so no style background or colour shows through
    setOutput("slide", { id: "tempText", name: BLACK_SCREEN, tempItems: [{ type: "text", style: `left:0px;top:0px;width:${width}px;height:${height}px;background-color: #000000;`, lines: [{ align: "", text: [{ value: "", style: "" }] }] }] })
}

/** the background that was under the black comes back; the words and overlays it replaced do not */
export function takeBlackOff() {
    if (get(outLocked) || !isBlackScreen()) return
    clearSlide()
}

/** the button and the key: one press for black, the next takes it off */
export function toggleBlack() {
    if (isBlackScreen()) takeBlackOff()
    else blackScreen()
}

/** the church's own: an overlay named for it, else a picture. Returns whether there is one. */
export function showLogo(): boolean {
    const overlay = matchTitle(
        "logo",
        Object.entries(get(overlays)).map(([id, item]) => ({ id, name: item?.name || "" }))
    )
    const picture = overlay ? null : matchTitle("logo", mediaList())
    if (get(outLocked)) return !!(overlay || picture)

    if (overlay) putOverlayUp(overlay.id)
    else if (picture) playMedia({ path: picture.id })
    return !!(overlay || picture)
}

/** the button and the key: with no logo to show, says how to make one */
export function pressLogo() {
    if (get(outLocked)) return
    if (!showLogo()) newToast("operator.no_logo")
}

/** whether an overlay is on any screen */
export const overlayIsUp = (id: string, all: Outputs = get(outputs)) => Object.values(all).some((output) => !!output?.out?.overlays?.includes(id))

/** puts one overlay up beside the others, on every screen that shows overlays; one already up stays up */
export function putOverlayUp(id: string) {
    setOutput("overlays", id, false, "", true)
}

/** takes one overlay off every screen it is on, switched on or not, and leaves the others up */
export function takeOverlayDown(id: string) {
    Object.entries(get(outputs)).forEach(([outputId, output]) => {
        if (output?.out?.overlays?.includes(id)) setOutput("overlays", id, true, outputId)
    })
}
