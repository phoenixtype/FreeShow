// The screens keep what they show while a stopped operator window is loaded again.
// The new window knows only what was saved, not what is on screen: left to itself it
// makes every screen anew and tells it there is nothing to show. So the app remembers
// what screens were last told, lets nothing reach them while the window loads, and
// hands that back to it (frontend/scriptural/keptScreens.ts).

import type { Message } from "../../../types/Socket"

// long enough for a slow computer to load the window; after this the screens listen again
const HOLD_MS = 30 * 1000

export class KeptScreens {
    private static told: { [channel: string]: any } = {}
    private static timer: NodeJS.Timeout | null = null

    static remember(msg: Message) {
        // a message with an id is for one screen
        if (msg.data?.id) return
        this.told[msg.channel] = msg.data
    }

    static hold() {
        if (this.timer) clearTimeout(this.timer)
        this.timer = setTimeout(() => this.release(), HOLD_MS)
    }

    static release() {
        if (this.timer) clearTimeout(this.timer)
        this.timer = null
    }

    static isHeld() {
        return this.timer !== null
    }

    /** what to hand a window that was loaded again; null when it was not */
    static kept(): { [channel: string]: any } | null {
        return this.isHeld() ? { ...this.told } : null
    }

    static forget() {
        this.release()
        this.told = {}
    }
}
