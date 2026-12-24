// what is on the screen and what the operator is looking at are two things
import { get } from "svelte/store"
import { beforeEach, describe, expect, it, vi } from "vitest"

const app = vi.hoisted(() => ({ sent: [] as any[], bibles: {} as any }))
vi.mock("json-bible", () => ({ default: async (data: any) => app.bibles[data.key] }))
vi.mock("../../helpers/output", async () => {
    const { get } = await import("svelte/store")
    const { outputs } = (await import("../../../stores")) as any
    const first = () => ({ id: "main", ...(get(outputs) as any).main })
    return {
        getAllNormalOutputs: () => [first()],
        getFirstActiveOutput: first,
        setOutput: (type: string, data: any) => {
            app.sent.push({ type, data })
            outputs.update((a: any) => ({ main: { ...a.main, out: { ...a.main.out, [type]: data } } }))
        }
    }
})
vi.mock("../../../utils/popup", () => ({}))
vi.mock("../../../utils/language", () => ({ translateText: (text: string) => text }))
vi.mock("../../../utils/templates", () => ({
    TemplateHelper: class {
        getPlainText = () => "{scripture_text}"
        getItems = () => []
        getSetting = () => undefined
        createSlides = () => [[]]
        runActions = () => {}
    }
}))
vi.mock("../../../converters/bebliaBible", () => ({ defaultBibleBookNames: {} }))
vi.mock("../../../converters/importHelpers", () => ({ createCategory: vi.fn() }))
vi.mock("../../../classes/Show", () => ({ ShowObj: class {} }))
vi.mock("../../edit/scripts/textStyle", () => ({ getItemText: () => "" }))
vi.mock("../../helpers/media", () => ({ getMediaStyle: () => ({}) }))
vi.mock("../../helpers/show", () => ({ checkName: (name: string) => name }))
vi.mock("../../helpers/shows", () => ({ _show: vi.fn() }))
vi.mock("../../helpers/layout", () => ({}))
vi.mock("../../helpers/mover", () => ({}))
vi.mock("../../actions/actions", () => ({ customActionActivation: vi.fn(), runAction: vi.fn() }))
vi.mock("../../../utils/analytics", () => ({ trackScriptureUsage: vi.fn() }))
vi.mock("../../helpers/history", () => ({ history: vi.fn() }))
vi.mock("../../../IPC/main", () => ({ requestMain: async () => null, sendMain: vi.fn() }))

import { activeScripture, drawerTabsData, outputs, scriptures, scripturesCache, scriptureSettings } from "../../../stores"
import { passageIsUp, playScripture, screenScripture, stepFromScreen } from "./scripture"

const LONG = "one two three four five six seven eight nine ten, eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen"
const words = (chapter: number, verse: number) => (chapter === 1 && verse === 3 ? LONG : `chapter ${chapter} verse ${verse}`)

function bible(chapters: number[]) {
    const chapter = (number: number) => {
        const count = chapters[number - 1]
        if (!count) throw new Error("no chapter")
        const verses = Array.from({ length: count }, (_, i) => ({ number: i + 1, text: words(number, i + 1) }))
        return { data: { number, verses }, getVerse: (v: number) => ({ getHTML: () => verses[Number(v) - 1]?.text || "", getText: () => verses[Number(v) - 1]?.text || "" }), getVerses: () => verses }
    }
    return { data: { metadata: {}, books: [] }, getBook: () => ({ name: "John", getAbbreviation: () => "Jn", getChapter: (number: number) => chapter(number) }) }
}

const pick = (chapter: number, verses: string[], tab = "kjv") => {
    drawerTabsData.set({ scripture: { enabled: true, activeSubTab: tab } } as any)
    activeScripture.set({ id: tab, reference: { book: 43, chapters: [chapter], verses: [verses] } } as any)
}
const onScreen = () => {
    const { chapters, verses } = get(screenScripture)!.reference
    return `${chapters[0]}:${verses[0].join(",")}`
}

beforeEach(async () => {
    app.sent.length = 0
    app.bibles = { kjv: bible([4, 3]) }
    outputs.set({ main: { active: true, enabled: true, out: {} } } as any)
    scriptures.set({ kjv: { name: "KJV" }, web: { name: "WEB" } } as any)
    scripturesCache.set({ kjv: { key: "kjv", books: [] }, web: { key: "kjv", books: [] } } as any)
    scriptureSettings.set({ smartSplit: false, template: "scripture" } as any)
    screenScripture.set(null)
})

describe("the passage on the screen", () => {
    it("is told apart from the one being looked at", async () => {
        pick(1, ["2"])
        expect(passageIsUp()).toBe(false)
        await playScripture()
        expect(passageIsUp()).toBe(true)
        pick(2, ["1"])
        expect(passageIsUp()).toBe(false)
        pick(1, ["2"], "web")
        expect(passageIsUp()).toBe(false)
    })

    it("moves on from its own verse, and the operator's place stays", async () => {
        pick(1, ["1"])
        await playScripture()
        pick(2, ["3"])
        expect(await stepFromScreen(false)).toBe(true)
        expect(onScreen()).toBe("1:2")
        expect(get(activeScripture).reference).toMatchObject({ chapters: [2], verses: [["3"]] })
        expect(app.sent.filter((a) => a.type === "slide")).toHaveLength(2)
    })

    it("carries into the next chapter and back, and stops at the ends", async () => {
        pick(1, ["4"])
        await playScripture()
        pick(1, ["1"])
        await stepFromScreen(false)
        expect(onScreen()).toBe("2:1")
        await stepFromScreen(true)
        expect(onScreen()).toBe("1:4")

        pick(2, ["3"])
        await playScripture()
        expect(await stepFromScreen(false)).toBe(false)
        expect(onScreen()).toBe("2:3")
    })

    it("goes through the parts of a long verse", async () => {
        scriptureSettings.set({ smartSplit: false, template: "scripture", splitLongVerses: true, longVersesChars: 60 } as any)
        pick(1, ["2"])
        await playScripture()
        pick(2, ["1"])
        await stepFromScreen(false)
        expect(onScreen()).toBe("1:3_1")
        await stepFromScreen(false)
        expect(onScreen()).toBe("1:3_2")
        await stepFromScreen(true)
        expect(onScreen()).toBe("1:3_1")
    })
})
