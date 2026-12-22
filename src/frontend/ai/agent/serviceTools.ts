// Tools for getting a service ready: the theme on the screen, and the check a
// volunteer would run before people arrive.

import { activeServiceTheme, applyServiceTheme, removeServiceTheme } from "../../scriptural/applyServiceTheme"
import { churchSeason, localDay, thisCountry } from "../../scriptural/churchYear"
import { startCountdownTo, stopCountdown } from "../../scriptural/countdownTo"
import { clearScreenMessage, showScreenMessage } from "../../scriptural/screenMessage"
import { isReady, type Finding } from "../../scriptural/serviceCheck"
import { runServiceCheck } from "../../scriptural/serviceFacts"
import { SERVICE_THEMES, themeForSeason, themeNamed } from "../../scriptural/serviceThemes"
import { translateText } from "../../utils/language"
import type { AgentTool } from "./agentTools"
import { requireUnlocked, text, ToolError } from "./toolBasics"

const sentences = (found: Finding[], level: Finding["level"]) => found.filter((a) => a.level === level).map((a) => translateText(`ready.${a.key}`, null, a.fill))

export const serviceTools: AgentTool[] = [
    {
        name: "set_theme",
        description: "Put a theme on the screen: the background, the song words and the scripture words set together for a season or a kind of meeting (Christmas, Easter, New Year, Worship, Sermon, Summer and more). Leave theme out to list them, with the one on now and the one that fits this week. No song is changed, and off puts the screen back as it was.",
        inputSchema: { type: "object", properties: { theme: text("Theme name, such as Christmas"), background: text("One of that theme's backgrounds by name; left out, its first"), moving: { type: "boolean", description: "false for a still picture instead of a moving background" }, off: { type: "boolean", description: "true takes the theme off" } } },
        screen: true,
        run: async ({ theme, background, moving, off }) => {
            if (off) {
                requireUnlocked()
                if (!removeServiceTheme()) throw new ToolError("No theme is on.")
                return { theme: null }
            }
            if (!theme) {
                const worn = activeServiceTheme()
                const fits = themeForSeason(churchSeason(localDay(), thisCountry()))
                return { on_now: worn ? worn.theme.name : null, fits_this_week: fits?.name || null, themes: SERVICE_THEMES.map((a) => ({ name: a.name, backgrounds: a.options.map((option) => option.name) })) }
            }
            requireUnlocked()
            const found = themeNamed(String(theme))
            if (!found) throw new ToolError(`There is no theme called "${theme}". The themes are: ${SERVICE_THEMES.map((a) => a.name).join(", ")}.`)
            const wanted = String(background || "").toLowerCase()
            const option = wanted ? found.options.findIndex((a) => a.name.toLowerCase() === wanted || a.name.toLowerCase().includes(wanted)) : 0
            if (option < 0) throw new ToolError(`${found.name} has these backgrounds: ${found.options.map((a) => a.name).join(", ")}.`)
            const outcome = await applyServiceTheme(found.id, option, moving !== false)
            if (!outcome.ok) throw new ToolError(outcome.reason)
            return { theme: found.name, background: found.options[option].name, ...(outcome.backgroundSaved ? {} : { note: "The words and colours are on. The background could not be saved yet: this computer may be offline." }) }
        }
    },
    {
        name: "show_message",
        description: "Put a short message on the screen over whatever is showing, such as a call for a parent to the nursery or a car to be moved. It comes down by itself after seconds (30 if left out; 0 keeps it up until taken down). off takes it down.",
        inputSchema: { type: "object", properties: { text: text("The message, in the words to show"), seconds: { type: "number", description: "How long it stays up; 0 means until taken down" }, off: { type: "boolean", description: "true takes the message down" } } },
        screen: true,
        run: async ({ text: words, seconds, off }) => {
            requireUnlocked()
            if (off) {
                clearScreenMessage()
                return { message: null }
            }
            const shown = showScreenMessage(String(words || ""), typeof seconds === "number" && seconds >= 0 ? seconds : undefined)
            if (!shown.ok) throw new ToolError(shown.reason)
            return { message: String(words).trim() }
        }
    },
    {
        name: "countdown_to",
        description: "Put a countdown on the screen to a time on the clock, such as the start of the service at 10:30. It comes down by itself at zero. off takes it down. For a length of time for the speaker, use speaker_timer.",
        inputSchema: { type: "object", properties: { hour: { type: "number", description: "0 to 23, or 1 to 12 with am or pm" }, minute: { type: "number" }, meridiem: { type: "string", enum: ["am", "pm"] }, off: { type: "boolean", description: "true takes the countdown down" } } },
        screen: true,
        run: async ({ hour, minute, meridiem, off }) => {
            requireUnlocked()
            if (off) {
                stopCountdown()
                return { countdown: null }
            }
            if (!Number.isInteger(hour) || hour < 0 || hour > 23 || !Number.isInteger(minute ?? 0) || (minute ?? 0) < 0 || (minute ?? 0) > 59) throw new ToolError("Give the time as an hour and a minute, such as 10 and 30.")
            const started = startCountdownTo(hour, minute ?? 0, meridiem === "am" || meridiem === "pm" ? meridiem : undefined)
            if (!started.ok) throw new ToolError(started.reason)
            return { countdown_to: started.at }
        }
    },
    {
        name: "check_service",
        description: "Check that everything is ready before the service: the room's screen is connected, the plan's songs and files are all here, a Bible is saved for use without the internet, the computer is plugged in. Says what to fix first.",
        inputSchema: { type: "object", properties: {} },
        readOnly: true,
        run: async () => {
            const found = await runServiceCheck()
            return { ready: isReady(found), fix: sentences(found, "fix"), good_to_know: sentences(found, "note"), fine: sentences(found, "ok") }
        }
    }
]
