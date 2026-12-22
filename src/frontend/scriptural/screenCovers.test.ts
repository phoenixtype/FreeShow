import { readFileSync } from "node:fs"
import { join } from "node:path"
import { beforeEach, describe, expect, it, vi } from "vitest"
vi.mock("../stores", async () => {
    const { writable } = await import("svelte/store")
    return { outLocked: writable(false), outputs: writable({}), overlays: writable({}), styles: writable({}) }
})
const { toasts, pictures, playMedia } = vi.hoisted(() => ({ toasts: [] as string[], pictures: [] as { id: string; name: string; kind: string }[], playMedia: vi.fn() }))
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
    return { clearOverlays: vi.fn(() => setOutput("overlays", [])), clearSlide: vi.fn(() => setOutput("slide", null)) }
})
import { get } from "svelte/store"
import { clearOverlays, clearSlide } from "../components/output/clear"
import { outLocked, outputs, overlays } from "../stores"
import { blackScreen, isBlackScreen, overlayIsUp, pressLogo, putOverlayUp, showLogo, takeBlackOff, takeOverlayDown, toggleBlack } from "./screenCovers"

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

    it("comes off, and only when it is what is up", () => {
        takeBlackOff()
        expect(clearSlide).not.toHaveBeenCalled()
        expect(out().slide).toEqual(song)
        blackScreen()
        takeBlackOff()
        expect(out().slide).toBeNull()
        expect(out().background).toEqual({ path: "/sky.mp4" })
        expect(isBlackScreen()).toBe(false)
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
        takeBlackOff()
        expect(isBlackScreen()).toBe(true)
    })
})

describe("logo", () => {
    it("puts up the overlay named for it, over what is showing", () => {
        overlays.set({ a: { name: "Welcome" }, b: { name: "Church logo" } } as any)
        pictures.push({ id: "/logo.png", name: "logo", kind: "image" })
        expect(showLogo()).toBe(true)
        expect(out().overlays).toEqual(["notice", "b"])
        expect(out("foyer").overlays).toEqual(["b"])
        expect(out().slide).toEqual(song)
        expect(playMedia).not.toHaveBeenCalled()
        // already up: it stays up
        expect(showLogo()).toBe(true)
        expect(out().overlays).toEqual(["notice", "b"])
    })

    it("shows a picture with Logo in its name when no overlay has one", () => {
        overlays.set({ a: { name: "Welcome" } } as any)
        pictures.push({ id: "/media/sky.jpg", name: "sky", kind: "image" }, { id: "/media/Logo.png", name: "Logo", kind: "image" })
        expect(showLogo()).toBe(true)
        expect(playMedia).toHaveBeenCalledWith({ path: "/media/Logo.png" })
        expect(out().overlays).toEqual(["notice"])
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
        // black that is up shows in the accent, not as a black button
        expect(row).toContain('variant={black ? "contained" : "text"}')
        expect(buttons).toMatch(/\.group\.cover :global\(button\.contained\) \{\s+background: var\(--accent\) !important;/)
    })

    it("has the logo on F6 and black on F7, from the screen's own window too, and lists both", () => {
        const keys = read("utils/shortcuts.ts")
        expect(keys).toMatch(/F6: \(\) => \{\s+pressLogo\(\)/)
        expect(keys).toContain("if (!e?.repeat) toggleBlack()")
        expect(keys).toMatch(/allowThroughWindow = \[[^\]]*"F6", "F7"\]/)
        const list = read("components/main/popups/Shortcuts.svelte")
        expect(list).toContain('"operator.logo": "f6"')
        expect(list).toContain('"operator.black": "f7"')
    })
})
