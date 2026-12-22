import { describe, expect, it, vi } from "vitest"
import { missingMediaNotice, recoverUnloadedMedia } from "./missingMedia"

const sermonLoop = "/Volumes/Media/loops/sermon.mp4"

describe("recoverUnloadedMedia", () => {
    it("looks for the file first and gives the place it was found, without telling the operator", async () => {
        const locate = vi.fn(async () => ({ path: "/Users/church/Movies/sermon.mp4", hasChanged: true }))
        const tellOperator = vi.fn()

        expect(await recoverUnloadedMedia(sermonLoop, locate, tellOperator)).toBe("/Users/church/Movies/sermon.mp4")
        expect(locate).toHaveBeenCalledWith(sermonLoop)
        expect(tellOperator).not.toHaveBeenCalled()
    })

    it("tells the operator when the file is found nowhere", async () => {
        const tellOperator = vi.fn()

        expect(await recoverUnloadedMedia(sermonLoop, async () => null, tellOperator)).toBeNull()
        expect(tellOperator).toHaveBeenCalledWith(sermonLoop)
    })

    it("does not call a file missing when it is where it should be", async () => {
        const tellOperator = vi.fn()

        expect(await recoverUnloadedMedia(sermonLoop, async (path) => ({ path, hasChanged: false }), tellOperator)).toBeNull()
        expect(tellOperator).not.toHaveBeenCalled()
    })

    it("tells the operator about online media straight away: there is no folder to look in", async () => {
        const locate = vi.fn(async (path: string) => ({ path, hasChanged: false }))
        const tellOperator = vi.fn()

        expect(await recoverUnloadedMedia("https://media.example.org/loops/sermon.mp4", locate, tellOperator)).toBeNull()
        expect(locate).not.toHaveBeenCalled()
        expect(tellOperator).toHaveBeenCalledWith("https://media.example.org/loops/sermon.mp4")
    })
})

describe("missingMediaNotice", () => {
    it("gives the sentence for a missing file once for each path", () => {
        const toldPaths = new Set<string>()

        expect(missingMediaNotice(sermonLoop, toldPaths)).toBe("recovery.media_missing")
        expect(missingMediaNotice(sermonLoop, toldPaths)).toBeNull()
        expect(missingMediaNotice("/Volumes/Media/loops/welcome.mp4", toldPaths)).toBe("recovery.media_missing")
    })

    it("names the internet for online media", () => {
        expect(missingMediaNotice("https://media.example.org/loops/sermon.mp4", new Set())).toBe("recovery.media_offline")
    })

    it("says nothing without a path", () => {
        expect(missingMediaNotice("", new Set())).toBeNull()
    })
})
