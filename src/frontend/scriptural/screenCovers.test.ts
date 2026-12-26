import { readFileSync } from "node:fs"
import { join } from "node:path"
import { beforeEach, describe, expect, it, vi } from "vitest"
vi.mock("../stores", async () => {
    const { writable } = await import("svelte/store")
    return { outLocked: writable(false), outputs: writable({}), overlays: writable({}), styles: writable({}) }
})
const { toasts, pictures, playMedia } = vi.hoisted(() => ({ toasts: [] as string[], pictures: [] as { id: string; name: string; kind: string }[], playMedia: vi.fn() }))
vi.mock("../components/helpers/array", () => ({ clone: (value: any) => structuredClone(value) }))
vi.mock("../utils/common", () => ({ newToast: (text: string) => toasts.push(text) }))
vi.mock("../ai/agent/mediaLibrary", () => ({ mediaList: () => pictures }))
vi.mock("../components/actions/apiHelper", () => ({ playMedia }))
// the app's own setOutput for overlays: add keeps what is up, toggle takes one off the screen named
vi.mock("../components/helpers/output", async () => {
    const { get } = await import("svelte/store")
    const { outputs } = (await import("../stores")) as any
    const all = () => get(outputs) as any
    const active = () => Object.keys(all()).filter((id) => all()[id].active)
    return {
        getActiveOutputs: active,
        getFirstActiveOutput: () => ({ id: active()[0], ...all()[active()[0]] }),
        getOutputResolution: () => ({ width: 1920, height: 1080 }),
        setOutput: (type: string, data: any, toggle = false, outputId = "", add = false) =>
            outputs.update((screens: any) => {
                for (const id of outputId ? [outputId] : active()) {
                    const up: string[] = screens[id].out.overlays || []
                    if (type !== "overlays" || Array.isArray(data)) screens[id].out[type] = data
                    else if (toggle && up.includes(data)) screens[id].out.overlays = up.filter((overlay) => overlay !== data)
                    else screens[id].out.overlays = toggle || add ? [...new Set([...up, data])] : [data]
                }
                return screens
            })
    }
})
vi.mock("../components/output/clear", async () => {
    const { setOutput } = (await import("../components/helpers/output")) as any
    return { clearOverlays: vi.fn(() => setOutput("overlays", [])), clearTimers: vi.fn(() => setOutput("transition", null)) }
})
import { get } from "svelte/store"
import { clearOverlays } from "../components/output/clear"
import { outLocked, outputs, overlays } from "../stores"
import { blackScreen, isBlackScreen, isLogoScreen, overlayIsUp, pressLogo, putOverlayUp, showLogo, takeOverlayDown, toggleBlack } from "./screenCovers"

const out = (id = "main") => (get(outputs) as any)[id].out
const song = { id: "amazing", layout: "default", index: 2 }

beforeEach(() => {
    vi.clearAllMocks()
    toasts.length = 0
    pictures.length = 0
    outLocked.set(false)
    overlays.set({})
    outputs.set({ main: { active: true, out: { slide: song, overlays: ["notice"], background: { path: "/sky.mp4" } } }, foyer: { active: true, out: {} }, spare: { active: false, out: {} } } as any)
})

describe("black", () => {
    it("covers the words in one black box the size of the screen, and takes the overlays off", () => {
        expect(isBlackScreen()).toBe(false)
        blackScreen()
        expect(clearOverlays).toHaveBeenCalled()
        expect(out().slide).toMatchObject({ id: "tempText", tempItems: [{ style: "left:0px;top:0px;width:1920px;height:1080px;background-color: #000000;" }] })
        expect(out("foyer").slide.id).toBe("tempText")
        // the background stays under the black for when the black comes off
        expect(out().background).toEqual({ path: "/sky.mp4" })
        expect(isBlackScreen()).toBe(true)
    })

    it("comes off to exactly what was up, on every screen", () => {
        outputs.update((all: any) => ({ ...all, main: { ...all.main, out: { ...all.main.out, effects: ["snow"], transition: { duration: 5 } } }, foyer: { active: true, out: { slide: { id: "temp", tempItems: [{ type: "text" }] } } } }))
        const before = JSON.parse(JSON.stringify([out(), out("foyer").slide]))
        toggleBlack()
        // a slide on a timer does not walk out from under the black
        expect(out().transition).toBeNull()
        // pressed by the copilot as well: what is under it is still known
        blackScreen()
        toggleBlack()
        expect([out(), out("foyer").slide]).toEqual(before)
    })

    it("keeps a message that went up over the black, and forgets the words once others are up", () => {
        toggleBlack()
        putOverlayUp("message")
        toggleBlack()
        expect(out().overlays).toEqual(["notice", "message"])

        toggleBlack()
        const next = { id: "holy", layout: "default", index: 0 }
        outputs.update((all: any) => ({ ...all, main: { ...all.main, out: { ...all.main.out, slide: next } }, foyer: { ...all.foyer, out: { slide: next } } }))
        toggleBlack()
        toggleBlack()
        expect(out().slide).toEqual(next)
    })

    it("leaves nothing up when it was already black when the app started", () => {
        outputs.set({ main: { active: true, out: { slide: { id: "tempText", name: "Black screen" } } } } as any)
        toggleBlack()
        expect(out().slide).toBeNull()
    })

    it("goes on and off with the same press", () => {
        toggleBlack()
        expect(isBlackScreen()).toBe(true)
        toggleBlack()
        expect(isBlackScreen()).toBe(false)
    })

    it("does not count a screen that is switched off", () => {
        blackScreen()
        outputs.update((all: any) => ({ ...all, main: { ...all.main, active: false }, foyer: { ...all.foyer, active: false }, spare: { active: true, out: {} } }))
        expect(isBlackScreen()).toBe(false)
    })

    it("leaves a locked screen alone", () => {
        outLocked.set(true)
        blackScreen()
        toggleBlack()
        expect(out().slide).toEqual(song)
        expect(clearOverlays).not.toHaveBeenCalled()
        outLocked.set(false)
        blackScreen()
        outLocked.set(true)
        toggleBlack()
        expect(isBlackScreen()).toBe(true)
    })
})

describe("logo", () => {
    it("puts up the overlay named for it, in place of what is showing", () => {
        overlays.set({ a: { name: "Welcome" }, b: { name: "Church logo" } } as any)
        pictures.push({ id: "/logo.png", name: "logo", kind: "image" })
        expect(showLogo()).toBe(true)
        expect(out().overlays).toEqual(["b"])
        expect(out("foyer").overlays).toEqual(["b"])
        expect(out().slide).toBeNull()
        expect(playMedia).not.toHaveBeenCalled()
        // already up: it stays up
        expect(showLogo()).toBe(true)
        expect(out().overlays).toEqual(["b"])
        expect(isLogoScreen()).toBe(true)
    })

    it("comes off with the next press, and what it covered is back", () => {
        overlays.set({ b: { name: "Church logo" } } as any)
        const before = JSON.parse(JSON.stringify(out()))
        pressLogo()
        pressLogo()
        expect(out()).toMatchObject(before)
        expect(isLogoScreen()).toBe(false)

        // the same with a picture, which takes the background's place
        overlays.set({})
        pictures.push({ id: "/media/Logo.png", name: "Logo", kind: "image" })
        playMedia.mockImplementation(({ path }) => outputs.update((all: any) => ({ ...all, main: { ...all.main, out: { ...all.main.out, background: { path } } } })))
        pressLogo()
        expect(out()).toMatchObject({ slide: null, background: { path: "/media/Logo.png" } })
        expect(isLogoScreen()).toBe(true)
        pressLogo()
        expect(out()).toMatchObject(before)
    })

    it("changes places with black, and the words are still under it", () => {
        overlays.set({ b: { name: "Church logo" } } as any)
        const before = JSON.parse(JSON.stringify(out()))
        toggleBlack()
        pressLogo()
        expect([isBlackScreen(), isLogoScreen()]).toEqual([false, true])
        toggleBlack()
        expect([isBlackScreen(), isLogoScreen()]).toEqual([true, false])
        expect(out().overlays).toEqual([])
        toggleBlack()
        expect(out()).toMatchObject(before)
    })

    it("brings no old words back once the screen was cleared", () => {
        overlays.set({ b: { name: "Church logo" } } as any)
        pressLogo()
        outputs.update((all: any) => ({ ...all, main: { ...all.main, out: {} }, foyer: { ...all.foyer, out: {} } }))
        putOverlayUp("b")
        pressLogo()
        pressLogo()
        expect(out().slide || null).toBeNull()
    })

    it("shows a picture with Logo in its name when no overlay has one", () => {
        overlays.set({ a: { name: "Welcome" } } as any)
        pictures.push({ id: "/media/sky.jpg", name: "sky", kind: "image" }, { id: "/media/Logo.png", name: "Logo", kind: "image" })
        expect(showLogo()).toBe(true)
        expect(playMedia).toHaveBeenCalledWith({ path: "/media/Logo.png" })
        expect(out()).toMatchObject({ slide: null, overlays: [] })
    })

    it("says what to do when the church has no logo yet", () => {
        overlays.set({ a: { name: "Welcome" } } as any)
        expect(showLogo()).toBe(false)
        expect(toasts).toEqual([])
        pressLogo()
        expect(toasts).toEqual(["operator.no_logo"])
        expect(out().overlays).toEqual(["notice"])
        expect(playMedia).not.toHaveBeenCalled()
    })

    it("leaves a locked screen alone, and says nothing about a logo that is there", () => {
        overlays.set({ b: { name: "Logo" } } as any)
        outLocked.set(true)
        expect(showLogo()).toBe(true)
        pressLogo()
        expect(out().overlays).toEqual(["notice"])
        expect(toasts).toEqual([])
    })
})

describe("one overlay on and off", () => {
    it("goes up beside the others on every screen that is on", () => {
        putOverlayUp("message")
        putOverlayUp("message")
        expect(out().overlays).toEqual(["notice", "message"])
        expect(out("foyer").overlays).toEqual(["message"])
        expect(out("spare").overlays).toBeUndefined()
        expect(overlayIsUp("message")).toBe(true)
        expect(overlayIsUp("other")).toBe(false)
    })

    it("comes down from every screen it is on, and nothing else does", () => {
        putOverlayUp("message")
        // a screen switched off while it was up still holds it
        outputs.update((all: any) => ({ ...all, foyer: { ...all.foyer, active: false } }))
        takeOverlayDown("message")
        expect(out().overlays).toEqual(["notice"])
        expect(out("foyer").overlays).toEqual([])
        expect(overlayIsUp("message")).toBe(false)
        takeOverlayDown("message")
        expect(out().overlays).toEqual(["notice"])
    })
})

// where an operator finds them, read from the source: the app is never started in a test
describe("the buttons and the keys", () => {
    const read = (path: string) => readFileSync(join(__dirname, "..", path), "utf8")
    const en = JSON.parse(readFileSync(join(__dirname, "../../../public/lang/en.json"), "utf8"))

    it("has words in the language file for everything they say", () => {
        const sources = ["components/output/preview/ClearButtons.svelte", "components/main/popups/ScreenMessage.svelte", "components/main/popups/Shortcuts.svelte", "scriptural/screenCovers.ts", "scriptural/screenMessage.ts", "scriptural/countdownTo.ts"]
        const said = sources.flatMap((path) => [...read(path).matchAll(/operator\.([a-z0-9_]+)/g)].map((match) => match[1]))
        expect(said.length).toBeGreaterThan(30)
        expect(said.filter((key) => !en.operator[key])).toEqual([])
    })

    it("shows Black, Logo and Message with words, outside the clear buttons that hide on an empty screen", () => {
        const buttons = read("components/output/preview/ClearButtons.svelte")
        const row = buttons.slice(buttons.indexOf('<span class="group cover">'), buttons.indexOf('<div class="clear"'))
        for (const word of ["black", "logo", "message"]) expect(row).toContain(`<span class="caption"><T id="operator.${word}" /></span>`)
        expect(row).toContain("on:click={toggleBlack}")
        expect(row).toContain("on:click={pressLogo}")
        expect(row).toContain('activePopup.set("screen_message")')
        expect(row).toContain('variant={logo ? "contained" : "text"}')
        // black that is up shows in the accent, not as a black button
        expect(row).toContain('variant={black ? "contained" : "text"}')
        expect(buttons).toMatch(/\.group\.cover :global\(button\.contained\) \{\s+background: var\(--accent\) !important;/)
    })

    it("has the logo on F6 and black on F7, from the screen's own window too, and lists both", () => {
        const keys = read("utils/shortcuts.ts")
        expect(keys).toMatch(/F6: \(\) => \{\s+pressLogo\(\)/)
        expect(keys).toContain("if (!e?.repeat) toggleBlack()")
        expect(keys).toMatch(/allowThroughWindow = \[[^\]]*"F6", "F7", "F8"\]/)
        const list = read("components/main/popups/Shortcuts.svelte")
        expect(list).toContain('"operator.logo": "f6"')
        expect(list).toContain('"operator.black": "f7"')
    })
})
