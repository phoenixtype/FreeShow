import { beforeEach, describe, expect, it, vi } from "vitest"
const { requestMain } = vi.hoisted(() => ({ requestMain: vi.fn() }))
vi.mock("../IPC/main", () => ({ requestMain }))
vi.mock("../stores", async () => {
    const { writable } = await import("svelte/store")
    return { outputs: writable({}), styles: writable({}), templates: writable({}) }
})
vi.mock("../components/helpers/output", async () => {
    const { get } = await import("svelte/store")
    const { outputs } = await import("../stores")
    return { getFirstActiveOutput: () => Object.entries(get(outputs) as any).map(([id, a]: any) => ({ id, ...a }))[0] }
})
vi.mock("../components/helpers/array", () => ({ clone: (value: any) => (value === undefined ? value : JSON.parse(JSON.stringify(value))) }))
// the real history writes the whole style in one step; that is all these tests need from it
vi.mock("../components/helpers/history", async () => {
    const { styles } = await import("../stores")
    return { history: ({ newData, oldData }: any) => styles.update((all: any) => ({ ...all, [oldData.id]: newData.data })) }
})
import { get } from "svelte/store"
import { outputs, styles, templates } from "../stores"
import { activeServiceTheme, applyServiceTheme, removeServiceTheme } from "./applyServiceTheme"

const style = () => (get(styles) as any).default

beforeEach(() => {
    requestMain.mockReset()
    requestMain.mockResolvedValue({ path: "/media/stars-blue.mp4" })
    outputs.set({ main: { name: "Primary", style: "default" } } as any)
    styles.set({ default: { name: "Default", justifyAndTidy: true } } as any)
    templates.set({})
})

describe("choosing a theme", () => {
    it("sets the backdrop, the song words and the scripture words together, and keeps the style's other settings", async () => {
        const outcome = await applyServiceTheme("christmas")
        expect(outcome).toMatchObject({ ok: true, backgroundSaved: true })
        expect(style()).toMatchObject({ name: "Default", justifyAndTidy: true, template: "theme_christmas_song", templateScripture: "theme_christmas_scripture_band", templateScripture_2: "theme_christmas_scripture_band_2", backgroundImage: "/media/stars-blue.mp4" })
        expect(style().background).toContain("-gradient")
        expect(Object.keys(get(templates))).toContain("theme_christmas_song")
        expect(activeServiceTheme()).toMatchObject({ option: 0, moving: true, theme: { id: "christmas" } })
    })

    it("saves the moving background on this computer once, by a name it can find again", async () => {
        await applyServiceTheme("christmas")
        expect(requestMain.mock.calls[0][1]).toEqual({ source: "https://project-media.scriptural.online/stars-blue.mp4", name: "stars-blue.mp4", reuse: true })
    })

    it("saves a still picture when the church asks for no movement", async () => {
        requestMain.mockResolvedValue({ path: "/media/stars-blue.webp" })
        await applyServiceTheme("christmas", 0, false)
        expect(requestMain.mock.calls[0][1]).toMatchObject({ source: "https://project.scriptural.online/backgrounds/stars-blue-poster.webp", name: "stars-blue.webp" })
        expect(style().backgroundImage).toBe("/media/stars-blue.webp")
    })

    it("still changes the words and backdrop with no internet, and says the background was not saved", async () => {
        requestMain.mockResolvedValue({ error: "Could not download it." })
        const outcome = await applyServiceTheme("easter")
        expect(outcome).toMatchObject({ ok: true, backgroundSaved: false })
        expect(style().template).toBe("theme_easter_song")
        expect(style().backgroundImage).toBe("")
    })

    it("does not put a late background on a theme chosen after it", async () => {
        let finishFirst: (saved: any) => void = () => undefined
        requestMain.mockReturnValueOnce(new Promise((resolve) => (finishFirst = resolve)))
        const first = applyServiceTheme("christmas")
        requestMain.mockResolvedValue({ path: "/media/rays-dawn.mp4" })
        await applyServiceTheme("easter")
        finishFirst({ path: "/media/stars-blue.mp4" })
        await first
        expect(style().backgroundImage).toBe("/media/rays-dawn.mp4")
    })

    it("leaves a theme template the church has edited as it is", async () => {
        templates.set({ theme_christmas_song: { name: "Ours", color: null, category: "song", items: [] } } as any)
        await applyServiceTheme("christmas")
        expect((get(templates) as any).theme_christmas_song.name).toBe("Ours")
    })

    it("gives a screen with no style one to wear", async () => {
        outputs.set({ main: { name: "Primary" } } as any)
        styles.set({})
        await applyServiceTheme("worship")
        expect((get(outputs) as any).main.style).toBe("default")
        expect(style().template).toBe("theme_worship_song")
    })

    it("refuses a theme or option that does not exist", async () => {
        expect(await applyServiceTheme("nope")).toMatchObject({ ok: false })
        expect(await applyServiceTheme("christmas", 99)).toMatchObject({ ok: false })
        expect(style().theme).toBeUndefined()
    })
})

describe("taking the theme off", () => {
    it("puts back what the style had before the first theme, however many were tried", async () => {
        styles.set({ default: { name: "Default", background: "#102030", template: "big" } } as any)
        await applyServiceTheme("christmas")
        await applyServiceTheme("easter", 1)
        expect(removeServiceTheme()).toBe(true)
        expect(style()).toEqual({ name: "Default", background: "#102030", template: "big" })
        expect(activeServiceTheme()).toBeNull()
    })

    it("does nothing when no theme is on", () => {
        expect(removeServiceTheme()).toBe(false)
    })
})
