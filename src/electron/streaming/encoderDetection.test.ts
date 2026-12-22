import { beforeEach, describe, expect, it, vi } from "vitest"

// the probe's ffmpeg process is faked: each test decides how it ends
type ProbeEnd = (err: (Error & { stderr?: string }) | null, stdout?: string, stderr?: string) => void
const ffmpeg = vi.hoisted(() => ({ run: vi.fn<(binary: string, args: string[], end: ProbeEnd) => void>() }))
vi.mock("child_process", () => ({ execFile: (binary: string, args: string[], _options: unknown, end: ProbeEnd) => ffmpeg.run(binary, args, end) }))
vi.mock("electron", () => ({ app: { getPath: () => "/nowhere" } }))
vi.mock("../data/store", () => ({ config: { get: () => undefined } }))
vi.mock("./ffmpegManager", () => ({ resolveFfmpegPath: async () => null }))

import { supportsInputThreadQueue } from "./encoderDetection"

const refusal = Object.assign(new Error("Command failed"), { stderr: "Option thread_queue_size (set the maximum number of queued packets per stream on the muxer) cannot be applied to input url color=black:s=16x16:r=1" })

beforeEach(() => {
    ffmpeg.run.mockReset()
})

describe("supportsInputThreadQueue", () => {
    it("says yes for an ffmpeg that runs the probe", async () => {
        ffmpeg.run.mockImplementation((_binary, _args, end) => end(null, "", ""))
        expect(await supportsInputThreadQueue("/old/ffmpeg")).toBe(true)
        expect(ffmpeg.run.mock.calls[0][1]).toContain("-thread_queue_size")
    })

    it("says no for an ffmpeg that refuses the option before an input", async () => {
        ffmpeg.run.mockImplementation((_binary, _args, end) => end(refusal))
        expect(await supportsInputThreadQueue("/new/ffmpeg")).toBe(false)
    })

    it("says yes when the probe fails for any other reason, so the stream starts as it did before", async () => {
        ffmpeg.run.mockImplementation((_binary, _args, end) => end(Object.assign(new Error("Command failed"), { stderr: "Unknown input format: 'lavfi'" })))
        expect(await supportsInputThreadQueue("/no-lavfi/ffmpeg")).toBe(true)

        ffmpeg.run.mockImplementation((_binary, _args, end) => end(Object.assign(new Error("spawn ENOENT"), { killed: true })))
        expect(await supportsInputThreadQueue("/timed-out/ffmpeg")).toBe(true)
    })

    it("asks each ffmpeg once, however many streams start", async () => {
        ffmpeg.run.mockImplementation((_binary, _args, end) => end(refusal))
        const answers = await Promise.all([supportsInputThreadQueue("/once/ffmpeg"), supportsInputThreadQueue("/once/ffmpeg")])
        expect(await supportsInputThreadQueue("/once/ffmpeg")).toBe(false)
        expect(answers).toEqual([false, false])
        expect(ffmpeg.run).toHaveBeenCalledTimes(1)

        await supportsInputThreadQueue("/another/ffmpeg")
        expect(ffmpeg.run).toHaveBeenCalledTimes(2)
    })
})
