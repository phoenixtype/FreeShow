// Puts a service theme on the main screen's style, and takes it off again.
// The words and backdrop change at once, with or without the internet; the theme's
// moving background is saved on this computer the first time and joins when it is ready.

import { get } from "svelte/store"
import { Main } from "../../types/IPC/Main"
import type { Styles } from "../../types/Settings"
import { history } from "../components/helpers/history"
import { getFirstActiveOutput } from "../components/helpers/output"
import { clone } from "../components/helpers/array"
import { requestMain } from "../IPC/main"
import { outputs, styles, templates } from "../stores"
import { backdropOf, loopUrl, scriptureTemplateId, songTemplateId, stillUrl, templatesFor, themeById, type ServiceTheme } from "./serviceThemes"

// the largest loop on a slow church connection
const SAVE_WAIT_MS = 5 * 60 * 1000 + 5000
const THEMED_KEYS = ["background", "backgroundImage", "template", "templateScripture", "templateScripture_2", "templateScripture_3", "templateScripture_4"] as const

export type ThemeOutcome = { ok: true; theme: ServiceTheme; option: number; backgroundSaved: boolean } | { ok: false; reason: string }

/** the style the main screen uses, made if the screen has none */
function mainStyleId(): string {
    const output = getFirstActiveOutput()
    const current = output?.style || ""
    if (current && get(styles)[current]) return current

    const id = get(styles).default || !Object.keys(get(styles)).length ? "default" : Object.keys(get(styles))[0]
    styles.update((all) => {
        if (!all[id]) all[id] = { name: "Default" }
        return all
    })
    if (output?.id) {
        outputs.update((all) => {
            if (all[output.id]) all[output.id].style = id
            return all
        })
    }
    return id
}

export function activeServiceTheme(): { theme: ServiceTheme; option: number; moving: boolean } | null {
    const worn = get(styles)[getFirstActiveOutput()?.style || ""]?.theme
    const theme = themeById(worn?.id || "")
    return theme && worn ? { theme, option: worn.option, moving: worn.moving } : null
}

function replaceStyle(styleId: string, style: Styles) {
    history({ id: "UPDATE", newData: { data: style }, oldData: { id: styleId }, location: { page: "settings", id: "settings_style" } })
}

export async function applyServiceTheme(themeId: string, option = 0, moving = true): Promise<ThemeOutcome> {
    const theme = themeById(themeId)
    const chosen = theme?.options[option]
    if (!theme || !chosen) return { ok: false, reason: "There is no theme by that name." }

    // a template the church has since edited is theirs: only the missing ones are made
    const made = templatesFor(theme, chosen)
    templates.update((all) => {
        for (const [id, template] of Object.entries(made)) if (!all[id]) all[id] = template
        return all
    })

    const styleId = mainStyleId()
    const worn = clone(get(styles)[styleId])
    const before = worn.theme?.before || Object.fromEntries(THEMED_KEYS.filter((key) => worn[key] !== undefined).map((key) => [key, worn[key]]))
    const sameBackground = worn.theme?.id === themeId && worn.theme.option === option && worn.theme.moving === moving
    const scripture = (versions: number) => scriptureTemplateId(theme.id, !!chosen.busy, versions)

    replaceStyle(styleId, {
        ...worn,
        background: backdropOf(theme),
        backgroundImage: sameBackground ? worn.backgroundImage || "" : "",
        template: songTemplateId(theme.id),
        templateScripture: scripture(1),
        templateScripture_2: scripture(2),
        templateScripture_3: scripture(3),
        templateScripture_4: scripture(4),
        theme: { id: theme.id, option, moving, before }
    })

    const source = moving ? loopUrl(chosen.background) : stillUrl(chosen.background)
    const saved = await requestMain(Main.SAVE_MEDIA, { source, name: `${chosen.background}.${moving ? "mp4" : "webp"}`, reuse: true }, undefined, SAVE_WAIT_MS)
    // the operator may have chosen another theme, or taken this one off, while it was saving
    const now = get(styles)[styleId]?.theme
    const stillWorn = now?.id === theme.id && now.option === option && now.moving === moving
    if (saved?.path && stillWorn) {
        styles.update((all) => {
            all[styleId].backgroundImage = saved.path
            return all
        })
    }
    return { ok: true, theme, option, backgroundSaved: !!saved?.path }
}

/** takes the theme off and puts back what the style had before it */
export function removeServiceTheme(): boolean {
    const styleId = getFirstActiveOutput()?.style || ""
    const worn = clone(get(styles)[styleId])
    if (!worn?.theme) return false

    const before = worn.theme.before || {}
    for (const key of THEMED_KEYS) {
        if (before[key] === undefined) delete worn[key]
        else worn[key] = before[key] as string
    }
    delete worn.theme
    replaceStyle(styleId, worn)
    return true
}
