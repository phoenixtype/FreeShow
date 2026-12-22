// Media that will not load is looked for once in the media folders. If it is gone, the operator is told once for each file.

type LocatedMedia = { path: string; hasChanged: boolean } | null

const isOnline = (path: string) => /^https?:\/\//i.test(path)

/**
 * For media whose last retry has failed: the path to show it from when the file turned up
 * somewhere else, or null. The operator is told only when the file is gone.
 */
export async function recoverUnloadedMedia(path: string, locate: (mediaPath: string) => Promise<LocatedMedia>, tellOperator: (missingPath: string) => void): Promise<string | null> {
    // online media has no folder to look in
    if (isOnline(path)) {
        tellOperator(path)
        return null
    }

    const located = await locate(path)
    if (!located) {
        tellOperator(path)
        return null
    }

    // found where it should be, it failed for another reason: calling it missing would send the operator looking for the wrong fault
    return located.path === path ? null : located.path
}

/** The sentence for media that is gone, or null when the operator has been told about this path before. */
export function missingMediaNotice(path: string, toldPaths: Set<string>): "recovery.media_missing" | "recovery.media_offline" | null {
    if (!path || toldPaths.has(path)) return null
    toldPaths.add(path)
    return isOnline(path) ? "recovery.media_offline" : "recovery.media_missing"
}
