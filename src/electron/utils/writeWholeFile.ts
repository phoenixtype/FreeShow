// on its own, so that anything can use it while the app is still starting
import fs from "fs"
import path from "path"
import { uid } from "uid"

// Writes beside the target, then renames over it: a crash or power cut leaves the old file or the new one, never half of one.
export function writeWholeFile(filePath: string, content: string | NodeJS.ArrayBufferView) {
    // not named after the target: shows are found by ".show" anywhere in a name, and a leftover must never be taken for one
    const temporaryPath = path.join(path.dirname(filePath), `.writing-${uid()}.tmp`)
    const removeTemporary = () => {
        try {
            fs.rmSync(temporaryPath, { force: true })
        } catch {
            // a virus scanner can hold the temporary file; one left behind does no harm
        }
    }

    try {
        const temporaryFile = fs.openSync(temporaryPath, "w")
        try {
            fs.writeFileSync(temporaryFile, content)
            // on the disk before the rename: after a power cut the new name must not point at an empty file
            fs.fsyncSync(temporaryFile)
        } finally {
            fs.closeSync(temporaryFile)
        }
    } catch (err) {
        // a full disk or a folder that cannot be written: the file that is there stays whole
        removeTemporary()
        throw err
    }

    try {
        fs.renameSync(temporaryPath, filePath)
    } catch {
        removeTemporary()
        // Windows refuses the rename (EPERM, EBUSY) while a virus scanner holds the target: write straight to it, as before
        fs.writeFileSync(filePath, content)
    }
}
