// "The service starts at 10:30": a countdown on the screen to a time on the clock.
// One clock timer and one overlay, each with a fixed id: the app's own timers do the
// counting, and a church styles the overlay once in the overlay editor and keeps it.

import { derived, get, type Readable } from "svelte/store"
import type { Overlay } from "../../types/Show"
import { outLocked, outputs, overlays, timers } from "../stores"
import { translateText } from "../utils/language"
import { overlayIsUp, putOverlayUp, takeOverlayDown } from "./screenCovers"

export type Meridiem = "am" | "pm"

export const COUNTDOWN_TIMER_ID = "service_countdown"
export const COUNTDOWN_OVERLAY_ID = "service_countdown"

const isClockTime = (hour: number, minute: number) => Number.isInteger(hour) && Number.isInteger(minute) && hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59

/** the hours of the day an hour can mean: "7" is 7 in the morning or 19 until am or pm is known */
function hoursMeant(hour: number, meridiem?: Meridiem): number[] {
    if (hour < 1 || hour > 12) return [hour]
    const morning = hour % 12
    if (meridiem) return [meridiem === "am" ? morning : morning + 12]
    return [morning, morning + 12]
}

/**
 * The next time the clock reads this. An hour from 1 to 12 with no am or pm is whichever of
 * the two comes next, so it is never more than 12 hours away.
 */
export function nextTimeFor(hour: number, minute: number, now: Date, meridiem?: Meridiem): Date {
    if (!isClockTime(hour, minute)) throw new RangeError(`${hour}:${minute} is not a time on the clock`)

    // built from the clock's own fields, so it is the time on the wall here in any time zone
    const onDay = (day: number, hourOfDay: number) => new Date(now.getFullYear(), now.getMonth(), day, hourOfDay, minute)
    const times = hoursMeant(hour, meridiem).map((hourOfDay) => {
        const today = onDay(now.getDate(), hourOfDay)
        return today.getTime() > now.getTime() ? today : onDay(now.getDate() + 1, hourOfDay)
    })
    return times.reduce((soonest, time) => (time.getTime() < soonest.getTime() ? time : soonest))
}

/** "10:30", "19:05": how a clock timer and a time box hold a time, and plain to say back */
export const clockText = (time: Date) => `${String(time.getHours()).padStart(2, "0")}:${String(time.getMinutes()).padStart(2, "0")}`

// On the 1920 × 1080 canvas: the label, with the time left large under it, in the middle.
// The soft shadow keeps white words readable over a bright picture.
const countdownOverlay = (): Overlay => ({
    name: translateText("operator.countdown_name"),
    color: null,
    category: null,
    items: [
        { type: "text", style: "left:210px;top:300px;width:1500px;height:120px;", align: "align-items:flex-end;", lines: [{ align: "text-align: center;", text: [{ value: translateText("operator.countdown_label"), style: "font-size:80px;font-weight:600;color:#FFFFFF;text-shadow: 2px 2px 10px #000000;" }] }] },
        { type: "timer", timer: { id: COUNTDOWN_TIMER_ID }, style: "left:460px;top:430px;width:1000px;height:300px;font-weight:bold;color:#FFFFFF;text-shadow: 2px 2px 10px #000000;", align: "" }
    ]
})

/** the time being counted down to, while the countdown is on a screen */
export const screenCountdown: Readable<{ at: string } | null> = derived([outputs, timers], ([$outputs, $timers]) => (overlayIsUp(COUNTDOWN_OVERLAY_ID, $outputs) ? { at: $timers[COUNTDOWN_TIMER_ID]?.time || "" } : null))

let atZero: ReturnType<typeof setTimeout> | null = null

function takeDownAt(time: Date) {
    if (atZero) clearTimeout(atZero)
    atZero = setTimeout(() => {
        atZero = null
        // a clock that was set back while this waited has not reached the time yet
        if (Date.now() < time.getTime()) takeDownAt(time)
        else takeOverlayDown(COUNTDOWN_OVERLAY_ID)
    }, time.getTime() - Date.now())
}

/**
 * Puts the countdown up, over what is showing, and takes it down by itself at zero.
 * Returns the time it counts to, on the 24-hour clock, to say back.
 */
export function startCountdownTo(hour: number, minute: number, meridiem?: Meridiem): { ok: true; at: string } | { ok: false; reason: string } {
    if (get(outLocked)) return { ok: false, reason: translateText("operator.screen_locked") }
    if (!isClockTime(hour, minute)) return { ok: false, reason: translateText("operator.countdown_not_a_time") }

    const now = new Date()
    const time = nextTimeFor(hour, minute, now, meridiem)
    // a clock timer counts to a time on today's date (getTimeUntilClock), so it reads zero until midnight for one tomorrow
    if (time.getDate() !== now.getDate()) return { ok: false, reason: translateText("operator.countdown_not_today") }

    const at = clockText(time)
    timers.update((all) => ({ ...all, [COUNTDOWN_TIMER_ID]: { ...all[COUNTDOWN_TIMER_ID], name: all[COUNTDOWN_TIMER_ID]?.name || translateText("operator.countdown_name"), type: "clock", time: at } }))
    if (!get(overlays)[COUNTDOWN_OVERLAY_ID]) overlays.update((all) => ({ ...all, [COUNTDOWN_OVERLAY_ID]: countdownOverlay() }))
    putOverlayUp(COUNTDOWN_OVERLAY_ID)
    takeDownAt(time)
    return { ok: true, at }
}

/** a locked screen is left as it is */
export function stopCountdown() {
    if (get(outLocked)) return
    if (atZero) clearTimeout(atZero)
    atZero = null
    takeOverlayDown(COUNTDOWN_OVERLAY_ID)
}
