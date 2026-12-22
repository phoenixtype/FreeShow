import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { ToMain } from "../../types/IPC/ToMain"

// the stores themselves are not opened: only the check that runs before them is under test, on real files
vi.mock("electron-store", () => ({
    default: class {
        path = "/no-app-data-here/config.json"
    }
}))
vi.mock("./contentProviders", () => ({}))
vi.mock("../IPC/main", () => ({ sendMain: vi.fn(), sendToMain: vi.fn() }))
vi.mock("../utils/files", () => ({
    dataFolderNames: {},
    deleteFile: (filePath: string) => {
        unlinkSync(filePath)
        return true
    },
    doesPathExist: (filePath: string) => existsSync(filePath),
    readFile: (filePath: string) => readFileSync(filePath, "utf8"),
    readFolder: (folderPath: string) => readdirSync(folderPath)
}))

import { sendToMain } from "../IPC/main"
import { checkStores, reportDamagedStores } from "./store"

let folder = ""
const damagedCopies = (fileName: string) => readdirSync(folder).filter((name) => name.startsWith(`${fileName}.corrupt-`))

beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "stores-"))
    vi.mocked(sendToMain).mockClear()
    // empties what an earlier test set aside
    reportDamagedStores()
    vi.mocked(sendToMain).mockClear()
})
afterEach(() => {
    vi.useRealTimers()
    rmSync(folder, { recursive: true, force: true })
})

describe("a settings file that cannot be read", () => {
    it("is kept as a copy beside it, not deleted", () => {
        writeFileSync(join(folder, "settings.json"), '{ "theme": "defau')
        writeFileSync(join(folder, "projects.json"), '{"projects":{}}')

        checkStores(folder)

        expect(existsSync(join(folder, "settings.json"))).toBe(false)
        expect(damagedCopies("settings.json")).toHaveLength(1)
        expect(readFileSync(join(folder, damagedCopies("settings.json")[0]), "utf8")).toBe('{ "theme": "defau')
        // a file that reads fine is left alone
        expect(readFileSync(join(folder, "projects.json"), "utf8")).toBe('{"projects":{}}')
        expect(damagedCopies("projects.json")).toHaveLength(0)
    })

    it("never replaces an earlier copy, even one made in the same instant", () => {
        vi.useFakeTimers()
        vi.setSystemTime(new Date("2026-12-20T09:30:00Z"))

        writeFileSync(join(folder, "settings.json"), "first damage")
        checkStores(folder)
        writeFileSync(join(folder, "settings.json"), "second damage")
        checkStores(folder)

        const kept = damagedCopies("settings.json").map((name) => readFileSync(join(folder, name), "utf8"))
        expect(kept.sort()).toEqual(["first damage", "second damage"])
    })

    it("is reported to the operator once, when their window has loaded, with where the copy is", () => {
        writeFileSync(join(folder, "settings.json"), "{")
        checkStores(folder)
        expect(sendToMain).not.toHaveBeenCalled()

        reportDamagedStores()
        expect(sendToMain).toHaveBeenCalledTimes(1)
        expect(sendToMain).toHaveBeenCalledWith(ToMain.SETTINGS_RESET, { copies: [join(folder, damagedCopies("settings.json")[0])] })

        reportDamagedStores()
        expect(sendToMain).toHaveBeenCalledTimes(1)
    })

    it("says nothing when every file reads fine", () => {
        writeFileSync(join(folder, "settings.json"), "{}")
        checkStores(folder)
        reportDamagedStores()
        expect(sendToMain).not.toHaveBeenCalled()
    })
})
