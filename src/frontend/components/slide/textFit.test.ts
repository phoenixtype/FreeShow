import { describe, expect, it } from "vitest"
import type { Item } from "../../../types/Show"
import { READABLE_SIZE, sizeRatio, textFitOf, wordsDoNotFit } from "./textFit"

const BOX = "top:88px;left:50px;height:904px;width:1820px;"
const box = (lines: string[], size = 100, extra: Partial<Item> = {}, style = BOX) => ({ style, lines: lines.map((value) => ({ align: "", text: [{ value, style: `font-size: ${size}px;` }] })), ...extra }) as Item
const LINE = "Amazing grace how sweet the sound that saved a wretch like me"
const many = (count: number) => Array(count).fill(LINE)

describe("text with no size setting of its own", () => {
    it("is left exactly as it is when it surely fits", () => {
        expect(textFitOf(box(["Amazing grace", "How sweet the sound"]))).toBe("none")
    })

    it("shrinks when it may not fit: too many lines, lines that wrap, a word wider than the box", () => {
        expect(textFitOf(box(Array(12).fill("Amazing grace")))).toBe("shrinkToFit")
        expect(textFitOf(box(many(6)))).toBe("shrinkToFit")
        expect(textFitOf(box(["Mahershalalhashbaz"], 300))).toBe("shrinkToFit")
        expect(textFitOf(box(["one<br>two\nthree".repeat(5)]))).toBe("shrinkToFit")
    })

    it("counts wide letters and the chords above a line", () => {
        expect(textFitOf(box(["耶".repeat(19), "耶".repeat(19), "耶".repeat(19)]))).toBe("shrinkToFit")
        const lines = Array(5).fill("Amazing grace")
        expect(textFitOf(box(lines))).toBe("none")
        const chords = box(lines)
        chords.lines!.forEach((line) => (line.chords = [{ id: "a", pos: 0, key: "G" }]))
        expect(textFitOf(chords)).toBe("shrinkToFit")
    })

    it("keeps what the operator chose, and leaves scrolling words alone", () => {
        expect(textFitOf(box(many(20), 100, { textFit: "none" }))).toBe("none")
        expect(textFitOf(box(["a"], 100, { textFit: "growToFit" }))).toBe("growToFit")
        expect(textFitOf(box(many(20), 100, { scrolling: { type: "bottom_top" } } as any))).toBe("none")
    })

    it("treats clocks and timers as before", () => {
        expect(textFitOf({ type: "timer", style: BOX } as Item)).toBe("growToFit")
        expect(textFitOf({ style: BOX } as Item)).toBe("none")
        expect(textFitOf(undefined)).toBe("none")
    })
})

describe("sizes beside each other", () => {
    it("keep their proportion when the words shrink", () => {
        const item = box(["Title"], 100)
        item.lines!.push({ align: "", text: [{ value: "smaller", style: "font-size: 50px;" }] })
        expect(sizeRatio(item, item.lines![0].text[0])).toBe(1)
        expect(sizeRatio(item, item.lines![1].text[0])).toBe(0.5)
        // a set size is the operator's: every word gets that one, as before
        expect(sizeRatio({ ...item, textFit: "shrinkToFit" }, item.lines![1].text[0])).toBe(1)
    })
})

describe("the mark on a slide whose words do not fit", () => {
    it("is for words that would go under a readable size, or are cut off", () => {
        expect(READABLE_SIZE).toBe(60)
        expect(wordsDoNotFit([box(["Amazing grace"])])).toBe(false)
        // shrinks a little, and still reads well
        expect(wordsDoNotFit([box(many(5))])).toBe(false)
        expect(wordsDoNotFit([box(many(20))])).toBe(true)
        expect(wordsDoNotFit([box(many(6), 100, { textFit: "none" })])).toBe(true)
    })

    it("does not blame a slide that was made with small words", () => {
        expect(wordsDoNotFit([box(many(12), 30)])).toBe(false)
    })
})
