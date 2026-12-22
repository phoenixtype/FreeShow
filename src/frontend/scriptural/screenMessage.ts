// A message for the room over whatever is showing: a nursery call, "please move your car".
// It is one overlay with a fixed id, so a church styles it once in the overlay editor and
// every later message keeps that style.

import { derived, get, writable, type Readable } from "svelte/store"
import type { Item, Overlay } from "../../types/Show"
import { outLocked, outputs, overlays } from "../stores"
import { escapeHtml } from "../utils/escapeHtml"
import { translateText } from "../utils/language"
import { overlayIsUp, putOverlayUp, takeOverlayDown } from "./screenCovers"

export const SCREEN_MESSAGE_ID = "screen_message"
/** what a room reads at a glance: about three lines of the band */
export const MESSAGE_LIMIT = 140

const USUAL_SECONDS = 30
// longer than any service; setTimeout fires at once when asked to wait more than about 24 days
const LONGEST_SECONDS = 24 * 3600

// On the 1920 × 1080 canvas. The box is the safe width, see-through, and ends 86px above the
// bottom edge; the words sit at its foot and carry the dark band themselves, so the band is as
// wide as its words and a long message grows upward.
const WORDS_ITEM = "words"
const BAND_BOX = "left:96px;top:594px;width:1728px;height:400px;"
const BAND_WORDS = "display:inline-block;padding:20px 48px;border-radius:28px;background-color:rgb(0 0 0 / 0.72);color:#FFFFFF;font-size:60px;font-weight:600;line-height:1.25;"

const band = (words: string): Item => ({ id: WORDS_ITEM, type: "text", style: BAND_BOX, align: "align-items:flex-end;", lines: [{ align: "text-align: center;", text: [{ value: words, style: BAND_WORDS }] }] })

/** the text box the message goes in: the one made here, else the first a restyled overlay has */
function wordsItemIndex(overlay: Overlay): number {
    const hasLines = (item: Item) => (item?.type || "text") === "text" && !!item.lines?.length
    const made = overlay.items.findIndex((item) => item?.id === WORDS_ITEM && hasLines(item))
    return made >= 0 ? made : overlay.items.findIndex(hasLines)
}

/** the same overlay with other words: the box, the line and the text keep their style */
function withWords(overlay: Overlay, words: string): Overlay {
    const at = wordsItemIndex(overlay)
    if (at < 0) return { ...overlay, items: [...overlay.items, band(words)] }

    const item = { ...overlay.items[at] }
    // a size fitted to the old words is worked out again for the new ones
    delete item.autoFontSize
    const line = item.lines![0]
    const items = [...overlay.items]
    items[at] = { ...item, lines: [{ ...line, text: [{ ...line.text?.[0], style: line.text?.[0]?.style || "", value: words }] }] }
    return { ...overlay, items }
}

// a slide draws its text as markup, so the overlay holds the words escaped
const unescapeHtml = (text: string) =>
    text
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, "&")

function wordsOf(overlay: Overlay | undefined): string {
    if (!overlay) return ""
    const lines = overlay.items[wordsItemIndex(overlay)]?.lines || []
    return unescapeHtml(lines.map((line) => (line.text || []).map((part) => part.value || "").join("")).join(" "))
}

/** when the message that is up comes down by itself; null while nothing is timed */
const comesDownAt = writable<number | null>(null)
let comeDown: ReturnType<typeof setTimeout> | null = null

/** what the room is reading, and when it comes down by itself (null: when someone takes it down) */
export const screenMessage: Readable<{ text: string; endsAt: number | null } | null> = derived([outputs, overlays, comesDownAt], ([$outputs, $overlays, $comesDownAt]) => (overlayIsUp(SCREEN_MESSAGE_ID, $outputs) ? { text: wordsOf($overlays[SCREEN_MESSAGE_ID]), endsAt: $comesDownAt } : null))

function takeDown() {
    if (comeDown) clearTimeout(comeDown)
    comeDown = null
    comesDownAt.set(null)
    takeOverlayDown(SCREEN_MESSAGE_ID)
}

/**
 * Puts the words up as a band near the bottom, over what is showing. `seconds: 0` keeps them up
 * until they are taken down. A message already up is replaced and its time starts again.
 * Words past MESSAGE_LIMIT are cut off: `screenMessage` holds what went up.
 */
export function showScreenMessage(text: string, seconds = USUAL_SECONDS): { ok: true } | { ok: false; reason: string } {
    // one line: a line break typed or pasted would split the band
    const words = String(text ?? "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, MESSAGE_LIMIT)
        // a cut through the middle of an emoji would show as a broken character
        .replace(/[\uD800-\uDBFF]$/, "")
        .trimEnd()
    if (!words) return { ok: false, reason: translateText("operator.message_empty") }
    if (get(outLocked)) return { ok: false, reason: translateText("operator.screen_locked") }

    overlays.update((all) => ({ ...all, [SCREEN_MESSAGE_ID]: withWords(all[SCREEN_MESSAGE_ID] || { name: translateText("operator.message_overlay"), color: null, category: null, items: [] }, escapeHtml(words)) }))
    putOverlayUp(SCREEN_MESSAGE_ID)

    // a time that is no time gets the usual one, so a message cannot stay up by mistake
    const stay = Number.isFinite(seconds) && seconds >= 0 ? Math.min(seconds, LONGEST_SECONDS) : USUAL_SECONDS
    if (comeDown) clearTimeout(comeDown)
    comeDown = stay ? setTimeout(takeDown, stay * 1000) : null
    comesDownAt.set(stay ? Date.now() + stay * 1000 : null)
    return { ok: true }
}

/** a locked screen is left as it is; a timed message still comes down at its time */
export function clearScreenMessage() {
    if (get(outLocked)) return
    takeDown()
}
