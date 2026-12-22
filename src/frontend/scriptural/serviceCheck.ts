// "Ready for the service": what a volunteer would want to know before people arrive,
// worked out from what the app already holds. Nothing here changes anything.
//
// The findings are decided from plain facts (serviceFacts.ts gathers them), so the
// rules can be tested without the app.

export interface ServiceFacts {
    /** a screen for the room is chosen */
    screenChosen: boolean
    /** the chosen screen is plugged in and is not the operator's own (a screen sent only over the network counts) */
    screenConnected: boolean
    screenLocked: boolean
    planName: string | null
    planItems: number
    /** names of songs or presentations in the plan that are no longer in the library */
    missingSongs: string[]
    /** file names of pictures, videos, sounds and documents in the plan that are not on this computer */
    missingMedia: string[]
    biblesSaved: number
    /** a theme is on, and its background has not been saved on this computer yet */
    themeBackgroundPending: boolean
    onBattery: boolean
    online: boolean
}

export interface Finding {
    id: "screen" | "lock" | "plan" | "songs" | "media" | "bible" | "theme" | "power" | "internet"
    /** fix: this will go wrong in the service. note: worth knowing. ok: checked and fine. */
    level: "fix" | "note" | "ok"
    /** a key under "ready" in the language file, and what fills its $1 */
    key: string
    fill: string[]
}

const finding = (id: Finding["id"], level: Finding["level"], key: string, ...fill: string[]): Finding => ({ id, level, key, fill })

// a long list of names helps nobody mid-setup: the first few, then how many more
function named(names: string[]): string {
    const shown = names.slice(0, 3).join(", ")
    return names.length > 3 ? `${shown} +${names.length - 3}` : shown
}

export function checkService(facts: ServiceFacts): Finding[] {
    const found: Finding[] = []

    if (!facts.screenChosen) found.push(finding("screen", "fix", "screen_not_chosen"))
    else if (!facts.screenConnected) found.push(finding("screen", "fix", "screen_not_connected"))
    else found.push(finding("screen", "ok", "screen_ok"))

    if (facts.screenLocked) found.push(finding("lock", "fix", "screen_locked"))

    if (!facts.planName) found.push(finding("plan", "note", "plan_none"))
    else if (!facts.planItems) found.push(finding("plan", "note", "plan_empty", facts.planName))
    else found.push(finding("plan", "ok", "plan_ok", facts.planName, String(facts.planItems)))

    if (facts.missingSongs.length) found.push(finding("songs", "fix", "songs_missing", named(facts.missingSongs)))
    if (facts.missingMedia.length) found.push(finding("media", "fix", "media_missing", named(facts.missingMedia)))
    else if (facts.planItems) found.push(finding("media", "ok", "media_ok"))

    if (!facts.biblesSaved) found.push(finding("bible", "fix", "bible_none"))
    else found.push(finding("bible", "ok", "bible_ok", String(facts.biblesSaved)))

    if (facts.themeBackgroundPending) found.push(finding("theme", "note", "theme_pending"))
    if (facts.onBattery) found.push(finding("power", "fix", "on_battery"))
    if (!facts.online) found.push(finding("internet", "note", "offline"))

    const order = { fix: 0, note: 1, ok: 2 }
    return found.sort((a, b) => order[a.level] - order[b.level])
}

export const isReady = (found: Finding[]) => !found.some((a) => a.level === "fix")
