import { readFileSync } from "node:fs"
import { getDefaultBooks } from "json-bible/lib/defaults"
import { _bookSearch } from "json-bible/lib/search"
import { describe, expect, it } from "vitest"
import { readTypedReference } from "./typedReference"

const names: string[] = Object.values(getDefaultBooks().names as any).slice(0, 66) as string[]
const booksOf = (list: string[]) => list.map((name, i) => ({ number: i + 1, name }))
const numbers = (length: number) => Array.from({ length }, (_, i) => ({ number: i + 1, text: "" }))
const bible = (list: string[]) => ({ name: "Test", books: booksOf(list).map((book) => ({ ...book, chapters: numbers(25).map(({ number }) => ({ number, verses: numbers(40) })) })) }) as any

const find = (typed: string, list = names) => {
    const found = _bookSearch(bible(list), readTypedReference(typed, booksOf(list)))
    return found.book ? `${list[found.book - 1]} ${found.chapter}:${found.verses.join(",")}` : "none"
}

describe("a reference as people type it", () => {
    it("reads short book names", () => {
        expect(find("phil 4 13")).toBe("Philippians 4:13")
        expect(find("phil 4:13")).toBe("Philippians 4:13")
        expect(find("philem 1 6")).toBe("Philemon 1:6")
        expect(find("jn 3:16")).toBe("John 3:16")
        expect(find("1 jn 4 8")).toBe("1 John 4:8")
        expect(find("1jn 4:8")).toBe("1 John 4:8")
        expect(find("mt 5 3-5")).toBe("Matthew 5:3,4,5")
        expect(find("Mk. 1 2")).toBe("Mark 1:2")
        expect(find("jas 1 5")).toBe("James 1:5")
        expect(find("jud 1 5")).toBe("Jude 1:5")
        expect(find("jude1 3")).toBe("Jude 1:3")
        expect(find("ps 23 1")).toBe("Psalms 23:1")
        expect(find("revelations 3 20")).toBe("Revelation 3:20")
    })

    it("reads chapter and verse in words", () => {
        expect(find("john 3 v 16")).toBe("John 3:16")
        expect(find("john 3 v16")).toBe("John 3:16")
        expect(find("john 3v16")).toBe("John 3:16")
        expect(find("john 3 vs. 16-18")).toBe("John 3:16,17,18")
        expect(find("john 3:v 16")).toBe("John 3:16")
        expect(find("john chapter 3 verse 16")).toBe("John 3:16")
        expect(find("john ch. 3 verses 16 to 18")).toBe("John 3:16,17,18")
        expect(find("john 3 : 16 – 18")).toBe("John 3:16,17,18")
    })

    it("reads first, second and third in words", () => {
        expect(find("first john 4 8")).toBe("1 John 4:8")
        expect(find("2nd tim 3 16")).toBe("2 Timothy 3:16")
    })

    it("uses the names of the Bible that is open", () => {
        const spanish = names.map((name) => ({ Matthew: "Mateo", Philippians: "Filipenses", Philemon: "Filemón" })[name] || name)
        expect(find("mt 5 3", spanish)).toBe("Mateo 5:3")
        expect(find("phil 4 13", spanish)).toBe("Filipenses 4:13")
    })

    it("leaves alone what is still being typed, and what is right already", () => {
        for (const typed of ["", "p", "phil", "john ", "john 3", "john 3:", "John 3:16", "John 3:16-", "John 3:16+18", "1", "1 john", "Genesis 1:1-2:3", "Genesis 1:1;2:4", "isaiah"]) expect(readTypedReference(typed, booksOf(names))).toBe(typed)
    })

    it("finds nothing in what is no reference", () => {
        expect(find("hello 3 16")).toBe("none")
        expect(find("xyz")).toBe("none")
    })
})

describe("the scripture search box", () => {
    const tab = readFileSync("src/frontend/components/drawer/bible/Scripture.svelte", "utf8")
    const panel = readFileSync("src/frontend/components/drawer/info/ScriptureInfo.svelte", "utf8")
    const enter = tab.slice(tab.indexOf("async function searchEntered"), tab.indexOf("function showPicked"))

    it("says when it finds no passage, and lets go of the one picked before", () => {
        expect(tab).toContain('id="scripture.no_passage"')
        expect(tab).toMatch(/function dropPicked\(\)[\s\S]*?verses: \[\]/)
    })

    it("puts the passage up on Enter, once the search is done, and adds it to the plan only on Shift+Enter or the button", () => {
        expect(enter).toContain("await searching")
        expect(enter).toMatch(/if \(noPassage\) \{[^}]*return/)
        expect(enter).toMatch(/e\.shiftKey[\s\S]*createScriptureShow\(\)/)
        expect(enter).toContain("showPicked()")
        expect(tab).toMatch(/closest\("\.search"\)\) \{\s*searchEntered\(e\)/)
        expect(tab).toMatch(/function showPicked\(\) \{\s*if \(\$previewFirst\) previewSoon\(0\)\s*else present\(\)/)
        expect(panel).toMatch(/on:click=\{createScriptureShow\}>\s*<T id="scripture\.add_to_plan"/)
    })
})
