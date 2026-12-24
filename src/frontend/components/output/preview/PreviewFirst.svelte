<!-- The switch for Preview first, and with it on, what the screen would look like after Go live -->
<script lang="ts">
    import type { OutData } from "../../../../types/Output"
    import type { OutBackground, OutSlide } from "../../../../types/Show"
    import { clearPreview, findSlideBackground, getNextUp, goLive, previewed, previewFirst, setPreviewFirst, withSlide, type NextUp } from "../../../scriptural/previewFirst"
    import { activeFocus, activePage, activePopup, activeShow, contextActive, focusMode, guideActive, outLocked, outputs, outputSlideCache, quickSearchActive, showsCache, styles } from "../../../stores"
    import { isTypingTarget } from "../../../utils/shortcutsHelper"
    import { getFirstActiveOutput, getResolution } from "../../helpers/output"
    import T from "../../helpers/T.svelte"
    import MaterialButton from "../../inputs/MaterialButton.svelte"
    import MaterialToggleSwitch from "../../inputs/MaterialToggleSwitch.svelte"
    import Output from "../Output.svelte"

    $: output = getFirstActiveOutput($outputs)
    $: outputId = output?.id || ""
    $: resolution = getResolution(null, [$outputs, $styles], false, outputId, output?.out?.scene?.style)

    // with nothing chosen, what Next would put up
    let next: NextUp | null = null
    $: next = $previewFirst && !$previewed ? ([getNextUp(), $outputs, $showsCache, $activeShow, $activeFocus, $focusMode, $outputSlideCache][0] as NextUp | null) : null

    // a slide's picture can take a moment to find
    let picture: { slide: string; background: OutBackground | null } = { slide: "", background: null }
    $: nextSlide = next?.slide.layout ? JSON.stringify(next.slide) : ""
    $: findPicture(nextSlide)
    async function findPicture(slide: string) {
        if (!slide || picture.slide === slide) return
        const background = await findSlideBackground(JSON.parse(slide) as OutSlide)
        if (slide === nextSlide) picture = { slide, background }
    }

    $: live = (output?.out || {}) as OutData
    $: after = $previewed ? $previewed.change(live) : next ? withSlide(next.slide, picture.slide === nextSlide ? picture.background : null)(live) : null
    $: name = $previewed?.name || next?.name || ""

    function keydown(e: KeyboardEvent) {
        if (e.key !== "Enter" || !$previewFirst || !after || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
        if ($activePage !== "show" || $activePopup || $contextActive || $guideActive || $quickSearchActive) return
        // Enter on a button, a card or in a text box is meant for that
        const target = e.target as HTMLElement | null
        if (isTypingTarget(target) || target?.closest?.("button, a, input, textarea, [role='button'], .edit")) return

        e.preventDefault()
        goLive()
    }
</script>

<svelte:window on:keydown={keydown} />

<div class="previewFirst">
    {#if $previewFirst}
        <div class="screen" style="aspect-ratio: {resolution.width}/{resolution.height};">
            {#if after && outputId}
                <Output {outputId} style="width: 100%;height: 100%;" outOverride={after} mirror />
            {:else}
                <p class="nothing"><T id="preview.nothing" /></p>
            {/if}
        </div>

        {#if after}
            <p class="name" data-title={name}>
                {#if $previewed?.removes}
                    <T id="preview.takes_off" replace={[name]} />
                {:else if $previewed}
                    {name}
                {:else}
                    <T id="preview.next_up" />{name ? `: ${name}` : ""}
                {/if}
            </p>
            <div class="row">
                {#if $previewed}
                    <MaterialButton title="preview.clear" on:click={clearPreview}>
                        <T id="clear.general" />
                    </MaterialButton>
                {/if}
                <MaterialButton variant="contained" icon="play" disabled={$outLocked} title={$outLocked ? "operator.screen_locked" : "preview.go_live [Enter]"} on:click={goLive}>
                    <T id="preview.go_live" />
                </MaterialButton>
            </div>
        {/if}
    {/if}

    <div class="switch">
        <MaterialToggleSwitch label="preview.first" title="preview.first_hint" checked={$previewFirst} on:change={(e) => setPreviewFirst(e.detail)} />
    </div>
</div>

<style>
    .previewFirst {
        display: flex;
        flex-direction: column;
        gap: 4px;
        margin: 5px;
    }

    .screen {
        position: relative;
        width: 100%;
        overflow: hidden;
        border-radius: 4px;
        outline: 2px solid var(--connected);
        outline-offset: 0;
        background-color: var(--primary-darkest);
    }
    /* a video's own controls stay out of it */
    .screen :global(.main) {
        pointer-events: none;
    }

    .nothing {
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 10px;
        text-align: center;
        white-space: normal;
        opacity: 0.7;
    }

    .row {
        display: flex;
        justify-content: flex-end;
        gap: 6px;
    }
    .name {
        flex-shrink: 0;
        padding-top: 4px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
</style>
