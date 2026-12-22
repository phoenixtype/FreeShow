import { describe, expect, it } from "vitest"
import { secondsToMoment } from "./clockTimer"

const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute)

describe("a clock timer set for a moment on another day", () => {
    it("counts across midnight to the new year", () => {
        const midnight = at(32, 0)
        expect(secondsToMoment({ time: "00:00", until: midnight.getTime() }, at(31, 23, 50))).toBe(600)
        expect(secondsToMoment({ time: "00:00", until: midnight.getTime() }, midnight)).toBe(0)
    })

    it("is not used once someone has set the timer to another time by hand", () => {
        expect(secondsToMoment({ time: "09:30", until: at(32, 0).getTime() }, at(31, 23, 50))).toBeNull()
    })

    it("is not used by a timer that only has a time of day, or long after the moment has passed", () => {
        expect(secondsToMoment({ time: "10:30" }, at(22, 9))).toBeNull()
        expect(secondsToMoment({ time: "00:00", until: at(22, 0).getTime() }, at(24, 23))).toBeNull()
    })
})
