// Service themes: one choice that sets the background, the song words and the scripture
// words together, for a season or a kind of meeting. Each theme is a decided pairing with a
// few backgrounds to choose between. Nothing here touches a song: a theme goes on the
// screen's style, so taking it off leaves every song as it was.
//
// Backgrounds are Scriptural's own loops (scripts/backgrounds). Every one is dark or
// mid-toned, so white words stay readable on slides a theme leaves alone.
// No purple anywhere (house rule): Advent is blue, Lent is ash.

import type { Item, Template } from "../../types/Show"
import type { ChurchSeason } from "./churchYear"

export interface ThemeOption {
    /** the loop's id in Scriptural's background library */
    background: string
    name: string
    /** a busy background gets a soft dark band behind scripture, so a long verse stays readable */
    busy?: boolean
}

export interface ServiceTheme {
    id: string
    name: string
    group: "meeting" | "season"
    /** shown until the background is saved, and whenever this computer is offline */
    backdrop: [string, string]
    words: string
    accent: string
    font: "CMGSans" | "Inter"
    weight: 500 | 600 | 700
    options: ThemeOption[]
}

const theme = (id: string, name: string, group: ServiceTheme["group"], backdrop: [string, string], words: string, accent: string, font: ServiceTheme["font"], weight: ServiceTheme["weight"], options: ThemeOption[]): ServiceTheme => ({ id, name, group, backdrop, words, accent, font, weight, options })
const calm = (background: string, name: string): ThemeOption => ({ background, name })
const busy = (background: string, name: string): ThemeOption => ({ background, name, busy: true })

export const SERVICE_THEMES: ServiceTheme[] = [
    theme("worship", "Worship", "meeting", ["#07090f", "#1c1509"], "#ffffff", "#f4c26b", "CMGSans", 700, [calm("silk-gold", "Gold silk"), calm("flow-midnight", "Midnight"), busy("bokeh-gold", "Gold lights"), busy("haze-blue", "Stage lights")]),
    theme("sermon", "Sermon", "meeting", ["#2b1d10", "#7a5a33"], "#fff6e6", "#f6ead0", "Inter", 600, [calm("flow-parchment", "Parchment"), calm("rays-gold", "Gold rays"), calm("flow-ice", "Ice")]),
    theme("prayer", "Prayer", "meeting", ["#020409", "#0a1326"], "#eef5ff", "#cfe3ff", "Inter", 500, [calm("flow-midnight", "Midnight"), calm("flow-sage", "Sage"), calm("haze-white", "Soft light")]),
    theme("communion", "Communion", "meeting", ["#100406", "#3a0a12"], "#fff3e0", "#f6d48a", "CMGSans", 500, [busy("bokeh-crimson", "Wine lights"), calm("flow-crimson", "Wine and gold"), calm("rays-crimson", "Wine rays")]),
    theme("baptism", "Baptism", "meeting", ["#04121c", "#0a3346"], "#ffffff", "#d9f6ff", "CMGSans", 700, [busy("water-deep", "Deep water"), busy("water-teal", "Clear water"), calm("flow-ocean", "Ocean")]),
    theme("celebration", "Celebration", "meeting", ["#0b0906", "#1d1408"], "#ffffff", "#ffe2a8", "CMGSans", 700, [busy("bokeh-gold", "Gold lights"), busy("confetti-gold", "Confetti"), busy("bokeh-rose", "Rose lights")]),
    theme("youth", "Youth", "meeting", ["#031416", "#0b3b3f"], "#ffffff", "#35c4b0", "Inter", 700, [busy("haze-blue", "Stage lights"), busy("led-tunnel-teal", "Tunnel"), calm("flow-teal", "Teal")]),
    theme("memorial", "Memorial", "meeting", ["#0b0c0e", "#2a2c31"], "#f2efe2", "#e8e4dc", "Inter", 500, [calm("rays-white", "Soft rays"), calm("flow-sage", "Sage"), calm("haze-white", "Soft light")]),

    theme("advent", "Advent", "season", ["#050a18", "#0f1c3a"], "#ffffff", "#f8e2b0", "CMGSans", 500, [calm("flow-navygold", "Navy and gold"), busy("snow-dusk", "Snow at dusk"), busy("advent-christ", "Candles")]),
    theme("christmas", "Christmas", "season", ["#06120c", "#3a0b0e"], "#ffffff", "#fff1cf", "CMGSans", 700, [busy("stars-blue", "Night sky"), busy("bokeh-warm", "Warm lights"), busy("bokeh-christmas", "Christmas lights"), busy("snow-lights", "Snow and lights")]),
    theme("new-year", "New Year", "season", ["#050a18", "#0f1c3a"], "#ffffff", "#f4c26b", "Inter", 700, [calm("fireworks-gold", "Gold fireworks"), calm("fireworks-bright", "Bright fireworks"), busy("confetti-gold", "Confetti")]),
    theme("lent", "Lent", "season", ["#0b0c0e", "#2a2c31"], "#f2efe2", "#e8e4dc", "Inter", 500, [calm("flow-lent", "Ash"), calm("rays-crimson", "Wine rays"), busy("calvary-dusk", "Calvary at dusk")]),
    theme("good-friday", "Good Friday", "season", ["#100406", "#3a0a12"], "#fff3e0", "#f6d48a", "CMGSans", 500, [calm("rays-crimson", "Wine rays"), busy("calvary-dusk", "Calvary at dusk"), busy("cross-hill-dusk", "The hill at dusk")]),
    theme("easter", "Easter", "season", ["#1b2440", "#c9714d"], "#ffffff", "#fff6e6", "CMGSans", 700, [calm("rays-dawn", "Morning rays"), busy("calvary-sunrise", "Empty crosses"), busy("sky-dawn", "Dawn sky")]),
    theme("pentecost", "Pentecost", "season", ["#0a0504", "#2a0c06"], "#ffffff", "#ffd27a", "CMGSans", 700, [busy("embers-fire", "Embers"), calm("flow-ember", "Ember"), busy("haze-fire", "Fire lights")]),
    theme("spring", "Spring", "season", ["#13301c", "#4f8f58"], "#ffffff", "#fff7d6", "Inter", 600, [calm("flow-spring", "Spring"), busy("bokeh-spring", "Spring light"), busy("petals-blossom", "Blossom")]),
    theme("summer", "Summer", "season", ["#062a3a", "#0f6f83"], "#ffffff", "#fff3d0", "Inter", 600, [calm("flow-summer", "Summer"), busy("water-summer", "Summer water"), busy("flares-summer", "Sunlight")]),
    theme("harvest", "Harvest", "season", ["#140904", "#4a1c08"], "#ffffff", "#f6c26b", "CMGSans", 700, [busy("wheat-gold", "Wheat field"), busy("leaves-amber", "Falling leaves"), calm("flow-autumn", "Autumn")]),
    theme("winter", "Winter", "season", ["#06101c", "#14304a"], "#ffffff", "#f4fbff", "Inter", 600, [calm("flow-ice", "Ice"), busy("snow-soft", "Soft snow"), busy("aurora-ice", "Northern lights")])
]

const SEASON_THEME: Record<ChurchSeason, string | null> = {
    advent: "advent",
    christmas: "christmas",
    newYear: "new-year",
    epiphany: "christmas",
    lent: "lent",
    holyWeek: "good-friday",
    goodFriday: "good-friday",
    easter: "easter",
    pentecost: "pentecost",
    thanksgiving: "harvest",
    ordinary: null
}

export function themeById(id: string): ServiceTheme | undefined {
    return SERVICE_THEMES.find((a) => a.id === id)
}

/** the theme that fits the church season, if the season has one */
export function themeForSeason(season: ChurchSeason): ServiceTheme | undefined {
    return themeById(SEASON_THEME[season] || "")
}

/** a theme by what someone calls it: "christmas", "the Easter theme", "new years", "preaching" */
export function themeNamed(said: string): ServiceTheme | undefined {
    const words = said
        .toLowerCase()
        .replace(/[^a-z ]+/g, " ")
        .replace(/\b(the|a|an|theme|themes|look|looks|style|service|sunday|night|season|for|to|our|screen)\b/g, " ")
        .replace(/\s+/g, " ")
        .trim()
    if (!words) return undefined
    const OTHER_NAMES: Record<string, string> = {
        preaching: "sermon",
        teaching: "sermon",
        message: "sermon",
        "bible study": "sermon",
        praise: "worship",
        singing: "worship",
        songs: "worship",
        "new years": "new-year",
        "new year s": "new-year",
        crossover: "new-year",
        "watch night": "new-year",
        funeral: "memorial",
        thanksgiving: "harvest",
        autumn: "harvest",
        fall: "harvest",
        "holy week": "good-friday",
        "lord s supper": "communion",
        "lords supper": "communion",
        "holy communion": "communion",
        xmas: "christmas",
        "youth service": "youth",
        wedding: "celebration",
        anniversary: "celebration"
    }
    const plain = (name: string) => name.toLowerCase().replace(/-/g, " ")
    return SERVICE_THEMES.find((a) => plain(a.name) === words || plain(a.id) === words) || themeById(OTHER_NAMES[words] || "") || SERVICE_THEMES.find((a) => words.split(" ").includes(plain(a.name)))
}

export const backdropOf = (a: ServiceTheme) => `linear-gradient(160deg, ${a.backdrop[1]} 0%, ${a.backdrop[0]} 70%)`
export const loopUrl = (background: string) => `https://project-media.scriptural.online/${background}.mp4`
export const stillUrl = (background: string) => `https://project.scriptural.online/backgrounds/${background}-poster.webp`
export const previewUrl = (background: string) => `https://project.scriptural.online/backgrounds/${background}-poster-sm.webp`

// TEMPLATES (the canvas is 1920 by 1080)

const SHADOW = "text-shadow: 0px 3px 18px rgb(0 0 0 / 0.65);"
const BAND = "background-color: rgb(0 0 0 / 0.45);border-radius: 24px;padding: 30px;"

const wordsStyle = (a: ServiceTheme, size: number, color = a.words) => `font-family: ${a.font};font-size: ${size}px;font-weight: ${a.weight};color: ${color};${SHADOW}`

export const songTemplateId = (themeId: string) => `theme_${themeId}_song`
/** `versions` is how many Bible versions are side by side: 1 to 4 */
export const scriptureTemplateId = (themeId: string, busyBackground: boolean, versions = 1) => `theme_${themeId}_scripture${busyBackground ? "_band" : ""}${versions > 1 ? `_${versions}` : ""}`

export function songTemplate(a: ServiceTheme): Template {
    return {
        name: `${a.name} songs`,
        color: null,
        category: "song",
        items: [{ style: "top:88px;left:70px;height:904px;width:1780px;", align: "", lines: [{ align: "text-align: center;", text: [{ value: a.name, style: wordsStyle(a, 100) }] }] } as Item]
    }
}

export function scriptureTemplate(a: ServiceTheme, busyBackground: boolean, versions = 1): Template {
    const top = 50
    const gap = 25
    const height = Math.floor((830 - gap * (versions - 1)) / versions)
    const size = [80, 66, 50, 42][versions - 1]
    const verseBoxes = Array.from({ length: versions }, (_, i) => {
        const key = versions > 1 ? `scripture${i + 1}` : "scripture"
        return {
            style: `top: ${top + i * (height + gap)}px;left: 110px;width: 1700px;height: ${height}px;${busyBackground ? BAND : ""}`,
            align: "",
            lines: [
                {
                    align: "text-align: left;",
                    text: [
                        { value: `{${key}_number} `, style: wordsStyle(a, Math.round(size / 2), a.accent) },
                        { value: `{${key}_text}`, style: wordsStyle(a, size) }
                    ]
                }
            ]
        } as Item
    })

    return {
        name: `${a.name} scripture${busyBackground ? " (band)" : ""}${versions > 1 ? ` ${versions}` : ""}`,
        color: null,
        category: "scripture",
        settings: {
            mode: "scripture",
            styleOverrides: [
                { id: "brackets", pattern: "/\\[(.*?)\\]/", templateId: "brackets" },
                { id: "parentheses", pattern: "/\\((.*?)\\)/", templateId: "parentheses" }
            ]
        },
        items: [
            ...verseBoxes,
            {
                style: "top: 905px;left: 110px;width: 1700px;height: 140px;",
                align: "",
                lines: [
                    { align: "", text: [{ value: "{scripture_reference}", style: wordsStyle(a, 52, a.accent) }] },
                    { align: "", text: [{ value: "{scripture_name}", style: wordsStyle(a, 34, a.accent) }] }
                ]
            } as Item
        ]
    }
}

/** every template a theme option needs, by id */
export function templatesFor(a: ServiceTheme, option: ThemeOption): Record<string, Template> {
    const all: Record<string, Template> = { [songTemplateId(a.id)]: songTemplate(a) }
    for (const versions of [1, 2, 3, 4]) all[scriptureTemplateId(a.id, !!option.busy, versions)] = scriptureTemplate(a, !!option.busy, versions)
    return all
}
