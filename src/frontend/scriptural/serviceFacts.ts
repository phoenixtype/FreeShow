// Gathers what serviceCheck.ts judges: read from the app's stores, the file system and
// the computer. Reads only.

import { get } from "svelte/store"
import { Main } from "../../types/IPC/Main"
import { doesMediaExist } from "../components/helpers/media"
import { getFirstActiveOutput } from "../components/helpers/output"
import { requestMain } from "../IPC/main"
import { activeProject, outLocked, projects, scriptures, shows, styles } from "../stores"
import { checkService, type Finding, type ServiceFacts } from "./serviceCheck"

const FILE_ITEMS = ["image", "video", "audio", "pdf", "ppt"]
const fileName = (path: string) => path.split(/[\\/]/).pop() || path

async function onBattery(): Promise<boolean> {
    try {
        const battery = await (navigator as any).getBattery?.()
        return !!battery && battery.charging === false
    } catch {
        // a desktop computer has no battery to ask
        return false
    }
}

export async function gatherServiceFacts(): Promise<ServiceFacts> {
    const output = getFirstActiveOutput()
    const overNetwork = !!(output?.ndi || output?.omt || output?.blackmagic || output?.rtmp || output?.webrtc)
    const displays = (await requestMain(Main.GET_DISPLAYS)) || []
    const pluggedIn = displays.length > 1 && displays.some((display) => String(display.id) === String(output?.screen))

    const plan = get(projects)[get(activeProject) || ""]
    const items = (plan?.shows || []).filter((item) => item.type !== "section")
    const library = get(shows)
    const missingSongs = items.filter((item) => (item.type || "show") === "show" && !library[item.id]).map((item) => item.name || item.id)

    const files = items.filter((item) => FILE_ITEMS.includes(item.type || "")).map((item) => item.id)
    const worn = get(styles)[output?.style || ""]
    if (worn?.backgroundImage) files.push(worn.backgroundImage)
    const present = await Promise.all(files.map((path) => doesMediaExist(path, true)))

    return {
        screenChosen: !!output && (!!output.screen || overNetwork),
        screenConnected: pluggedIn || overNetwork,
        screenLocked: get(outLocked),
        planName: plan?.name || null,
        planItems: items.length,
        missingSongs,
        missingMedia: files.filter((_, i) => !present[i]).map(fileName),
        biblesSaved: Object.values(get(scriptures)).filter((a) => !a.api && !a.collection).length,
        themeBackgroundPending: !!worn?.theme && !worn.backgroundImage,
        onBattery: await onBattery(),
        online: navigator.onLine
    }
}

export async function runServiceCheck(): Promise<Finding[]> {
    return checkService(await gatherServiceFacts())
}
