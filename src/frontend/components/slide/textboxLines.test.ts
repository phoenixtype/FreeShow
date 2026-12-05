import { readFileSync } from "fs"
import { join } from "path"
import { parse } from "svelte/compiler"
import { describe, expect, it } from "vitest"

// Each line of words renders in a div.break. A space between the tags inside it becomes a text node, and on a
// justified line Chrome stretches that node like the gaps between words: a verse that wrapped began with a wide gap.
const source = readFileSync(join(__dirname, "TextboxLines.svelte"), "utf8")
    .replace(/<script[\s\S]*?<\/script>/, "")
    .replace(/<style[\s\S]*?<\/style>/, "")

type Node = { type: string; name?: string; data?: string; attributes?: any[]; children?: Node[]; else?: Node }

const nested = (node: Node): Node[] => [...(node.children || []), ...(node.else ? [node.else] : [])]
const isBreak = (node: Node) => node.type === "Element" && node.name === "div" && node.attributes?.some((a) => a.name === "class" && a.value?.[0]?.data === "break")

function breakLines(node: Node, found: Node[] = []): Node[] {
    if (isBreak(node)) found.push(node)
    nested(node).forEach((child) => breakLines(child, found))
    return found
}

// text the div itself renders: its own children and those of its blocks, not what is inside other elements
function spacesInside(node: Node): string[] {
    return nested(node).flatMap((child) => {
        if (child.type === "Text") return /^\s+$/.test(child.data || "") ? [JSON.stringify(child.data)] : []
        if (child.type === "Element") return []
        return spacesInside(child)
    })
}

describe("lines of text on a slide", () => {
    const lines = breakLines(parse(source).html as Node)

    it("finds both ways lines are drawn", () => {
        expect(lines).toHaveLength(2)
    })

    it("hold no spaces between their tags, which justified text would stretch", () => {
        expect(lines.map(spacesInside)).toEqual([[], []])
    })
})
