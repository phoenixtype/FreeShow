import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const folder = fs.mkdtempSync(path.join(os.tmpdir(), "last-screen-"))
vi.mock("electron", () => ({ app: { getPath: () => folder } }))
import { LastScreen } from "./lastScreen"

const file = path.join(folder, "last-screen.json")
const words = { outs: { main: { slide: { id: "song" } } } }
// another run of the app, with the same files
const restart = () => LastScreen.reset()

beforeEach(() => {
    fs.rmSync(file, { force: true })
    restart()
})
afterEach(() => vi.useRealTimers())

describe("what was on the screen when the app stopped", () => {
    it("is there at the next start after a crash or a power cut", () => {
        LastScreen.keep(words)
        restart()
        expect(LastScreen.take()).toEqual(words)
    })

    it("is gone after a normal quit, and nothing late writes it again", () => {
        LastScreen.keep(words)
        LastScreen.forget()
        LastScreen.keep(words)
        restart()
        expect(LastScreen.take()).toBeNull()
    })

    it("is gone once the screen is cleared", () => {
        LastScreen.keep(words)
        LastScreen.keep(null)
        restart()
        expect(LastScreen.take()).toBeNull()
    })

    it("is not brought up again days later, nor from a broken file", () => {
        vi.useFakeTimers()
        LastScreen.keep(words)
        vi.setSystemTime(Date.now() + 13 * 60 * 60 * 1000)
        restart()
        expect(LastScreen.take()).toBeNull()
        fs.writeFileSync(file, '{"outs":')
        expect(LastScreen.take()).toBeNull()
    })
})
