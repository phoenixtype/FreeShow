<script lang="ts">
    import { OUTPUT } from "../../../../types/Channels"
    import type { MediaStyle } from "../../../../types/Main"
    import type { OutBackground } from "../../../../types/Show"
    import { send } from "../../../utils/request"
    import { downloadOnlineMedia, getExtension, getMediaType, locateMediaFile } from "../../helpers/media"
    import Image from "../../media/Image.svelte"
    import Video from "../../media/Video.svelte"
    import MediaLayerSlot from "./MediaLayerSlot.svelte"
    import { recoverUnloadedMedia } from "./missingMedia"

    export let outputId: string = ""
    export let path: string
    export let path2 = ""
    export let data: OutBackground = {}

    export let animationStyle = ""
    export let mediaStyle: MediaStyle = {}
    export let mirror = false
    export let fadingOut = false
    // decoded in a shared media window; fixed at mount so a playing video never moves between the two
    export let layerable = false
    export let pauseCenter = false

    export let video: HTMLVideoElement | null = null
    // for previews that are not outputted
    export let videoData: any = { paused: false, muted: true, duration: 0, loop: data.loop === true }
    export let videoTime = 0

    $: extension = getExtension(path)
    $: type = data.type || getMediaType(extension)

    let layered: boolean | null = null
    $: if (layered === null && type) layered = layerable && type === "video" && typeof path === "string" && !!path && !path.startsWith("http")

    let currentSyncPath = ""
    $: if (typeof path === "string") {
        if (path.startsWith("http")) currentSyncPath = path
        else currentSyncPath = path
    }

    $: if (typeof path === "string" && path.startsWith("http")) download()
    async function download() {
        currentSyncPath = path
        path = await downloadOnlineMedia(path)
    }

    // retry on error
    let retryCount = 0
    $: if (path) retryCount = 0
    let timeout: NodeJS.Timeout | null = null
    let useAlternative = false
    function reload() {
        const croppingActive = mediaStyle.cropping?.bottom || mediaStyle.cropping?.left || mediaStyle.cropping?.top || mediaStyle.cropping?.right
        if (croppingActive) return
        if (retryCount > 4) {
            // an image with a second path has that one left to try before it counts as gone
            const alternativeUntried = type === "image" && !!path2 && !useAlternative
            useAlternative = true
            if (!alternativeUntried) giveUp()
        }
        if (retryCount > 4 || timeout) return

        timeout = setTimeout(
            () => {
                if (!path || !type) return
                retryCount++
                timeout = null
            },
            (retryCount + 1) * 200
        )
    }

    // every retry failed: look for the file elsewhere once; the operator's window is told when it is gone,
    // as this window may be the screen itself and cannot show a notice
    let gaveUpOnPath = ""
    async function giveUp() {
        if (gaveUpOnPath === path) return
        gaveUpOnPath = path

        const foundPath = await recoverUnloadedMedia(path, locateMediaFile, (missingPath) => send(OUTPUT, ["MAIN_MEDIA_MISSING"], { path: missingPath }))
        if (!foundPath || gaveUpOnPath !== path) return
        useAlternative = false
        path = foundPath
    }
</script>

{#key retryCount}
    {#if type === "video" && layered}
        <MediaLayerSlot {outputId} {path} {mediaStyle} startAt={data.startAt || 0} on:loaded />
    {:else if type === "video"}
        <div class="video">
            <Video {outputId} {path} syncPath={currentSyncPath || path} bind:video bind:videoData bind:videoTime startAt={data.startAt} {mediaStyle} {animationStyle} {mirror} {fadingOut} {pauseCenter} on:loaded on:ended on:error={reload} />
        </div>
    {:else if type === "image"}
        <div class="image" style="height: 100%;{animationStyle}">
            <Image path={useAlternative ? path2 : path} {mediaStyle} on:error={reload} on:loaded />
        </div>
    {/if}
{/key}

<style>
    .video {
        height: 100%;
        transition: opacity 0.5s;
    }

    .image {
        position: absolute;
        top: 50%;
        left: 50%;
        width: 100%;
        height: 100%;
        transform: translate(-50%, -50%);
    }
</style>
