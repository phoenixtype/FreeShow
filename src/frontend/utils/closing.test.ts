import { readFileSync } from "node:fs"
import { beforeEach, describe, expect, it } from "vitest"
import { get } from "svelte/store"
import { activePopup, errorHasOccurred, outputs, overlays, saved, special } from "../stores"
import { shouldAskBeforeClosing } from "./closing"

const showing = (out: any) => outputs.set({ main: { enabled: true, active: true, out } } as any)

beforeEach(() => {
    special.set({})
    errorHasOccurred.set(false)
    activePopup.set(null)
    saved.set(true)
    overlays.set({ notice: { name: "Notice", locked: true } } as any)
    showing({})
})

describe("closing the window", () => {
    it("asks while anything is on the screen, also with everything saved", () => {
        for (const out of [{ slide: { id: "song" } }, { background: { path: "/sky.mp4" } }, { overlays: ["notice"] }]) {
            showing(out)
            expect(shouldAskBeforeClosing()).toBe(true)
        }
    })

    it("closes at once with an empty screen, unless asked to check", () => {
        expect(shouldAskBeforeClosing()).toBe(false)
        showing({ slide: null, background: null, overlays: [] })
        expect(shouldAskBeforeClosing()).toBe(false)
        special.set({ showClosePopup: true })
        expect(shouldAskBeforeClosing()).toBe(true)
        expect(get(activePopup)).toBeNull()
    })

    it("is what closing goes by, and the box says why it asks", () => {
        expect(readFileSync("src/frontend/utils/save.ts", "utf8")).toContain('if (!skipPopup && shouldAskBeforeClosing()) activePopup.set("unsaved")')
        expect(readFileSync("src/frontend/components/main/popups/Unsaved.svelte", "utf8")).toContain('<T id="popup.quit_on_screen" />')
        expect(JSON.parse(readFileSync("public/lang/en.json", "utf8")).popup.quit_on_screen).toMatch(/on the screen/)
    })
})
