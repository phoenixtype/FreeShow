import { describe, expect, it } from "vitest"
import { churchSeason, countryFrom, easterSunday, localDay } from "./churchYear"

const on = (year: number, month: number, day: number, country = "") => churchSeason({ year, month, day }, country)

describe("Easter Sunday (Western)", () => {
    it.each([
        [2024, 3, 31],
        [2025, 4, 20],
        [2026, 4, 5],
        [2027, 3, 28],
        [2028, 4, 16],
        [2038, 4, 25],
        [2008, 3, 23]
    ])("%i falls on %i/%i", (year, month, day) => {
        expect(easterSunday(year)).toEqual({ year, month, day })
    })
})

describe("the season a date falls in", () => {
    it("Advent runs from the fourth Sunday before Christmas to Christmas Eve", () => {
        expect(on(2026, 11, 28)).toBe("ordinary")
        expect(on(2026, 11, 29)).toBe("advent")
        expect(on(2026, 12, 22)).toBe("advent")
        expect(on(2026, 12, 24)).toBe("advent")
        // the earliest and latest Advent Sundays
        expect(on(2022, 11, 27)).toBe("advent")
        expect(on(2023, 12, 2)).toBe("ordinary")
        expect(on(2023, 12, 3)).toBe("advent")
    })

    it("Christmas runs to 5 January, with the new year inside it", () => {
        expect(on(2026, 12, 25)).toBe("christmas")
        expect(on(2026, 12, 30)).toBe("christmas")
        expect(on(2026, 12, 31)).toBe("newYear")
        expect(on(2027, 1, 1)).toBe("newYear")
        expect(on(2027, 1, 2)).toBe("christmas")
        expect(on(2027, 1, 5)).toBe("christmas")
    })

    it("Epiphany covers 6 January and the Sunday after it", () => {
        expect(on(2027, 1, 6)).toBe("epiphany")
        expect(on(2027, 1, 12)).toBe("epiphany")
        expect(on(2027, 1, 13)).toBe("ordinary")
    })

    it("Lent, Holy Week and Good Friday lead to Easter", () => {
        expect(on(2026, 2, 17)).toBe("ordinary")
        expect(on(2026, 2, 18)).toBe("lent")
        expect(on(2026, 3, 28)).toBe("lent")
        expect(on(2026, 3, 29)).toBe("holyWeek")
        expect(on(2026, 4, 3)).toBe("goodFriday")
        expect(on(2026, 4, 4)).toBe("holyWeek")
        expect(on(2026, 4, 5)).toBe("easter")
    })

    it("Easter lasts until Pentecost, which keeps its week", () => {
        expect(on(2026, 5, 23)).toBe("easter")
        expect(on(2026, 5, 24)).toBe("pentecost")
        expect(on(2026, 5, 30)).toBe("pentecost")
        expect(on(2026, 5, 31)).toBe("ordinary")
    })

    it("Thanksgiving is offered only where it is kept, on the day and the week before it", () => {
        // Canada: the second Monday of October
        expect(on(2026, 10, 4, "CA")).toBe("ordinary")
        expect(on(2026, 10, 5, "CA")).toBe("thanksgiving")
        expect(on(2026, 10, 11, "CA")).toBe("thanksgiving")
        expect(on(2026, 10, 12, "CA")).toBe("thanksgiving")
        expect(on(2026, 10, 13, "CA")).toBe("ordinary")
        // United States: the fourth Thursday of November
        expect(on(2026, 11, 18, "US")).toBe("ordinary")
        expect(on(2026, 11, 19, "US")).toBe("thanksgiving")
        expect(on(2026, 11, 26, "US")).toBe("thanksgiving")
        expect(on(2026, 11, 27, "US")).toBe("ordinary")
        // elsewhere
        expect(on(2026, 10, 11)).toBe("ordinary")
        expect(on(2026, 11, 26, "GB")).toBe("ordinary")
    })
})

describe("the calendar day on this computer", () => {
    it("is read from the local clock, not from UTC", () => {
        // 23:30 on 24 December local time is still Advent, whatever UTC says
        const lateEvening = new Date(2026, 11, 24, 23, 30)
        expect(localDay(lateEvening)).toEqual({ year: 2026, month: 12, day: 24 })
    })
})

describe("the country, for feasts kept on different days", () => {
    it("takes a Canadian time zone over the language setting", () => {
        expect(countryFrom("en-US", "America/Toronto")).toBe("CA")
        expect(countryFrom("fr-CA", "Europe/Paris")).toBe("CA")
    })

    it("reads the region from the language setting otherwise", () => {
        expect(countryFrom("en-US", "America/Chicago")).toBe("US")
        expect(countryFrom("en-GB", "Europe/London")).toBe("GB")
        expect(countryFrom("en", "Africa/Lagos")).toBe("")
    })
})
