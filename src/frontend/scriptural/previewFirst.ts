// Preview first: with it on, a click shows what the screen would look like and nothing on the
// screen moves until Go live. Next, Previous and the clicker still act on the screen itself.
// With it off, a click goes straight to the screen, as before.

import { derived, get, writable } from "svelte/store"
import type { OutData } from "../../types/Output"
import type { Item, LayoutRef, OutBackground, OutSlide } from "../../types/Show"
import { passageKey, pickedPassage, playScripture, prepareScripture, screenScripture } from "../components/drawer/bible/scripture"
import { clone } from "../components/helpers/array"
import { getFirstActiveOutput, yieldsToSlide } from "../components/helpers/output"
import { OutputHelper } from "../components/helpers/OutputHelper"
import { getGroupName } from "../components/helpers/show"
import { getSlideBackground } from "../components/helpers/showActions"
import { _show } from "../components/helpers/shows"
import { slideHasAction } from "../components/actions/actions"
import { getItemText } from "../components/edit/scripts/textStyle"
import { stepScreen } from "../ai/agent/stepScreen"
import { outLocked, overlays, scriptureSettings, showsCache, special } from "../stores"
import { newToast } from "../utils/common"

export interface Previewed {
    /** the same thing clicked again has the same key */
    key: string
    name: string
    /** true when going live takes it off the screen */
    removes?: boolean
    /** what the screen would hold, from what it holds now */
    change: (out: OutData) => OutData
    /** puts it up, with everything a click does when Preview first is off */
    send: () => unknown
}

export const previewFirst = derived(special, ($special) => $special?.previewFirst === true)
export const previewed = writable<Previewed | null>(null)

export function setPreviewFirst(on: boolean) {
    special.update((a) => ({ ...a, previewFirst: on }))
    clearPreview()
}

// a passage takes a moment to prepare; by then something else can have been clicked
let latest = 0

export function clearPreview() {
    latest++
    previewed.set(null)
}

function preview(item: Previewed) {
    latest++
    previewed.set(item)
}

/**
 * Every click on something that can go on the screen comes through here.
 * A double-click goes live, and so does Enter on what is already in the preview.
 * Without an event it was asked for outright (Ctrl+Enter), so it goes live.
 */
export function clickToScreen(e: { detail?: unknown } | null, item: Previewed) {
    if (!e || !get(previewFirst)) {
        if (!get(outLocked)) item.send()
        return
    }

    const clicks = typeof e?.detail === "number" ? e.detail : 0
    if (clicks > 2) return
    // the first of two clicks put it in the preview
    const again = get(previewed)?.key === item.key
    if (clicks === 2 || (clicks === 0 && again)) {
        if (again) goLive()
        return
    }
    preview(item)
}

/** what is in the preview goes up; with nothing chosen, what comes next does */
export function goLive() {
    if (get(outLocked)) {
        newToast("operator.screen_locked")
        return
    }

    const chosen = get(previewed)
    if (chosen) {
        clearPreview()
        chosen.send()
        return
    }
    getNextUp()?.send()
}

// PASSAGES

const SCRIPTURE = "scripture:"

/** the passage picked in the Scripture tab, in the preview */
export async function previewPicked() {
    if (!get(previewFirst)) return

    const picked = pickedPassage()
    const mine = ++latest
    const passage = await prepareScripture(picked)
    if (!passage || mine !== latest || !get(previewFirst)) return

    previewed.set({ key: SCRIPTURE + picked.tabId + passageKey(picked), name: passage.name, change: withSlide(passage.slide, passage.background), send: passage.send })
}

/** the passage picked in the Scripture tab, on the screen */
export async function presentPicked() {
    if (get(outLocked)) {
        newToast("operator.screen_locked")
        return
    }
    latest++
    if (get(previewed)?.key.startsWith(SCRIPTURE)) previewed.set(null)
    await playScripture()
}

// WHAT A CLICK WOULD DO

export function withSlide(slide: OutSlide, background: OutBackground | null = null) {
    const data = slide.layout ? layoutOf(slide)[slide.index ?? -1]?.data : null

    return (out: OutData): OutData => {
        let shown = background || (yieldsToSlide(out.background) ? null : out.background)
        if (data && (data.actions?.clearBackground || slideHasAction(data.actions, "clear_background"))) shown = null

        const clearsOverlays = data && (data.actions?.clearOverlays || slideHasAction(data.actions, "clear_overlays"))
        const shownOverlays = (out.overlays || []).filter((id) => !clearsOverlays || get(overlays)[id]?.locked)
        const effects = clearsOverlays ? [] : out.effects || []

        return { ...out, slide, background: shown, overlays: together(shownOverlays, data?.overlays), effects: together(effects, data?.effects) }
    }
}

/** media in front of the words takes them off the screen, and any media takes off a PDF */
export function withBackground(background: OutBackground | null) {
    return (out: OutData): OutData => {
        const clears = background && (background.ignoreLayer || out.slide?.type === "pdf" || out.slide?.type === "ppt")
        return { ...out, background, slide: clears ? null : out.slide }
    }
}

export function withLayer(layer: "overlays" | "effects", id: string, on: boolean) {
    return (out: OutData): OutData => {
        const others = (out[layer] || []).filter((a) => a !== id)
        return { ...out, [layer]: on ? [...others, id] : others }
    }
}

const together = (now: string[], added: string[] | undefined) => [...new Set([...now, ...(added || [])])]

export function slideKey(slide: OutSlide) {
    return `slide:${slide.id}:${slide.layout}:${slide.index}`
}

/** A slide of a show. Its picture can take a moment to find, so it joins the preview when it is ready. */
export function previewSlide(e: { detail?: unknown } | null, slide: OutSlide, name: string, send: () => unknown) {
    const item: Previewed = { key: slideKey(slide), name, change: withSlide(slide), send }
    clickToScreen(e, item)
    // a show that brings no picture, or a click that went live, has nothing to add
    if (get(previewed) !== item) return

    findSlideBackground(slide).then((background) => {
        if (background) previewed.update((now) => (now === item ? { ...item, change: withSlide(slide, background) } : now))
    })
}

export async function findSlideBackground(slide: OutSlide): Promise<OutBackground | null> {
    return getSlideBackground(slide.id, slide.index ?? -1, layoutOf(slide), getFirstActiveOutput()?.id || "")
}

function layoutOf(slide: OutSlide): LayoutRef[] {
    return _show(slide.id).layouts([slide.layout]).ref()[0] || []
}

// WHAT COMES NEXT

export interface NextUp {
    slide: OutSlide
    name: string
    send: () => unknown
}

export function getNextUp(): NextUp | null {
    const output = getFirstActiveOutput()
    if (!output?.id) return null

    const up = output.out?.slide
    if (up?.id === "temp") return nextVerse(up)

    const slide = OutputHelper.peekNext(output.id)
    if (!slide) return null
    return { slide, name: slideName(slide), send: () => OutputHelper.playUpcoming() }
}

// only when one whole verse is up is the next one known for certain
function nextVerse(up: OutSlide): NextUp | null {
    const verses = get(screenScripture)?.reference?.verses
    const items = up.nextSlides?.[0]
    // the next page of a long passage is known too
    const hasNextPage = (up.page || 0) + 1 < (up.pages || 1)
    if (hasNextPage && hasWords(items)) return { slide: { ...clone(up), tempItems: items, page: (up.page || 0) + 1 }, name: "", send: () => stepScreen("next") }
    if (get(scriptureSettings).splitLongVerses || verses?.length !== 1 || verses[0].length !== 1 || String(verses[0][0]).includes("_") || !hasWords(items)) return null
    return { slide: { ...clone(up), tempItems: items }, name: "", send: () => stepScreen("next") }
}

function hasWords(items: Item[] | undefined) {
    return !!items?.some((item) => getItemText(item).trim())
}

export function slideName(slide: OutSlide): string {
    const show = get(showsCache)[slide.id]
    if (!show) return slide.name || ""
    // a slide inside a group goes by the group's name
    const ref = layoutOf(slide)[slide.index ?? -1]
    const part = ref?.parent || ref
    const group = part ? getGroupName({ show, showId: slide.id }, part.id, show.slides?.[part.id]?.group || null, part.layoutIndex) : ""
    return group && group !== "." && group !== "—" ? `${show.name}, ${group}` : show.name
}
