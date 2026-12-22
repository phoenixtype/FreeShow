import { describe, expect, it } from "vitest"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { checkService, isReady, type ServiceFacts } from "./serviceCheck"

const ready: ServiceFacts = { screenChosen: true, screenConnected: true, screenLocked: false, planName: "Sunday", planItems: 6, missingSongs: [], missingMedia: [], biblesSaved: 1, themeBackgroundPending: false, onBattery: false, online: true }
const check = (change: Partial<ServiceFacts>) => checkService({ ...ready, ...change })
const keys = (change: Partial<ServiceFacts>, level = "fix") =>
    check(change)
        .filter((a) => a.level === level)
        .map((a) => a.key)

describe("ready for the service", () => {
    it("is ready when the screen, plan, files and Bible are all there", () => {
        expect(isReady(check({}))).toBe(true)
        expect(check({}).every((a) => a.level === "ok")).toBe(true)
        expect(check({}).find((a) => a.id === "plan")?.fill).toEqual(["Sunday", "6"])
    })

    it("says when no screen is chosen, or the chosen one is not plugged in", () => {
        expect(keys({ screenChosen: false })).toEqual(["screen_not_chosen"])
        expect(keys({ screenConnected: false })).toEqual(["screen_not_connected"])
    })

    it("names the songs and files that are missing, the first three and how many more", () => {
        expect(check({ missingSongs: ["Amazing Grace"] }).find((a) => a.id === "songs")?.fill).toEqual(["Amazing Grace"])
        expect(check({ missingMedia: ["a.mp4", "b.jpg", "c.pdf", "d.mp3", "e.png"] }).find((a) => a.id === "media")?.fill).toEqual(["a.mp4, b.jpg, c.pdf +2"])
        expect(isReady(check({ missingMedia: ["a.mp4"] }))).toBe(false)
    })

    it("needs a Bible saved on this computer, so scripture never waits on the internet", () => {
        expect(keys({ biblesSaved: 0 })).toEqual(["bible_none"])
    })

    it("warns about a laptop on battery and a locked screen", () => {
        expect(keys({ onBattery: true, screenLocked: true }).sort()).toEqual(["on_battery", "screen_locked"])
    })

    it("only notes what a service can run without: a plan, the internet, a theme background", () => {
        const notes = keys({ planName: null, planItems: 0, online: false, themeBackgroundPending: true }, "note")
        expect(notes.sort()).toEqual(["offline", "plan_none", "theme_pending"])
        expect(isReady(check({ planName: null, planItems: 0, online: false }))).toBe(true)
        expect(keys({ planItems: 0 }, "note")).toEqual(["plan_empty"])
    })

    it("lists what needs fixing first", () => {
        expect(check({ onBattery: true, online: false }).map((a) => a.level)).toEqual(["fix", "note", "ok", "ok", "ok", "ok"])
    })

    it("has words for every finding", () => {
        const words = JSON.parse(readFileSync(join(__dirname, "../../../public/lang/en.json"), "utf8")).ready
        const all = [check({}), check({ screenChosen: false, screenLocked: true, planName: null, missingSongs: ["a"], missingMedia: ["b"], biblesSaved: 0, themeBackgroundPending: true, onBattery: true, online: false }), check({ screenConnected: false, planItems: 0 })].flat()
        for (const found of all) expect(words[found.key], found.key).toBeTruthy()
    })
})
