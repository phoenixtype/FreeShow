import { EventEmitter } from "events"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// no ffmpeg runs here: every spawn is recorded and answered with a process that does nothing
const spawned = vi.hoisted(() => ({ commands: [] as string[][] }))
vi.mock("child_process", () => ({
    spawn: (_binary: string, args: string[]) => {
        spawned.commands.push(args)
        const pipe = () => Object.assign(new EventEmitter(), { write: () => true, end: () => {}, destroyed: false, writableLength: 0 })
        const stdin = pipe()
        return Object.assign(new EventEmitter(), { stdin, stdout: pipe(), stderr: pipe(), stdio: [stdin], exitCode: null, signalCode: null, kill: () => true })
    }
}))

import { RtmpStreamer, type StreamConfig } from "./RtmpStreamer"

const size = { width: 320, height: 180 }
const stream: StreamConfig = { ...size, fps: 15, bitrate: 500, enableAudio: false, encoder: "x264" }
const destination = { id: "a", url: "rtmp://example.invalid/live", key: "", enabled: true }

/** the encoder command of a stream started with this config, once its first frame arrives */
async function encoderCommand(config: StreamConfig): Promise<string[]> {
    await RtmpStreamer.start("test-output", config, [destination], { ffmpegPath: "/fake/ffmpeg", encoderId: "x264" })
    RtmpStreamer.updateFrame("test-output", Buffer.alloc(size.width * size.height * 4), size)
    return spawned.commands.find((args) => args.includes("pipe:0") && args.includes("pipe:1"))!
}

beforeEach(() => {
    vi.useFakeTimers()
    spawned.commands = []
})
afterEach(() => {
    RtmpStreamer.stopAll()
    vi.useRealTimers()
})

describe("the encoder's input thread queue", () => {
    it("is set when nothing says this ffmpeg refuses it", async () => {
        expect(await encoderCommand(stream)).toContain("-thread_queue_size")
        RtmpStreamer.stopAll()
        spawned.commands = []
        expect(await encoderCommand({ ...stream, inputThreadQueue: true })).toContain("-thread_queue_size")
    })

    it("is left out when this ffmpeg was found to refuse it", async () => {
        const command = await encoderCommand({ ...stream, inputThreadQueue: false })
        expect(command).toContain("pipe:0")
        expect(command).not.toContain("-thread_queue_size")
    })
})
