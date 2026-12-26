// How the words of a text box are sized. Nobody chose a size setting for most boxes, and their words
// used to be cut off on the projector. Those now shrink, but only when they may not fit: every other
// box is drawn as it always was, with nothing measured.

import type { Item, Line } from "../../../types/Show"
import type { Styles } from "../../../types/Settings"
import type { AutosizeTypes } from "../edit/scripts/autosize"
import { getStyles } from "../helpers/style"

/** Words smaller than this are hard to read from the back, on a 1920 x 1080 slide. */
export const READABLE_SIZE = 60

// a letter's width against its height. The first is wide enough for capitals, so a box that may not fit is always measured
const WIDE_LETTER = 0.66
const USUAL_LETTER = 0.5
const LINE_HEIGHT = 1.25
const FULL_WIDTH = /[\u1100-\u11ff\u2e80-\ua4cf\uac00-\ud7af\uf900-\ufaff\uff00-\uff60]/g

type Text = Line["text"][number]

export function textFitOf(item: Item | undefined | null): AutosizeTypes {
    if (item?.textFit) return item.textFit
    if ((item?.type || "text") !== "text") return "growToFit"
    return !isScrolling(item) && overflows(item, WIDE_LETTER) ? "shrinkToFit" : "none"
}

/** Sizes keep their proportion when nobody chose a size setting. With one chosen, every word gets the same size. */
export function sizeRatio(item: Item, text: Text): number {
    return item.textFit ? 1 : sizeOf(text) / firstSize(item)
}

/** the size words are drawn at on an output, against the size they were given */
export function getFontSizeRatio(outputStyle: Styles | null | undefined) {
    return (outputStyle?.aspectRatio?.fontSizeRatio ?? 100) / 100
}

export function hasOneSize(item: Item): boolean {
    return texts(item).every((text) => sizeOf(text) === firstSize(item))
}

/** The words are cut off, or shrink until they are hard to read. */
export function wordsDoNotFit(items: Item[] | undefined): boolean {
    return (items || []).some((item) => {
        if (!item || (item.type || "text") !== "text" || isScrolling(item)) return false
        const scale = item.textFit === "none" ? 1 : Math.min(1, READABLE_SIZE / firstSize(item))
        return overflows(item, USUAL_LETTER, scale)
    })
}

const isScrolling = (item: Item | undefined | null) => (item?.scrolling?.type || "none") !== "none"
const texts = (item: Item) => (item.lines || []).flatMap((line) => line.text || []).filter((text) => !text.customType?.includes("disableTemplate"))
const sizeOf = (text: Text | undefined) => Number(getStyles(text?.style, true)["font-size"]) || 100
const firstSize = (item: Item) => sizeOf(texts(item)[0])

function overflows(item: Item | undefined | null, letter: number, scale = 1): boolean {
    if (!item?.lines?.length) return false
    const style = getStyles(item.style)
    const padding = 2 * (parseFloat(style.padding) || 0)
    const width = pixels(style.width, 1920) - padding
    const height = pixels(style.height, 1080) - padding
    // a box without a size of its own follows something else on the slide
    if (!(width > 0) || !(height > 0)) return false

    const gap = Number(item.specialStyle?.lineGap) || 0
    let used = 0
    for (const line of item.lines) {
        const size = Math.max(...(line.text || []).map(sizeOf), 0) * scale || 100 * scale
        const words = (line.text || []).map((text) => text.value || "").join("")
        const rows = words.split(/\n|<br\s*\/?>/i).map((row) => row.replace(/<[^>]*>/g, ""))
        for (const row of rows) {
            if (row.split(/\s+/).some((word) => widthOf(word, size, letter) > width)) return true
            used += Math.max(1, Math.ceil(widthOf(row, size, letter) / width)) * size * LINE_HEIGHT
        }
        if (line.chords?.length) used += size * 0.75
        used += gap
    }
    return used > height
}

const widthOf = (words: string, size: number, letter: number) => {
    const wide = words.match(FULL_WIDTH)?.length || 0
    return (wide + (words.length - wide) * letter) * size
}

function pixels(value: string | undefined, whole: number) {
    const number = parseFloat(value || "")
    return value?.includes("%") ? (number / 100) * whole : number
}
