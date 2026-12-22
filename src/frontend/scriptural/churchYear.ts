// The church year: which season a calendar day falls in, so the app can offer a look
// that fits it. Western dates (Easter by the Gregorian reckoning); churches that keep
// the Eastern date choose their look by hand.
//
// Every date here is a calendar day on this computer (year, month, day). Nothing is
// read from a UTC timestamp, so a late Saturday evening is never taken for Sunday.

export type ChurchSeason = "advent" | "christmas" | "newYear" | "epiphany" | "lent" | "holyWeek" | "goodFriday" | "easter" | "pentecost" | "thanksgiving" | "ordinary"

export interface CalendarDay {
    year: number
    /** 1 to 12 */
    month: number
    day: number
}

const SUNDAY = 0
const MONDAY = 1
const THURSDAY = 4

export function localDay(date: Date = new Date()): CalendarDay {
    return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() }
}

// days since 1970, counted from the calendar fields so no time zone can shift them
function dayNumber(year: number, month: number, day: number): number {
    return Math.round(Date.UTC(year, month - 1, day) / 86400000)
}

function weekday(dayNo: number): number {
    return (((dayNo + 4) % 7) + 7) % 7
}

export function easterSunday(year: number): CalendarDay {
    const a = year % 19
    const b = Math.floor(year / 100)
    const c = year % 100
    const d = Math.floor(b / 4)
    const e = b % 4
    const f = Math.floor((b + 8) / 25)
    const g = Math.floor((b - f + 1) / 3)
    const h = (19 * a + b - d - g + 15) % 30
    const i = Math.floor(c / 4)
    const k = c % 4
    const l = (32 + 2 * e + 2 * i - h - k) % 7
    const m = Math.floor((a + 11 * h + 22 * l) / 451)
    const month = Math.floor((h + l - 7 * m + 114) / 31)
    const day = ((h + l - 7 * m + 114) % 31) + 1
    return { year, month, day }
}

function nthWeekday(year: number, month: number, day: number, nth: number): number {
    const first = dayNumber(year, month, 1)
    return first + ((day - weekday(first) + 7) % 7) + 7 * (nth - 1)
}

// the day Thanksgiving is kept, where it is kept on a set day
function thanksgiving(year: number, country: string): number | null {
    if (country === "CA") return nthWeekday(year, 10, MONDAY, 2)
    if (country === "US") return nthWeekday(year, 11, THURSDAY, 4)
    return null
}

/** The season a day falls in. `country` (two letters, such as "CA") only decides Thanksgiving. */
export function churchSeason(date: CalendarDay, country = ""): ChurchSeason {
    const { year, month, day } = date
    const today = dayNumber(year, month, day)

    if ((month === 12 && day === 31) || (month === 1 && day === 1)) return "newYear"
    if ((month === 12 && day >= 25) || (month === 1 && day <= 5)) return "christmas"
    if (month === 1 && day <= 12) return "epiphany"

    const firstCandidate = dayNumber(year, 11, 27)
    const adventSunday = firstCandidate + ((SUNDAY - weekday(firstCandidate) + 7) % 7)
    if (today >= adventSunday && month >= 11) return "advent"

    const easterDay = easterSunday(year)
    const easter = dayNumber(easterDay.year, easterDay.month, easterDay.day)
    if (today === easter - 2) return "goodFriday"
    if (today >= easter - 7 && today < easter) return "holyWeek"
    if (today >= easter - 46 && today < easter - 7) return "lent"
    if (today >= easter && today < easter + 49) return "easter"
    if (today >= easter + 49 && today < easter + 56) return "pentecost"

    const feast = thanksgiving(year, country)
    if (feast !== null && today >= feast - 7 && today <= feast) return "thanksgiving"

    return "ordinary"
}

const CANADIAN_ZONES = ["St_Johns", "Halifax", "Glace_Bay", "Moncton", "Goose_Bay", "Toronto", "Iqaluit", "Winnipeg", "Regina", "Swift_Current", "Edmonton", "Vancouver", "Whitehorse", "Dawson", "Dawson_Creek", "Fort_Nelson", "Cambridge_Bay", "Inuvik", "Rankin_Inlet", "Resolute", "Blanc-Sablon"]

/** The country from the computer's time zone and language. Many Canadian computers are set to "en-US", so the time zone is asked first. */
export function countryFrom(language: string, timeZone: string): string {
    if (CANADIAN_ZONES.some((zone) => timeZone === `America/${zone}`)) return "CA"
    const region = language.split(/[-_]/)[1] || ""
    return /^[A-Za-z]{2}$/.test(region) ? region.toUpperCase() : ""
}

export function thisCountry(): string {
    try {
        return countryFrom(navigator.language || "", Intl.DateTimeFormat().resolvedOptions().timeZone || "")
    } catch {
        return ""
    }
}
