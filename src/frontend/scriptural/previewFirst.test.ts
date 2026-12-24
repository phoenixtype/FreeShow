import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { get } from "svelte/store"
import { parse, walk } from "svelte/compiler"
import { beforeEach, describe, expect, it, vi } from "vitest"

const app = vi.hoisted(() => ({
    toasts: [] as string[],
    passage: null as any,
    output: { id: "main", out: {} } as any,
    upcoming: null as any,
    layout: [] as any[],
    playUpcoming: vi.fn(),
    playScripture: vi.fn(async () => {}),
    stepScreen: vi.fn(),
    picture: vi.fn(async (): Promise<any> => null)
}))
vi.mock("../stores", async () => {
    const { writable } = await import("svelte/store")
    return { outLocked: writable(false), overlays: writable({ lower: {}, logo: { locked: true } }), scriptureSettings: writable({}), showsCache: writable({ song: { name: "Way Maker", slides: { v: { group: "Verse" } } } }), special: writable({}) }
})
vi.mock("../utils/popup", () => ({}))
vi.mock("../utils/language", () => ({ translateText: (text: string) => text }))
vi.mock("../utils/common", () => ({ newToast: (text: string) => app.toasts.push(text) }))
vi.mock("../ai/agent/stepScreen", () => ({ stepScreen: app.stepScreen }))
vi.mock("../components/actions/actions", () => ({ slideHasAction: (actions: any, key: string) => !!actions?.slideActions?.find((a: any) => a.triggers?.[0] === key) }))
vi.mock("../components/drawer/bible/scripture", async () => {
    const { writable } = await import("svelte/store")
    return { screenScripture: writable(null), pickedPassage: () => ({ tabId: "kjv", reference: { book: 43 } }), passageKey: () => "43", playScripture: app.playScripture, prepareScripture: () => app.passage }
})
vi.mock("../components/edit/scripts/textStyle", () => ({ getItemText: (item: any) => item?.text || "" }))
vi.mock("../components/helpers/output", () => ({ getFirstActiveOutput: () => app.output, yieldsToSlide: (background: any) => !!background?.ignoreLayer }))
vi.mock("../components/helpers/OutputHelper", () => ({ OutputHelper: { peekNext: () => app.upcoming, playUpcoming: app.playUpcoming } }))
vi.mock("../components/helpers/show", () => ({ getGroupName: (_: any, _id: string, name: string) => name }))
vi.mock("../components/helpers/showActions", () => ({ getSlideBackground: app.picture }))
vi.mock("../components/helpers/shows", () => ({ _show: () => ({ layouts: () => ({ ref: () => [app.layout] }) }) }))

import { screenScripture } from "../components/drawer/bible/scripture"
import { outLocked, scriptureSettings, special } from "../stores"
import { clickToScreen, getNextUp, goLive, presentPicked, previewed, previewPicked, previewSlide, setPreviewFirst, slideName, withBackground, withLayer, withSlide, type Previewed } from "./previewFirst"

const click = { detail: 1 }
const doubleClick = { detail: 2 }
const item = (key: string): Previewed & { send: ReturnType<typeof vi.fn> } => ({ key, name: key, change: (out) => out, send: vi.fn() })

beforeEach(() => {
    vi.clearAllMocks()
    app.toasts.length = 0
    app.passage = null
    app.upcoming = null
    app.layout = []
    app.output = { id: "main", out: {} }
    outLocked.set(false)
    scriptureSettings.set({} as any)
    screenScripture.set(null)
    setPreviewFirst(true)
})

describe("a click with Preview first on", () => {
    it("shows it and leaves the screen alone, until Go live", () => {
        const song = item("song")
        clickToScreen(click, song)
        expect(get(previewed)).toBe(song)
        expect(song.send).not.toHaveBeenCalled()

        goLive()
        expect(song.send).toHaveBeenCalledTimes(1)
        expect(get(previewed)).toBeNull()
    })

    it("a double-click goes live once", () => {
        const song = item("song")
        clickToScreen(click, song)
        clickToScreen(doubleClick, song)
        clickToScreen({ detail: 3 }, song)
        expect(song.send).toHaveBeenCalledTimes(1)
    })

    it("a second click on something else is not a double-click on it", () => {
        const [first, second] = [item("first"), item("second")]
        clickToScreen(click, first)
        clickToScreen(doubleClick, second)
        expect(first.send).not.toHaveBeenCalled()
        expect(second.send).not.toHaveBeenCalled()
    })

    it("from the keyboard, the first press shows it and the second goes live", () => {
        const song = item("song")
        clickToScreen({ detail: 0 }, song)
        expect(song.send).not.toHaveBeenCalled()
        clickToScreen({ detail: 0 }, song)
        expect(song.send).toHaveBeenCalledTimes(1)
    })

    it("can look at things while the screen is locked, but not send them", () => {
        outLocked.set(true)
        const song = item("song")
        clickToScreen(click, song)
        goLive()
        expect(song.send).not.toHaveBeenCalled()
        expect(get(previewed)).toBe(song)
        expect(app.toasts).toEqual(["operator.screen_locked"])
    })

    it("Ctrl+Enter in a search still goes straight up", () => {
        const song = item("song")
        clickToScreen(null, song)
        expect(song.send).toHaveBeenCalledTimes(1)
    })
})

describe("a click with Preview first off", () => {
    it("is off until someone turns it on, and goes straight to the screen", () => {
        special.set({})
        const song = item("song")
        clickToScreen(click, song)
        expect(song.send).toHaveBeenCalledTimes(1)
        expect(get(previewed)).toBeNull()

        outLocked.set(true)
        clickToScreen(click, song)
        expect(song.send).toHaveBeenCalledTimes(1)
    })

    it("turning it off drops what was in the preview", () => {
        clickToScreen(click, item("song"))
        setPreviewFirst(false)
        expect(get(previewed)).toBeNull()
    })
})

describe("the preview is what the screen will look like", () => {
    const slide = { id: "song", layout: "one", index: 0 }
    const out = { slide: { id: "old" }, background: { path: "sky.mp4" }, overlays: ["lower", "logo"], effects: ["snow"] }

    it("a slide keeps what is behind it, or brings its own", () => {
        expect(withSlide(slide)(out)).toEqual({ ...out, slide })
        expect(withSlide(slide, { path: "own.jpg" })(out).background).toEqual({ path: "own.jpg" })
        expect(withSlide(slide)({ ...out, background: { path: "film.mp4", ignoreLayer: true } }).background).toBeNull()
    })

    it("a slide's own overlays and clear actions count", () => {
        app.layout = [{ data: { overlays: ["name"], actions: { slideActions: [{ triggers: ["clear_overlays"] }, { triggers: ["clear_background"] }] } } }]
        expect(withSlide(slide)(out)).toMatchObject({ background: null, overlays: ["logo", "name"], effects: [] })
    })

    it("a film in front of the words takes them off; a picture behind them does not", () => {
        expect(withBackground({ path: "film.mp4", ignoreLayer: true })(out).slide).toBeNull()
        expect(withBackground({ path: "sky.jpg" })(out).slide).toEqual({ id: "old" })
        expect(withBackground({ path: "sky.jpg" })({ slide: { id: "x", type: "pdf" } }).slide).toBeNull()
    })

    it("an overlay goes on or comes off", () => {
        expect(withLayer("overlays", "name", true)(out).overlays).toEqual(["lower", "logo", "name"])
        expect(withLayer("overlays", "lower", false)(out).overlays).toEqual(["logo"])
    })

    it("a slide's picture joins when it is found, unless something else was clicked by then", async () => {
        app.picture.mockResolvedValue({ path: "own.jpg" })
        previewSlide(click, slide, "", vi.fn())
        await vi.waitFor(() => expect(get(previewed)?.change({}).background).toEqual({ path: "own.jpg" }))

        const other = item("other")
        previewSlide(click, slide, "", vi.fn())
        clickToScreen(click, other)
        await new Promise((resolve) => setTimeout(resolve))
        expect(get(previewed)).toBe(other)
    })

    it("a slide goes by its song and its group", () => {
        app.layout = [{ id: "v", layoutIndex: 0 }]
        expect(slideName(slide)).toBe("Way Maker, Verse")
    })
})

describe("passages", () => {
    const passage = () => ({ name: "John 3:16", slide: { id: "temp" }, background: null, send: vi.fn() })

    it("Go live sends the very passage that was checked", async () => {
        const john = (app.passage = passage())
        await previewPicked()
        expect(get(previewed)?.name).toBe("John 3:16")
        app.passage = passage()
        goLive()
        expect(john.send).toHaveBeenCalledTimes(1)
    })

    it("one that is ready too late does not push out a later click", async () => {
        let ready = (_: any) => {}
        app.passage = new Promise((resolve) => (ready = resolve))
        const waiting = previewPicked()
        const song = item("song")
        clickToScreen(click, song)
        ready(passage())
        await waiting
        expect(get(previewed)).toBe(song)
    })

    it("presenting one empties its preview and leaves other things there", async () => {
        app.passage = passage()
        await previewPicked()
        await presentPicked()
        expect(app.playScripture).toHaveBeenCalledTimes(1)
        expect(get(previewed)).toBeNull()

        const song = item("song")
        clickToScreen(click, song)
        await presentPicked()
        expect(get(previewed)).toBe(song)
    })
})

describe("with nothing chosen, the preview has what comes next", () => {
    it("the slide Next would put up", () => {
        app.upcoming = { id: "song", layout: "one", index: 1 }
        expect(getNextUp()?.slide).toEqual(app.upcoming)
        goLive()
        expect(app.playUpcoming).toHaveBeenCalledTimes(1)
    })

    it("the next verse, only when it is certain", () => {
        const up = (verses: any[], next: any) => {
            app.output = { id: "main", out: { slide: { id: "temp", nextSlides: [next] } } }
            screenScripture.set({ reference: { book: 43, chapters: [3], verses } })
        }
        up([["16"]], [{ text: "For God sent not his Son" }])
        expect(getNextUp()?.slide.tempItems).toEqual([{ text: "For God sent not his Son" }])
        goLive()
        expect(app.stepScreen).toHaveBeenCalledWith("next")

        up([["16", "17"]], [{ text: "words" }])
        expect(getNextUp()).toBeNull()
        up([["16_1"]], [{ text: "words" }])
        expect(getNextUp()).toBeNull()
        up([["36"]], [{ text: " " }])
        expect(getNextUp()).toBeNull()
    })
})

// GUARDS

const root = join(__dirname, "..", "components")
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((a) => (a.isDirectory() ? files(join(dir, a.name)) : a.name.endsWith(".svelte") ? [join(dir, a.name)] : []))

/** the click handlers written in the markup */
function clickHandlers(path: string): string[] {
    const source = readFileSync(path, "utf8").replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/g, "")
    const found: string[] = []
    walk(parse(source).html as any, {
        enter(node: any) {
            if (node.type === "EventHandler" && node.name === "click" && node.expression) found.push(source.slice(node.expression.start, node.expression.end))
        }
    })
    return found
}

describe("no click slips past the preview", () => {
    it("nothing in the drawer or the show area sends to the screen from its markup", () => {
        const direct = [...files(join(root, "drawer")), ...files(join(root, "show"))].flatMap((path) =>
            clickHandlers(path)
                .filter((handler) => /\b(setOutput|startScene)\(/.test(handler) && !handler.includes("clickToScreen("))
                .map(() => path.slice(root.length + 1))
        )
        expect(direct).toEqual([])
    })

    it("everything that can be clicked onto the screen uses it", () => {
        for (const path of ["show/Slides", "show/Show", "show/VideoShow", "show/pdf/PdfPreview", "show/folder/FolderShow", "show/overlay/OverlayPreview", "show/effect/EffectPreview", "show/media/MediaPreview", "show/tools/Media", "drawer/pages/Overlays", "drawer/pages/Scenes", "drawer/effects/Effects", "drawer/media/Media", "drawer/media/MediaCard", "drawer/player/PlayerVideos"]) {
            expect(readFileSync(join(root, path + ".svelte"), "utf8"), path).toMatch(/clickToScreen\(|previewSlide\(/)
        }
    })

    it("a click on a verse never plays it", () => {
        const verse = clickHandlers(join(root, "drawer/bible/Scripture.svelte")).filter((handler) => handler.includes("updateVersesSelection"))
        expect(verse).toHaveLength(1)
        expect(verse[0]).not.toMatch(/playScripture|present/)
    })
})
