<!-- The switch for Preview first, and with it on, Go live. The picture of it is drawn by Preview.svelte, from "after" -->
<script lang="ts">
    import type { OutData } from "../../../../types/Output"
    import type { OutBackground, OutSlide } from "../../../../types/Show"
    import { clearPreview, findSlideBackground, getNextUp, goLive, previewed, previewFirst, setPreviewFirst, withSlide, type NextUp } from "../../../scriptural/previewFirst"
    import { activeFocus, activePage, activePopup, activeShow, contextActive, focusMode, guideActive, outLocked, outputs, outputSlideCache, quickSearchActive, showsCache } from "../../../stores"
    import { isTypingTarget } from "../../../utils/shortcutsHelper"
    import { getFirstActiveOutput } from "../../helpers/output"
    import T from "../../helpers/T.svelte"
    import MaterialButton from "../../inputs/MaterialButton.svelte"
    import MaterialToggleSwitch from "../../inputs/MaterialToggleSwitch.svelte"

    /** what the screen would show after Go live */
    export let after: OutData | null = null

    $: output = getFirstActiveOutput($outputs)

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
        <div class="row">
            <p class="name" data-title={name}>
                {#if $previewed?.removes}
                    <T id="preview.takes_off" replace={[name]} />
                {:else if $previewed}
                    {name}
                {:else if after}
                    <T id="preview.next_up" />{name ? `: ${name}` : ""}
                {/if}
            </p>
            {#if $previewed}
                <MaterialButton style="padding: 2px 8px;min-height: 0;" title="preview.clear" on:click={clearPreview}>
                    <T id="clear.general" />
                </MaterialButton>
            {/if}
        </div>
    {/if}

    <div class="row">
        <div class="switch">
            <MaterialToggleSwitch label="preview.first" title="preview.first_hint" checked={$previewFirst} on:change={(e) => setPreviewFirst(e.detail)} />
        </div>
        {#if $previewFirst}
            <MaterialButton variant="contained" icon="play" disabled={$outLocked || !after} title={$outLocked ? "operator.screen_locked" : "preview.go_live [Enter]"} on:click={goLive}>
                <T id="preview.go_live" />
            </MaterialButton>
        {/if}
    </div>
</div>

<style>
    .previewFirst {
        display: flex;
        flex-direction: column;
        margin: 0 5px;
    }

    .row {
        display: flex;
        align-items: center;
        gap: 6px;
        min-height: 26px;
    }
    .row :global(button) {
        flex-shrink: 0;
    }
    .switch {
        flex: 1;
        min-width: 0;
    }
    .name {
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
</style>
