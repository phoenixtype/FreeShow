import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { fitPictures } from "./fitPictures"

const read = (file: string) => readFileSync(`src/frontend/components/output/preview/${file}`, "utf8")
const used = (heights: number[], { scale, side }: { scale: number; side: boolean }) => (side ? Math.max(...heights) : heights.reduce((a, b) => a + b, 0)) * scale

describe("the pictures give way to the live controls", () => {
    it("takes the full width while there is room", () => {
        expect(fitPictures([155], 300)).toEqual({ scale: 1, side: false })
        expect(fitPictures([155, 155], 320)).toEqual({ scale: 1, side: false })
    })

    it("shrinks both, one over the other, on a laptop", () => {
        const fit = fitPictures([155, 155], 200)
        expect(fit.side).toBe(false)
        expect(fit.scale).toBeCloseTo(200 / 310)
    })

    it("goes side by side when that draws them larger", () => {
        const fit = fitPictures([155, 155], 90)
        expect(fit.side).toBe(true)
        expect(fit.scale).toBeLessThan(0.5)
        expect(fit.scale).toBeGreaterThan(90 / 310)
    })

    it("never needs more than there is, down to a size that can still be seen", () => {
        for (let room = 60; room < 400; room += 10) expect(used([155, 155], fitPictures([155, 155], room))).toBeLessThanOrEqual(room)
        expect(fitPictures([155], -40).scale).toBeGreaterThan(0.2)
        expect(fitPictures([], 100)).toEqual({ scale: 1, side: false })
    })

    it("lets nothing lie over Go live, Previous and Next", () => {
        const preview = read("Preview.svelte")
        expect(preview).not.toMatch(/position: sticky/)
        const controls = preview.slice(preview.indexOf('class="controls"'))
        expect(controls.indexOf("<PreviewFirst")).toBeLessThan(controls.indexOf("<ShowActions"))
        expect(controls.indexOf("<ShowActions")).toBeLessThan(controls.indexOf("<ClearButtons"))
        // Go live is there before anything is chosen, so it never moves
        expect(read("PreviewFirst.svelte")).toContain("disabled={$outLocked || !after}")
    })
})
