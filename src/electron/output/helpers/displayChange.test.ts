import { describe, expect, it } from "vitest"
import { afterDisplayChange, displayShowing, type ConnectedDisplay } from "./displayChange"

const laptop: ConnectedDisplay = { id: 1, bounds: { x: 0, y: 0, width: 1440, height: 900 } }
const projector: ConnectedDisplay = { id: 2, bounds: { x: 1440, y: 0, width: 1920, height: 1080 } }
const operatorWindow = { x: 100, y: 50, width: 1200, height: 800 }

const onProjector = { bounds: projector.bounds, visible: true, hiddenForUnplug: false }

describe("displayShowing", () => {
    it("finds the screen that shows most of an area", () => {
        expect(displayShowing(projector.bounds, [laptop, projector])).toBe(projector)
        expect(displayShowing({ x: 1300, y: 0, width: 1000, height: 500 }, [laptop, projector])).toBe(projector)
    })

    it("finds none for an area no screen shows", () => {
        expect(displayShowing(projector.bounds, [laptop])).toBeNull()
    })
})

describe("afterDisplayChange", () => {
    it("hides an output when the screen it was on is unplugged", () => {
        expect(afterDisplayChange(onProjector, [laptop], projector, operatorWindow)).toBe("hide")
    })

    it("hides it even when its place now falls on the operator's screen", () => {
        // the projector was the first screen; with it gone the laptop takes its place at 0,0
        const projectorFirst: ConnectedDisplay = { id: 2, bounds: { x: 0, y: 0, width: 1920, height: 1080 } }
        const laptopAlone: ConnectedDisplay = { id: 1, bounds: { x: 0, y: 0, width: 1920, height: 1080 } }
        const output = { bounds: projectorFirst.bounds, visible: true, hiddenForUnplug: false }
        expect(afterDisplayChange(output, [laptopAlone], projectorFirst, { x: 300, y: 200, width: 800, height: 600 })).toBe("hide")
    })

    it("shows it again when its screen is plugged back in", () => {
        const hidden = { bounds: projector.bounds, visible: false, hiddenForUnplug: true }
        expect(afterDisplayChange(hidden, [laptop, projector], null, operatorWindow)).toBe("show")
    })

    it("keeps it hidden while the only screen left is the operator's", () => {
        const hidden = { bounds: projector.bounds, visible: false, hiddenForUnplug: true }
        expect(afterDisplayChange(hidden, [laptop], null, operatorWindow)).toBe("leave")

        const hiddenAtFirstScreen = { bounds: { x: 0, y: 0, width: 1920, height: 1080 }, visible: false, hiddenForUnplug: true }
        expect(afterDisplayChange(hiddenAtFirstScreen, [laptop], null, operatorWindow)).toBe("leave")
    })

    it("leaves an output the operator switched off, when a screen goes and when it comes back", () => {
        const switchedOff = { bounds: projector.bounds, visible: false, hiddenForUnplug: false }
        expect(afterDisplayChange(switchedOff, [laptop], projector, operatorWindow)).toBe("leave")
        expect(afterDisplayChange(switchedOff, [laptop, projector], null, operatorWindow)).toBe("leave")
    })

    it("leaves an output the operator put in a window on their own screen", () => {
        const sameScreenWindow = { bounds: { x: 700, y: 400, width: 640, height: 360 }, visible: true, hiddenForUnplug: false }
        // a setup with one screen: its size or scaling changes
        expect(afterDisplayChange(sameScreenWindow, [laptop], null, operatorWindow)).toBe("leave")
        // another screen is unplugged
        expect(afterDisplayChange(sameScreenWindow, [laptop], projector, operatorWindow)).toBe("leave")
    })

    it("leaves an output on a screen that stayed connected", () => {
        const stageScreen: ConnectedDisplay = { id: 3, bounds: { x: 3360, y: 0, width: 1920, height: 1080 } }
        expect(afterDisplayChange(onProjector, [laptop, projector], stageScreen, operatorWindow)).toBe("leave")
        expect(afterDisplayChange(onProjector, [laptop, projector], null, operatorWindow)).toBe("leave")
    })
})
