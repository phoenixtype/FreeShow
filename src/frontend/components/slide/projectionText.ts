// "Justify and tidy text": how words read on the big screen, set per output style.
// Tidying takes out what is there for the page, not the room: footnote marks, doubled
// spaces, a space before a comma, a comma left hanging at the end of a line.

import type { Line } from "../../../types/Show"
import { getStyles } from "../helpers/style"

const TAG = /(<[^>]*>)/

function tidyWords(text: string): string {
    return text
        .replace(/\[[a-z0-9]{1,2}\]/gi, "") // footnote letters: [a], [12]
        .replace(/[¶†‡*]/g, "")
        .replace(/[ \t ]{2,}/g, " ")
        .replace(/ +([,.;:!?)])/g, "$1")
        .replace(/\( +/g, "(")
        .replace(/([,;:])\1+/g, "$1")
        .replace(/([,;:])(?=\p{L})/gu, "$1 ")
}

/** tidies the words, never the markup between them */
export function tidyText(value: string): string {
    return value
        .split(TAG)
        .map((part) => (TAG.test(part) ? part : tidyWords(part)))
        .join("")
        .replace(/[ \t]*[,;:]+[ \t]*(?=<br\s*\/?>|\n)/g, "")
}

export function tidyLines(lines: Line[]): Line[] {
    return lines.map((line) => {
        if (!Array.isArray(line?.text)) return line
        const text = line.text.map((part) => (typeof part?.value === "string" ? { ...part, value: tidyText(part.value) } : part))
        // one space where two parts meet
        for (let i = 1; i < text.length; i++) if (/\s$/.test(text[i - 1]?.value || "") && typeof text[i]?.value === "string") text[i] = { ...text[i], value: text[i].value.replace(/^\s+/, "") }
        const first = text.findIndex((part) => part?.value?.trim())
        if (first < 0) return { ...line, text }
        let last = text.length - 1
        while (last > first && !text[last]?.value?.trim()) last--
        text[first] = { ...text[first], value: text[first].value.replace(/^\s+/, "") }
        text[last] = { ...text[last], value: text[last].value.replace(/[\s,;:]+$/, "") }
        return { ...line, text }
    })
}

/** a line set to justify: words reach both edges, and its last line keeps the alignment it had */
export function justifyAlign(align: string): string {
    const had = getStyles(align || "")["text-align"] || "start"
    return `text-align: justify;text-align-last: ${had === "justify" ? "start" : had};`
}
