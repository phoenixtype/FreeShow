import { describe, expect, it } from "vitest"
import { justifyAlign, tidyLines, tidyText } from "./projectionText"

const line = (...values: string[]) => ({ align: "text-align: center;", text: values.map((value) => ({ value, style: "" })) })

describe("tidy text", () => {
    it("takes out footnote marks and doubled spaces", () => {
        expect(tidyText("For God so loved[a] the  world,¶ that he gave*")).toBe("For God so loved the world, that he gave")
    })
    it("puts punctuation against its word, with a space after it", () => {
        expect(tidyText("grace , mercy ;and peace ( to you )")).toBe("grace, mercy; and peace (to you)")
        expect(tidyText("so,,then")).toBe("so, then")
    })
    it("leaves references, times and markup alone", () => {
        expect(tidyText("John 3:16 at 10:30")).toBe("John 3:16 at 10:30")
        expect(tidyText('<span class="undertitle">Title </span>Words')).toBe('<span class="undertitle">Title </span>Words')
    })
    it("drops a comma left hanging at the end of a sung line", () => {
        expect(tidyText("Amazing grace,<br>how sweet the sound;")).toBe("Amazing grace<br>how sweet the sound;")
        expect(tidyLines([line("Amazing grace, ")])[0].text[0].value).toBe("Amazing grace")
    })
    it("keeps the space between a verse number and its verse", () => {
        const [tidied] = tidyLines([line("16 ", "  For God so loved the world, ")])
        expect(tidied.text.map((t) => t.value)).toEqual(["16 ", "For God so loved the world"])
    })
})

describe("justify", () => {
    it("justifies and keeps the last line where it was", () => {
        expect(justifyAlign("text-align: center;")).toBe("text-align: justify;text-align-last: center;")
        expect(justifyAlign("")).toBe("text-align: justify;text-align-last: start;")
    })
})
