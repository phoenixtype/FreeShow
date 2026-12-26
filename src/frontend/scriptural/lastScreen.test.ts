import { readFileSync } from "node:fs"
import { beforeEach, describe, expect, it, vi } from "vitest"
const { requestMain, sendMain, loadShows, cover } = vi.hoisted(() => ({ requestMain: vi.fn(), sendMain: vi.fn(), loadShows: vi.fn(async () => {}), cover: { now: null as any } }))
vi.mock("../IPC/main", () => ({ requestMain, sendMain }))
vi.mock("../components/helpers/setShow", () => ({ loadShows }))
vi.mock("../components/drawer/bible/scripture", async () => ({ screenScripture: (await import("svelte/store")).writable(null) }))
vi.mock("./screenCovers", () => ({ getCovered: () => cover.now, setCovered: (value: any) => (cover.now = value) }))
vi.mock("../components/output/clear", async () => {
    const { outputs, outputCache } = await import("../stores")
    const { get } = await import("svelte/store")
    return { restoreOutput: () => (outputs.update((all: any) => ({ ...all, main: { ...all.main, out: (get(outputCache) as any).main } })), outputCache.set(null)) }
})
import { get } from "svelte/store"
import { screenScripture } from "../components/drawer/bible/scripture"
import { outputCache, outputs, shows } from "../stores"
import { lastScreenOffered, offerLastScreen, putBackLastScreen, watchScreen } from "./lastScreen"

const show = (out: any) => outputs.set({ main: { enabled: true, active: true, out } } as any)
const kept = () => sendMain.mock.calls.map(([, data]) => data)

beforeEach(() => {
    vi.useFakeTimers()
    sendMain.mockClear()
    requestMain.mockReset()
    outputCache.set(null)
    screenScripture.set(null)
    cover.now = null
    shows.set({ song: { name: "Song" } } as any)
    show({})
})

describe("what was on the screen, after a crash", () => {
    it("is kept whenever the screen changes, and dropped when it is empty", () => {
        const stop = watchScreen()
        vi.advanceTimersByTime(1000)
        // starting with an empty screen must not throw away what is about to be offered
        expect(kept()).toEqual([])

        show({ slide: { id: "song", index: 0 } })
        show({ slide: { id: "song", index: 1 } })
        vi.advanceTimersByTime(1000)
        expect(kept()).toEqual([{ outs: { main: { slide: { id: "song", index: 1 } } }, scripture: null, covered: null }])

        show({ slide: null, overlays: [] })
        vi.advanceTimersByTime(1000)
        expect(kept()[1]).toBeNull()
        stop()
    })

    it("is offered at the next start, and only put back when asked", async () => {
        const slide = { id: "song", index: 1 }
        requestMain.mockResolvedValue({ outs: { main: { slide } }, scripture: { reference: { book: 43 } }, covered: null })
        await offerLastScreen()
        expect(get(lastScreenOffered)).toBe(true)
        expect(get(outputs).main.out).toEqual({})
        // a song that is not loaded would come up empty
        expect(loadShows).toHaveBeenCalledWith(["song"])

        putBackLastScreen()
        expect(get(outputs).main.out?.slide).toEqual(slide)
        expect(get(screenScripture)).toEqual({ reference: { book: 43 } })
        expect(get(lastScreenOffered)).toBe(false)
    })

    it("offers nothing after a normal quit, or once something else is up", async () => {
        requestMain.mockResolvedValue(null)
        await offerLastScreen()
        expect(get(lastScreenOffered)).toBe(false)

        requestMain.mockResolvedValue({ outs: { main: { slide: { id: "song" } } } })
        await offerLastScreen()
        outputCache.set(null)
        expect(get(lastScreenOffered)).toBe(false)
    })

    it("says so on the button", () => {
        expect(readFileSync("src/frontend/components/output/preview/ClearButtons.svelte", "utf8")).toContain('"operator.put_back"')
        expect(JSON.parse(readFileSync("public/lang/en.json", "utf8")).operator.put_back).toBe("Put back what was on the screen")
    })
})
