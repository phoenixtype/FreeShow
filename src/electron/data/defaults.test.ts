import { describe, expect, it } from "vitest"
import { defaultSettings, defaultSyncedSettings } from "./defaults"

describe("a new install", () => {
    it("projects justified, tidy text on its first output", () => {
        const style = defaultSyncedSettings.styles[defaultSettings.outputs.default.style]
        expect(style).toMatchObject({ justifyAndTidy: true })
    })
})
