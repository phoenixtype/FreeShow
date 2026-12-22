import fs from "fs"
import os from "os"
import path from "path"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { ToMain } from "../../types/IPC/ToMain"

// writeFile works on real files in a throwaway folder; only what files.ts pulls in from the app is replaced
vi.mock("electron", () => ({ app: {}, dialog: {}, shell: {} }))
vi.mock("../data/store", () => ({ _store: {}, appDataPath: "", config: {}, getStore: vi.fn(), setStore: vi.fn(), setStoreValue: vi.fn() }))
vi.mock("../data/thumbnails", () => ({ createThumbnail: vi.fn(), doesMediaExist: vi.fn(), filePathHashCode: vi.fn() }))
vi.mock("../IPC/main", () => ({ sendMain: vi.fn(), sendToMain: vi.fn() }))
vi.mock("./../index", () => ({ mainWindow: null, setAutoProfile: vi.fn() }))
vi.mock("./shows", () => ({ getAllShows: vi.fn(), trimShow: vi.fn() }))

import { sendToMain } from "../IPC/main"
import { writeFile } from "./files"

let folder = ""
const showPath = () => path.join(folder, "Amazing Grace.show")
const refusedRename = () => Object.assign(new Error("EPERM: operation not permitted, rename"), { code: "EPERM" })

beforeEach(() => {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), "write-file-"))
    vi.mocked(sendToMain).mockClear()
})
afterEach(() => {
    vi.restoreAllMocks()
    fs.rmSync(folder, { recursive: true, force: true })
})

describe("writeFile", () => {
    it("writes a new file and leaves nothing else in the folder", () => {
        expect(writeFile(showPath(), '["id",{"name":"Amazing Grace"}]')).toBe(true)

        expect(fs.readFileSync(showPath(), "utf8")).toBe('["id",{"name":"Amazing Grace"}]')
        expect(fs.readdirSync(folder)).toEqual(["Amazing Grace.show"])
    })

    it("replaces an existing file and leaves no temporary file behind", () => {
        fs.writeFileSync(showPath(), "old words")

        expect(writeFile(showPath(), "new words")).toBe(true)

        expect(fs.readFileSync(showPath(), "utf8")).toBe("new words")
        expect(fs.readdirSync(folder)).toEqual(["Amazing Grace.show"])
    })

    it("has the whole new file on disk before the old one is replaced", () => {
        fs.writeFileSync(showPath(), "old words")
        const realRename = fs.renameSync
        let atRename: { target: string; replacement: string } | null = null
        vi.spyOn(fs, "renameSync").mockImplementation((from, to) => {
            atRename = { target: fs.readFileSync(to, "utf8"), replacement: fs.readFileSync(from, "utf8") }
            realRename(from, to)
        })

        writeFile(showPath(), "new words")

        // a crash or power cut before this point leaves the old show whole
        expect(atRename).toEqual({ target: "old words", replacement: "new words" })
    })

    it("names its temporary file so it is never taken for a show", () => {
        let temporaryName = ""
        const realRename = fs.renameSync
        vi.spyOn(fs, "renameSync").mockImplementation((from, to) => {
            temporaryName = path.basename(String(from))
            realRename(from, to)
        })

        writeFile(showPath(), "new words")

        expect(temporaryName).not.toBe("")
        expect(temporaryName).not.toContain(".show")
    })

    it("still writes the file when the rename is refused, and removes the temporary file", () => {
        fs.writeFileSync(showPath(), "old words")
        vi.spyOn(fs, "renameSync").mockImplementation(() => {
            throw refusedRename()
        })

        expect(writeFile(showPath(), "new words", "show-id")).toBe(true)

        expect(fs.readFileSync(showPath(), "utf8")).toBe("new words")
        expect(fs.readdirSync(folder)).toEqual(["Amazing Grace.show"])
        expect(sendToMain).not.toHaveBeenCalled()
    })

    it("does not touch a file whose content is already the same", () => {
        fs.writeFileSync(showPath(), "same words")
        const rename = vi.spyOn(fs, "renameSync")

        expect(writeFile(showPath(), "same words")).toBe(false)
        expect(rename).not.toHaveBeenCalled()
    })

    it("writes bytes as they are", () => {
        const recording = Buffer.from([0, 255, 16, 32, 0, 7])
        const recordingPath = path.join(folder, "service.mp4")

        expect(writeFile(recordingPath, recording)).toBe(true)
        expect(fs.readFileSync(recordingPath).equals(recording)).toBe(true)
    })

    it("reports a show that could not be written at all", () => {
        const nowhere = path.join(folder, "no-such-folder", "Amazing Grace.show")
        vi.spyOn(console, "error").mockImplementation(() => {})

        expect(writeFile(nowhere, "new words", "show-id")).toBe(false)
        expect(sendToMain).toHaveBeenCalledWith(ToMain.SHOW2, expect.objectContaining({ error: "no_write", id: "show-id" }))
    })
})
