// A clock timer holds a time of day, counted to on today's date. One that was started for
// a moment on another day (a countdown at 23:50 to midnight) also holds that moment.

const ONE_DAY_MS = 24 * 60 * 60 * 1000

/** Seconds to the moment a clock timer was started for, or null when it only has a time of day to go by. */
export function secondsToMoment(timer: { time?: string; until?: number }, now: Date): number | null {
    if (!timer.until) return null
    const moment = new Date(timer.until)
    const timeOfDay = `${String(moment.getHours()).padStart(2, "0")}:${String(moment.getMinutes()).padStart(2, "0")}`
    // set to another time by hand since, or left over from another day: the time of day is what counts
    if (timer.time !== timeOfDay || now.getTime() - timer.until > ONE_DAY_MS) return null
    return (timer.until - now.getTime()) / 1000
}
