import { describe, expect, it } from "vitest"
import { SERVICE_THEMES, backdropOf, scriptureTemplate, scriptureTemplateId, songTemplate, songTemplateId, templatesFor, themeById, themeForSeason, themeNamed } from "./serviceThemes"

describe("the themes a church can choose", () => {
    it("has the ones churches ask for by name", () => {
        for (const id of ["worship", "sermon", "christmas", "new-year", "easter", "summer"]) expect(themeById(id), id).toBeTruthy()
    })

    it("gives every theme at least three backgrounds to choose between, each named once", () => {
        for (const theme of SERVICE_THEMES) {
            expect(theme.options.length, theme.id).toBeGreaterThanOrEqual(3)
            expect(new Set(theme.options.map((a) => a.background)).size, theme.id).toBe(theme.options.length)
            expect(new Set(theme.options.map((a) => a.name)).size, theme.id).toBe(theme.options.length)
        }
        expect(new Set(SERVICE_THEMES.map((a) => a.id)).size).toBe(SERVICE_THEMES.length)
    })

    it("uses only fonts that ship with the app, so a theme looks the same on every computer and offline", () => {
        for (const theme of SERVICE_THEMES) expect(["CMGSans", "Inter"]).toContain(theme.font)
    })

    it("keeps its words light on a dark backdrop", () => {
        const light = (hex: string) => parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16)
        for (const theme of SERVICE_THEMES) {
            expect(light(theme.words), theme.id).toBeGreaterThan(650)
            expect(light(theme.backdrop[0]), theme.id).toBeLessThan(200)
            expect(backdropOf(theme)).toContain("-gradient")
        }
    })
})

describe("the theme for a church season", () => {
    it("offers Christmas at Christmas and Epiphany, and New Year at the turn of the year", () => {
        expect(themeForSeason("christmas")?.id).toBe("christmas")
        expect(themeForSeason("epiphany")?.id).toBe("christmas")
        expect(themeForSeason("newYear")?.id).toBe("new-year")
        expect(themeForSeason("goodFriday")?.id).toBe("good-friday")
        expect(themeForSeason("thanksgiving")?.id).toBe("harvest")
    })

    it("offers nothing in ordinary weeks", () => {
        expect(themeForSeason("ordinary")).toBeUndefined()
    })
})

describe("a theme by what someone calls it", () => {
    it.each([
        ["Christmas", "christmas"],
        ["the Easter theme", "easter"],
        ["new year", "new-year"],
        ["New Year's", "new-year"],
        ["crossover night", "new-year"],
        ["sermon", "sermon"],
        ["preaching", "sermon"],
        ["worship", "worship"],
        ["summer look", "summer"],
        ["thanksgiving", "harvest"],
        ["good friday", "good-friday"],
        ["the youth night theme", "youth"]
    ])("%s", (said, id) => {
        expect(themeNamed(said)?.id).toBe(id)
    })

    it("finds nothing for a name that is not a theme", () => {
        expect(themeNamed("NIV")).toBeUndefined()
        expect(themeNamed("the theme")).toBeUndefined()
    })
})

describe("the templates a theme makes", () => {
    const christmas = themeById("christmas")!

    it("styles song words in the theme's font and colour, with a shadow for readability", () => {
        const style = songTemplate(christmas).items[0].lines![0].text[0].style
        expect(style).toContain("font-family: CMGSans;")
        expect(style).toContain("color: #ffffff;")
        expect(style).toContain("text-shadow")
    })

    it("lays scripture out with the verse, its number and the reference", () => {
        const template = scriptureTemplate(christmas, false)
        const values = template.items.flatMap((item) => item.lines!.flatMap((line) => line.text.map((text) => text.value)))
        expect(values).toEqual(["{scripture_number} ", "{scripture_text}", "{scripture_reference}", "{scripture_name}"])
        expect(template.settings?.mode).toBe("scripture")
    })

    it("puts a band behind scripture only on a busy background", () => {
        expect(scriptureTemplate(christmas, true).items[0].style).toContain("background-color")
        expect(scriptureTemplate(christmas, false).items[0].style).not.toContain("background-color")
    })

    it("stacks two to four Bible versions without running into the reference", () => {
        for (const versions of [2, 3, 4]) {
            const boxes = scriptureTemplate(christmas, false, versions).items.slice(0, versions)
            expect(boxes.map((item) => item.lines![0].text[1].value)).toEqual(Array.from({ length: versions }, (_, i) => `{scripture${i + 1}_text}`))
            const bottoms = boxes.map((item) => Number(/top: (\d+)px/.exec(item.style)![1]) + Number(/height: (\d+)px/.exec(item.style)![1]))
            expect(Math.max(...bottoms)).toBeLessThanOrEqual(905)
        }
    })

    it("makes one song template and four scripture templates for an option", () => {
        const made = templatesFor(christmas, christmas.options[0])
        expect(Object.keys(made).sort()).toEqual([songTemplateId("christmas"), ...[1, 2, 3, 4].map((n) => scriptureTemplateId("christmas", true, n))].sort())
    })
})
