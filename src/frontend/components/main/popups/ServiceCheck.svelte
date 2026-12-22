<script lang="ts">
    import { onMount } from "svelte"
    import { isReady, type Finding } from "../../../scriptural/serviceCheck"
    import { runServiceCheck } from "../../../scriptural/serviceFacts"
    import { activePopup, popupData } from "../../../stores"
    import Icon from "../../helpers/Icon.svelte"
    import T from "../../helpers/T.svelte"
    import MaterialButton from "../../inputs/MaterialButton.svelte"

    let found: Finding[] | null = null
    async function check() {
        found = null
        found = await runServiceCheck()
    }
    onMount(check)

    // the one place each finding is put right
    const FIXES: Partial<Record<Finding["id"], { label: string; open: () => void }>> = {
        screen: {
            label: "ready.choose_screen",
            open: () => {
                popupData.set({ activateOutput: true })
                activePopup.set("choose_screen")
            }
        },
        bible: {
            label: "ready.get_bible",
            open: () => {
                popupData.set({ importType: "scriptural" })
                activePopup.set("import_scripture")
            }
        },
        theme: { label: "ready.open_themes", open: () => activePopup.set("service_themes") }
    }

    const SECTIONS: { level: Finding["level"]; title: string }[] = [
        { level: "fix", title: "ready.to_fix" },
        { level: "note", title: "ready.to_know" },
        { level: "ok", title: "ready.checked" }
    ]
</script>

<div class="check">
    {#if found}
        {#if isReady(found)}
            <p class="ready"><Icon id="check" size={1.3} white /> <T id="ready.all_good" /></p>
        {/if}

        {#each SECTIONS as section}
            {@const list = found.filter((a) => a.level === section.level)}
            {#if list.length}
                <p class="heading"><T id={section.title} /></p>
                {#each list as finding}
                    {@const fix = finding.level === "ok" ? undefined : FIXES[finding.id]}
                    <div class="finding {finding.level}">
                        <p><T id="ready.{finding.key}" replace={finding.fill} /></p>
                        {#if fix}
                            <MaterialButton variant="outlined" on:click={fix.open}>
                                <T id={fix.label} />
                            </MaterialButton>
                        {/if}
                    </div>
                {/each}
            {/if}
        {/each}

        <div class="actions">
            <MaterialButton variant="contained" icon="refresh" on:click={check}>
                <T id="ready.check_again" />
            </MaterialButton>
        </div>
    {/if}
</div>

<style>
    .check {
        width: min(760px, calc(100vw - 120px));
        min-height: 120px;
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .ready {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 1.15em;
        font-weight: 600;
    }

    .heading {
        font-weight: 600;
        margin-top: 8px;
    }

    .finding {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        padding: 4px 0 4px 12px;
        border-inline-start: 3px solid var(--primary-lighter);
    }
    /* a finding is read in full: the app's one-line cut-off would hide what to do */
    .finding p {
        white-space: normal;
        overflow: visible;
    }
    .finding.fix {
        border-color: var(--disconnected);
    }
    .finding.note {
        border-color: var(--secondary);
    }
    .finding.ok p {
        opacity: 0.75;
    }

    .actions {
        display: flex;
        justify-content: flex-end;
        margin-top: 8px;
    }
</style>
