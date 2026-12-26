// What is on the screen, kept on the disk while it is up, so that after a crash or a power
// cut the next start can offer it again (frontend/scriptural/lastScreen.ts). A normal quit removes it.

import { app } from "electron"
import fs from "fs"
import path from "path"
import type { LastScreenState } from "../../../types/Output"
import { writeWholeFile } from "../../utils/writeWholeFile"

// the same day's service, not last week's
const MAX_AGE_MS = 12 * 60 * 60 * 1000

export class LastScreen {
    private static quitting = false

    private static file() {
        return path.join(app.getPath("userData"), "last-screen.json")
    }

    static keep(state: LastScreenState | null) {
        if (this.quitting) return
        try {
            if (state) writeWholeFile(this.file(), JSON.stringify({ at: Date.now(), state }))
            else fs.rmSync(this.file(), { force: true })
        } catch (err) {
            // the service goes on without it
            console.error("Could not keep what is on the screen:", err)
        }
    }

    static take(): LastScreenState | null {
        try {
            const { at, state } = JSON.parse(fs.readFileSync(this.file(), "utf8"))
            return Date.now() - at < MAX_AGE_MS ? state : null
        } catch {
            return null
        }
    }

    static forget() {
        this.keep(null)
        this.quitting = true
    }

    static reset() {
        this.quitting = false
    }
}
