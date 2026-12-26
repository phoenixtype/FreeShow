// After a crash or a power cut the screen starts empty. The app keeps what is up on the disk
// (electron/output/helpers/lastScreen.ts), and the Restore button offers it at the next start.

import { derived, get, writable } from "svelte/store"
import { Main } from "../../types/IPC/Main"
import type { LastScreenState } from "../../types/Output"
import { screenScripture } from "../components/drawer/bible/scripture"
import { loadShows } from "../components/helpers/setShow"
import { restoreOutput } from "../components/output/clear"
import { requestMain, sendMain } from "../IPC/main"
import { outLocked, outputCache, outputs, shows } from "../stores"
import { isScreenShowing } from "../utils/closing"
import { getCovered, setCovered } from "./screenCovers"

const SETTLE_MS = 300

function getState(): LastScreenState | null {
    const all = get(outputs)
    if (!isScreenShowing(all)) return null
    const outs = Object.fromEntries(Object.entries(all).flatMap(([id, { enabled, stageOutput, out }]) => (enabled && !stageOutput && out ? [[id, out]] : [])))
    return { outs, scripture: get(screenScripture), covered: getCovered() }
}

/** keeps the disk up to date with the screen; returns how to stop */
export function watchScreen() {
    let timer: NodeJS.Timeout | null = null
    let kept = JSON.stringify(getState())

    const changed = () => {
        if (timer) clearTimeout(timer)
        timer = setTimeout(() => {
            const state = getState()
            const text = JSON.stringify(state)
            if (text === kept) return
            kept = text
            sendMain(Main.KEEP_SCREEN, state)
        }, SETTLE_MS)
    }

    const stops = [outputs.subscribe(changed), screenScripture.subscribe(changed)]
    return () => {
        stops.forEach((stop) => stop())
        if (timer) clearTimeout(timer)
    }
}

const last = writable<LastScreenState | null>(null)

/** the Restore button holds what was up before the crash; anything new on the screen takes that away */
export const lastScreenOffered = derived([last, outputCache], ([state, cache]) => !!state && cache === state.outs)

export async function offerLastScreen() {
    const state = (await requestMain(Main.LAST_SCREEN)) || null
    if (!state || isScreenShowing()) return

    // a song that is not loaded would come up empty
    const songs = Object.values(state.outs).flatMap(({ slide }) => (slide?.id && !slide.tempItems ? [slide.id] : []))
    const covered = Object.values(state.covered?.outs || {}).flatMap(({ slide }) => (slide?.id && !slide.tempItems ? [slide.id] : []))
    await loadShows([...new Set([...songs, ...covered])].filter((id) => get(shows)[id]))
    if (isScreenShowing()) return

    last.set(state)
    outputCache.set(state.outs)
}

export function putBackLastScreen() {
    const state = get(last)
    if (!state || get(outLocked)) return
    restoreOutput()
    screenScripture.set(state.scripture)
    setCovered(state.covered)
    last.set(null)
}
