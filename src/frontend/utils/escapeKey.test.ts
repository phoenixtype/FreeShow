import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

const read = (path: string) => readFileSync(`src/${path}`, "utf8")

// Escape closes menus and leaves boxes all day long. It must never take the words off the projector.
describe("Escape and the screen", () => {
    const keys = read("frontend/utils/shortcuts.ts")
    const preview = keys.slice(keys.indexOf("export const previewShortcuts"), keys.indexOf("function isTimelineActive"))

    it("clears nothing with Escape, and everything with F8", () => {
        expect(preview).not.toMatch(/Escape:/)
        expect(preview).toMatch(/F8: \(e\?: KeyboardEvent\) => \{\s+if \(!e\?\.repeat\) clearAll\(true\)/)
    })

    it("sends F8 on from the screen's own window, not Escape", () => {
        const allowed = keys.match(/allowThroughWindow = \[(.*)\]/)?.[1] || ""
        expect(allowed).toContain('"F8"')
        expect(allowed).not.toContain("Escape")
    })

    it("still gives the computer back when it has one screen and the words cover it", () => {
        expect(keys).toMatch(/if \(e\.key === "Escape" && \(!contentDisplayed \|\| isOnlyScreen\(\)\)\) return hideDisplay\(\)/)
    })

    it("does the same on the phone remotes", () => {
        for (const page of ["server/controller/App.svelte", "server/remote/components/Main.svelte"]) {
            expect(read(page)).not.toContain('"Escape"')
            expect(read(page)).toContain('e.key === "F8"')
        }
    })

    it("tells the operator which key it is", () => {
        expect(read("frontend/components/output/preview/ClearButtons.svelte")).toContain('title="clear.all [F8]"')
        expect(read("frontend/components/main/popups/Shortcuts.svelte")).toContain('"clear.all": "f8"')
    })
})
