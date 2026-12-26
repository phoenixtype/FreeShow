// Black, the logo, and one overlay on or off: what an operator reaches for between items.
// The buttons, the keys and the agent all call these, so each does the same thing.

import { get } from "svelte/store"
import type { CoveredScreens, OutData, Outputs } from "../../types/Output"
import type { Item, OutSlide } from "../../types/Show"
import { mediaList } from "../ai/agent/mediaLibrary"
import { matchTitle } from "../ai/voice/matthias"
import { playMedia } from "../components/actions/apiHelper"
import { clone } from "../components/helpers/array"
import { getActiveOutputs, getFirstActiveOutput, getOutputResolution, setOutput } from "../components/helpers/output"
import { clearOverlays, clearTimers } from "../components/output/clear"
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

// WHAT IS UNDER BLACK OR THE LOGO

// by screen: what it showed before it was covered
let covered: CoveredScreens["outs"] = {}
let logo: CoveredScreens["logo"] = {}

/** for the next start, should the app stop while a cover is up (lastScreen.ts) */
export const getCovered = (): CoveredScreens | null => (Object.keys(covered).length ? { outs: covered, logo } : null)
export function setCovered(state: CoveredScreens | null) {
    covered = state?.outs || {}
    logo = state?.logo || {}
}

const showsLogo = (out: OutData | undefined) => !isBlack(out?.slide) && (logo.overlay ? !!out?.overlays?.includes(logo.overlay) : !!logo.path && out?.background?.path === logo.path)

/** true while the logo is up in place of what it covered */
export function isLogoScreen(all: Outputs = get(outputs)): boolean {
    return Object.keys(covered).some((id) => showsLogo(all[id]?.out))
}

// new words, or an emptied screen: what was covered before is no longer what should come back
outputs.subscribe((all) => {
    Object.keys(covered).forEach((id) => {
        if (!isBlack(all?.[id]?.out?.slide) && !showsLogo(all?.[id]?.out)) delete covered[id]
    })
})

/** puts a cover up in place of the words and overlays, and keeps what they were */
function cover(putUp: () => void) {
    const before: typeof covered = {}
    getActiveOutputs(get(outputs), true, false, true).forEach((id) => {
        const { slide, background, overlays: shown, effects, transition } = get(outputs)[id]?.out || {}
        before[id] = covered[id] || clone({ slide, background, overlays: shown, effects, transition })
    })

    // a slide on a timer would come up over the cover
    clearTimers("", false)
    clearOverlays()
    if (logo.overlay) takeOverlayDown(logo.overlay)
    putUp()
    covered = before
}

/** takes black or the logo off, and brings back what was under it */
export function uncover() {
    if (get(outLocked)) return
    const under = covered
    outputs.update((all) => {
        getActiveOutputs(all, true, false, true).forEach((id) => {
            const out = all[id]?.out
            if (!out || (!isBlack(out.slide) && !under[id])) return

            const was: CoveredScreens["outs"][string] = under[id] || {}
            const added = (out.overlays || []).filter((overlay) => overlay !== logo.overlay)
            if (isBlack(out.slide) || !out.slide) {
                out.slide = was.slide || null
                out.transition = was.transition || null
            }
            if (!out.background || out.background.path === logo.path) out.background = was.background || null
            out.overlays = [...new Set([...(was.overlays || []), ...added])]
            out.effects = [...new Set([...(was.effects || []), ...(out.effects || [])])]
        })
        return all
    })
    covered = {}
}

export function blackScreen() {
    if (get(outLocked) || isBlackScreen()) return
    const { width, height } = getOutputResolution(getFirstActiveOutput()?.id || "", get(outputs), true, "", get(styles))
    // a box of its own, so no style background or colour shows through. The background stays under it
    const items: Item[] = [{ type: "text", style: `left:0px;top:0px;width:${width}px;height:${height}px;background-color: #000000;`, lines: [{ align: "", text: [{ value: "", style: "" }] }] }]
    cover(() => setOutput("slide", { id: "tempText", name: BLACK_SCREEN, tempItems: items }))
}

/** the button and the key: one press for black, the next brings back what was up */
export function toggleBlack() {
    if (get(outLocked)) return
    if (isBlackScreen()) uncover()
    else blackScreen()
}

/** the church's own: an overlay named for it, else a picture. Returns whether there is one. */
export function showLogo(): boolean {
    const overlay = matchTitle(
        "logo",
        Object.entries(get(overlays)).map(([id, item]) => ({ id, name: item?.name || "" }))
    )
    const picture = overlay ? null : matchTitle("logo", mediaList())
    if (!overlay && !picture) return false
    if (get(outLocked) || isLogoScreen()) return true

    cover(() => {
        logo = overlay ? { overlay: overlay.id } : { path: picture!.id }
        // not setOutput: that would close a PowerPoint that is to come back
        outputs.update((all) => {
            getActiveOutputs(all, true, false, true).forEach((id) => (all[id].out = { ...all[id].out, slide: null }))
            return all
        })
        if (overlay) putOverlayUp(overlay.id)
        else playMedia({ path: picture!.id })
    })
    return true
}

/** the button and the key: on, then off again; with no logo to show, says how to make one */
export function pressLogo() {
    if (get(outLocked)) return
    if (isLogoScreen()) uncover()
    else if (!showLogo()) newToast("operator.no_logo")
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
