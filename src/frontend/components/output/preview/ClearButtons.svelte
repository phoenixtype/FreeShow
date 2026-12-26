<script lang="ts">
    import { createEventDispatcher } from "svelte"
    import { clearAudio } from "../../../audio/audioFading"
    import { screenCountdown } from "../../../scriptural/countdownTo"
    import { lastScreenOffered, putBackLastScreen } from "../../../scriptural/lastScreen"
    import { isBlackScreen, isLogoScreen, pressLogo, toggleBlack } from "../../../scriptural/screenCovers"
    import { screenMessage } from "../../../scriptural/screenMessage"
    import { activePopup, activeTimers, dictionary, isFadingOut, isTimelinePlaying, media, outLocked, outputCache, outputs, overlayTimers, playingAudio, playingMetronome, styles, timelineRecordingAction } from "../../../stores"
    import { translateText } from "../../../utils/language"
    import { presentationControllersKeysDisabled } from "../../../utils/shortcuts"
    import Icon from "../../helpers/Icon.svelte"
    import { getMediaLayerType } from "../../helpers/media"
    import { getActiveOutputs, getOutputContent, isOutCleared } from "../../helpers/output"
    import T from "../../helpers/T.svelte"
    import MaterialButton from "../../inputs/MaterialButton.svelte"
    import { clearAll, clearBackground, clearOverlays, clearScene, clearSlide, clearTimers, restoreOutput } from "../clear"

    export let autoChange: any
    export let activeClear: any

    $: audioCleared = !Object.keys($playingAudio).length && !$playingMetronome
    $: audioClearedWithoutMics = !Object.values($playingAudio).filter((a) => !a.isMic).length && !$playingMetronome
    $: allCleared = isOutCleared(null, $outputs) && audioClearedWithoutMics
    $: if (allCleared) autoChange = true

    let enableRestore = false
    let restoreTimeout: NodeJS.Timeout | null = null
    $: if ($outputCache) {
        enableRestore = false
        if (restoreTimeout) clearTimeout(restoreTimeout)
        restoreTimeout = setTimeout(() => (enableRestore = true), 1000)
    }
    $: if (!allCleared) {
        enableRestore = false
        outputCache.set(null)
    }

    // ACTIONS

    const clearActions = {
        background: () => clearBackground(),
        slide: () => clearSlide(),
        overlays: () => clearOverlays(),
        audio: () => clearAudio("", { clearPlaylist: true, clearMicrophones: true, commonClear: true }),
        nextTimer: () => clearTimers(),
        scene: () => clearScene()
    }

    function clear(key: string) {
        if ($outLocked || !clearActions[key]) return
        autoChange = true

        clearActions[key]()

        if (key === "nextTimer") key = "next_timer"
        timelineRecordingAction.set({ id: "clear_" + key })
    }

    let dispatch = createEventDispatcher()
    function openPreview(key: string) {
        if (activeClear === key) {
            autoChange = true
            return
        }

        autoChange = false
        dispatch("update", key)
    }

    $: outputContent = getOutputContent("", $outputs)

    $: backgroundCleared = isOutCleared("background", $outputs)
    $: outputId = getActiveOutputs($outputs, true, true, true)[0] || ""
    $: output = $outputs[outputId] || {}
    $: outputStyle = $styles[output.style || ""] || {}
    $: canDisplayStyleBG = !outputStyle.clearStyleBackgroundOnText || (!output.out?.slide && !output.out?.background)
    $: styleBackground = backgroundCleared && !$outLocked && outputStyle.backgroundImage && canDisplayStyleBG
    $: outBackground = output.out?.background || {}
    $: backgroundData = $media[outBackground.path || ""] || {}

    $: isScripture = outputContent?.id === "temp"
    $: isMetronome = $playingMetronome && !Object.keys($playingAudio).length
    $: isTimer = !output.out?.transition && !Object.values($overlayTimers).find((a) => a.outputId === outputId) && Object.keys($activeTimers).length

    $: slideCleared = isOutCleared("slide", $outputs)

    $: effectsCleared = isOutCleared("effects", $outputs, true)
    $: overlayCleared = isOutCleared("overlays", $outputs, true)
    $: lockedOverlay = !overlayCleared && isOutCleared("overlays", $outputs, false)

    $: slideTimerCleared = [isOutCleared("transition", $outputs), !!$overlayTimers, !!$activeTimers][0]

    $: sceneCleared = isOutCleared("scene", $outputs)

    $: black = isBlackScreen($outputs)
    $: logo = isLogoScreen($outputs)

    // audio fade out
    let audioIcon = "audio"
    $: if ($isFadingOut) startAudioIcon()
    else audioIcon = isMetronome ? "metronome" : "audio"
    function startAudioIcon() {
        audioIcon = "volume"
        setTimeout(() => {
            if (!$isFadingOut) return
            audioIcon = "volume_down"

            setTimeout(() => {
                if (!$isFadingOut) return
                audioIcon = "volume_off"

                setTimeout(() => {
                    if (!$isFadingOut) return
                    startAudioIcon()
                }, 1000)
            }, 400)
        }, 400)
    }

    /** nothing is up and nothing can come back: there is nothing to clear */
    export let empty = false
    $: empty = allCleared && audioCleared && !$outputCache
</script>

<!-- outside the clear buttons, which hide when nothing is up: these are for an empty screen too -->
<span class="group cover">
    <MaterialButton variant={black ? "contained" : "text"} style="padding: 0.3em 0.6em;flex-direction: column;gap: 2px;" disabled={$outLocked} title="operator.black [F7]" on:click={toggleBlack}>
        <Icon id="screen" size={1.2} white />
        <span class="caption"><T id="operator.black" /></span>
    </MaterialButton>
    <MaterialButton variant={logo ? "contained" : "text"} style="padding: 0.3em 0.6em;flex-direction: column;gap: 2px;" disabled={$outLocked} title="operator.logo [F6]" on:click={pressLogo}>
        <Icon id="star" size={1.2} white />
        <span class="caption"><T id="operator.logo" /></span>
    </MaterialButton>
    <MaterialButton variant={$screenMessage || $screenCountdown ? "contained" : "text"} style="padding: 0.3em 0.6em;flex-direction: column;gap: 2px;" disabled={$outLocked} title="operator.message_title" on:click={() => activePopup.set("screen_message")}>
        <Icon id="message" size={1.2} white />
        <span class="caption"><T id="operator.message" /></span>
    </MaterialButton>
</span>

<div class="clear" class:empty data-title={translateText("guide_description.output_clear", $dictionary)}>
    {#if !sceneCleared}
        <span class="group" style="border-bottom: 1px solid var(--primary-darker);">
            <div class="combinedButton">
                <MaterialButton style="padding: 0.3em 0.8em;" disabled={$outLocked} title={$outLocked ? "" : "clear.scene"} on:click={() => clear("scene")} red>
                    <Icon id="scene" size={1.1} white />
                    <T id="clear.scene" />
                </MaterialButton>
            </div>
        </span>
    {/if}

    <span>
        {#if allCleared && $outputCache && $outputCache?.slide?.type !== "ppt"}
            <MaterialButton style="padding: 0.42em 0.8em;" class="clearAll" disabled={$outLocked || !enableRestore} title={$lastScreenOffered ? "operator.put_back_hint" : "preview.restore_output"} on:click={$lastScreenOffered ? putBackLastScreen : restoreOutput}>
                <Icon id="reset" size={1.2} white />
                <T id={$lastScreenOffered ? "operator.put_back" : "preview.restore_output"} />
            </MaterialButton>
        {:else}
            <MaterialButton style="padding: 0.42em 0.8em;" class="clearAll" disabled={$outLocked || allCleared} title="clear.all [F8]" on:click={() => clearAll(true)} red>
                {#if $isTimelinePlaying}<span class="faded" data-title={translateText("popup.timeline")}><Icon id="timeline" white /></span>{/if}
                <Icon id="clear" size={1.2} white />
                <T id="clear.all" />
            </MaterialButton>
        {/if}
    </span>

    <p class="only">Or clear only</p>
    <span class="group">
        {#if outputContent?.type !== "pdf" && outputContent?.type !== "ppt"}
            <div class="combinedButton">
                <MaterialButton style="padding: 0.3em 0.6em;flex-direction: column;gap: 2px;{styleBackground ? 'opacity: 0.5;cursor: default;' : ''}" disabled={($outLocked || backgroundCleared) && !styleBackground} title={$outLocked || backgroundCleared ? "" : "clear.background [F1]"} on:click={() => clear("background")} red>
                    <Icon id="image" size={1.2} white />
                    <span class="caption">Media</span>
                </MaterialButton>
                {#if !allCleared}
                    <MaterialButton style="padding: {activeClear === 'background' ? 0 : 2}px !important;min-height: 15px;border-left: 0 !important;" isActive={activeClear === "background"} disabled={backgroundCleared} on:click={() => openPreview("background")} title="preview.background">
                        {#if activeClear === "background"}
                            <Icon style="opacity: 0.8;" id="expand" size={0.7} white />
                        {/if}
                    </MaterialButton>
                {/if}
            </div>
        {/if}

        {#if getMediaLayerType(outBackground.path || "", backgroundData) !== "foreground" || !slideCleared}
            <div class="combinedButton">
                <MaterialButton style="padding: 0.3em 0.6em;flex-direction: column;gap: 2px;" disabled={$outLocked || slideCleared} title="clear.slide  [F2]" on:click={() => clear("slide")} red>
                    <!-- PDFs are visually the background layer as it is toggled by the style "Background" layer, but it behaves as a slide in the code -->
                    <!-- display recording icon here if a slide recoring is playing -->
                    <Icon id={isScripture ? "scripture" : outputContent?.type === "pdf" ? "image" : "slide"} size={1.2} white />
                    <span class="caption">Words</span>
                </MaterialButton>
                {#if !allCleared}
                    <MaterialButton style="padding: {activeClear === 'slide' ? 0 : 2}px !important;min-height: 15px;" isActive={activeClear === "slide"} disabled={slideCleared} on:click={() => openPreview("slide")} title="preview.slide">
                        {#if activeClear === "slide"}
                            <Icon style="opacity: 0.8;" id="expand" size={0.7} white />
                        {/if}
                    </MaterialButton>
                {/if}
            </div>
        {/if}

        <div class="combinedButton">
            <MaterialButton style="padding: 0.3em 0.6em;flex-direction: column;gap: 2px;{lockedOverlay ? 'opacity: 0.5;cursor: default;' : ''}" disabled={$outLocked || (overlayCleared && effectsCleared)} title={lockedOverlay ? "" : "clear.overlays [F3]"} on:click={() => clear("overlays")} red>
                <Icon id="overlays" size={1.2} white />
                <span class="caption">Overlays</span>
            </MaterialButton>
            {#if !allCleared}
                <MaterialButton style="padding: {activeClear === 'overlays' ? 0 : 2}px !important;min-height: 15px;" isActive={activeClear === "overlays"} disabled={overlayCleared} on:click={() => openPreview("overlays")} title="preview.overlays">
                    {#if activeClear === "overlays"}
                        <Icon style="opacity: 0.8;" id="expand" size={0.7} white />
                    {/if}
                </MaterialButton>
            {/if}
        </div>

        <div class="combinedButton">
            <MaterialButton style="padding: 0.3em 0.6em;flex-direction: column;gap: 2px;" disabled={$outLocked || audioCleared} title="clear.audio [F4]" on:click={() => clear("audio")} red>
                <Icon id={audioIcon} size={1.2} white />
                <span class="caption">Audio</span>
            </MaterialButton>
            {#if !allCleared}
                <MaterialButton style="padding: {activeClear === 'audio' ? 0 : 2}px !important;min-height: 15px;" isActive={activeClear === "audio"} disabled={audioCleared} on:click={() => openPreview("audio")} title="preview.audio">
                    {#if activeClear === "audio"}
                        <Icon style="opacity: 0.8;" id="expand" size={0.7} white />
                    {/if}
                </MaterialButton>
            {/if}
        </div>

        {#if outputContent?.type !== "pdf"}
            <div class="combinedButton">
                <MaterialButton style="padding: 0.3em 0.6em;flex-direction: column;gap: 2px;{isTimer ? 'opacity: 0.9;' : ''}" disabled={$outLocked || (slideTimerCleared && activeClear !== "nextTimer")} title="{isTimer ? 'actions.stop_timers' : `clear.${Object.keys($overlayTimers).length ? 'timer' : 'nextTimer'}`}{presentationControllersKeysDisabled() ? ' [F5]' : ''}" on:click={() => (isTimer ? activeTimers.set([]) : clear("nextTimer"))} red>
                    <Icon id={isTimer ? "timer" : "clock"} size={1.2} white />
                    <span class="caption">Timer</span>
                </MaterialButton>
                {#if !allCleared}
                    <MaterialButton style="padding: 2px !important;min-height: 15px;border-right: 0 !important;" isActive={activeClear === "nextTimer"} disabled={slideTimerCleared && activeClear !== "nextTimer"} on:click={() => openPreview("nextTimer")} title="preview.nextTimer">
                        {#if activeClear === "nextTimer"}
                            <Icon style="opacity: 0.8;" id="expand" size={0.7} white />
                        {/if}
                    </MaterialButton>
                {/if}
            </div>
        {/if}
    </span>
</div>

<style>
    .clear {
        display: flex;
        flex-direction: column;
    }

    .clear > span:not(.group) {
        display: flex;
        justify-content: center;
    }

    .clear.empty {
        display: none;
    }

    .cover + .clear {
        border-top: 1px solid var(--primary-lighter);
    }
    /* on: filled with the app's accent, never black, with ink that reads on it in both themes */
    .group.cover :global(button.contained) {
        background: var(--accent) !important;
        color: color-mix(in srgb, var(--accent) 15%, black) !important;
    }

    .faded {
        position: absolute;
        left: 10px;
        opacity: 0.4;
        display: flex;
        align-items: center;
    }

    .group {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
    }
    .group :global(button) {
        /* height: 40px; */

        border-radius: 0;
    }
    .clear :global(button:disabled) {
        background-color: var(--primary) !important;
    }
    .group :global(button.isActive) {
        border: none !important;
        border-right: 1px solid var(--primary-lighter) !important;
        border-left: 1px solid var(--primary-lighter) !important;
    }

    .only {
        padding: 4px 8px 0;
        font-size: 11px;
        text-align: center;
        color: var(--muted-text);
    }
    .caption {
        font-size: 11px;
        line-height: 1.2;
    }

    .combinedButton {
        display: flex;
        flex-direction: column;
    }
    .combinedButton :global(button:last-child) {
        padding: 5px !important;
    }
</style>
