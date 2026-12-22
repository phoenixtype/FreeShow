<script lang="ts">
    import { activeServiceTheme, applyServiceTheme, removeServiceTheme } from "../../../scriptural/applyServiceTheme"
    import { churchSeason, localDay, thisCountry } from "../../../scriptural/churchYear"
    import { SERVICE_THEMES, backdropOf, previewUrl, themeForSeason, type ServiceTheme } from "../../../scriptural/serviceThemes"
    import { outputs, styles } from "../../../stores"
    import { newToast } from "../../../utils/common"
    import { translateText } from "../../../utils/language"
    import T from "../../helpers/T.svelte"
    import MaterialButton from "../../inputs/MaterialButton.svelte"
    import MaterialToggleSwitch from "../../inputs/MaterialToggleSwitch.svelte"

    // read again whenever the style or the screen's style changes
    $: worn = ($styles, $outputs, activeServiceTheme())
    let moving = activeServiceTheme()?.moving ?? true

    const season = churchSeason(localDay(), thisCountry())
    const seasonTheme = themeForSeason(season)
    $: suggested = seasonTheme && worn?.theme.id !== seasonTheme.id ? seasonTheme : null

    const groups: { id: ServiceTheme["group"]; themes: ServiceTheme[] }[] = [
        { id: "season", themes: SERVICE_THEMES.filter((a) => a.group === "season") },
        { id: "meeting", themes: SERVICE_THEMES.filter((a) => a.group === "meeting") }
    ]

    let saving = ""
    async function choose(theme: ServiceTheme, option = 0) {
        saving = theme.id
        const outcome = await applyServiceTheme(theme.id, option, moving)
        if (saving === theme.id) saving = ""
        if (outcome.ok && !outcome.backgroundSaved) newToast(translateText("looks.background_later"))
    }

    function setMoving(e: any) {
        moving = !!e.detail
        if (worn) choose(worn.theme, worn.option)
    }

    // a preview that cannot load (offline) leaves the theme's own backdrop showing
    const hide = (e: Event) => ((e.target as HTMLElement).style.display = "none")
</script>

<div class="themes">
    {#if suggested}
        <div class="suggestion">
            <p><T id="looks.season_{season}" /> <T id="looks.fits" replace={[suggested.name]} /></p>
            <MaterialButton variant="contained" on:click={() => suggested && choose(suggested)}>
                <T id="looks.use" replace={[suggested.name]} />
            </MaterialButton>
        </div>
    {/if}

    {#if worn}
        <div class="worn">
            <p class="heading"><T id="looks.backgrounds_for" replace={[worn.theme.name]} /></p>
            <div class="options">
                {#each worn.theme.options as option, i}
                    <button class="option" class:active={worn.option === i} style="background-image: {backdropOf(worn.theme)};" on:click={() => worn && choose(worn.theme, i)}>
                        <img src={previewUrl(option.background)} alt="" draggable="false" on:error={hide} />
                        <span class="name">{option.name}</span>
                    </button>
                {/each}
            </div>
            <div class="row">
                <MaterialToggleSwitch label="looks.moving" checked={moving} on:change={setMoving} />
                <MaterialButton variant="outlined" icon="close" on:click={removeServiceTheme}>
                    <T id="looks.take_off" />
                </MaterialButton>
            </div>
        </div>
    {/if}

    {#each groups as group}
        <p class="heading"><T id="looks.group_{group.id}" /></p>
        <div class="grid">
            {#each group.themes as theme}
                {@const option = worn?.theme.id === theme.id ? worn.option : 0}
                <button class="theme" class:active={worn?.theme.id === theme.id} on:click={() => choose(theme, option)}>
                    <span class="preview" style="background-image: {backdropOf(theme)};">
                        <img src={previewUrl(theme.options[option].background)} alt="" draggable="false" on:error={hide} />
                        <span class="sample" style="font-family: {theme.font};font-weight: {theme.weight};color: {theme.words};">
                            <T id="looks.sample" />
                            <small style="color: {theme.accent};"><T id="looks.sample_reference" /></small>
                        </span>
                    </span>
                    <span class="name"
                        >{theme.name}{#if saving === theme.id}<small> <T id="looks.saving" /></small>{/if}</span
                    >
                </button>
            {/each}
        </div>
    {/each}
</div>

<style>
    .themes {
        width: min(1000px, calc(100vw - 120px));
        display: flex;
        flex-direction: column;
        gap: 10px;
    }

    .heading {
        font-weight: 600;
        margin-top: 6px;
    }

    .suggestion,
    .row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
    }
    .suggestion {
        padding: 10px 14px;
        border-radius: 8px;
        background-color: var(--primary-darker);
    }

    .grid,
    .options {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
        gap: 12px;
    }
    .options {
        grid-template-columns: repeat(auto-fill, minmax(150px, 190px));
    }

    .theme,
    .option {
        display: flex;
        flex-direction: column;
        padding: 0;
        border: 3px solid transparent;
        border-radius: 10px;
        overflow: hidden;
        background-color: var(--primary-darker);
        color: var(--text);
        font: inherit;
        cursor: pointer;
        text-align: start;
    }
    .theme:hover,
    .option:hover {
        border-color: var(--primary-lighter);
    }
    .theme.active,
    .option.active {
        border-color: var(--secondary);
    }
    .theme:focus-visible,
    .option:focus-visible {
        outline: 2px solid var(--secondary);
        outline-offset: 2px;
    }

    .preview,
    .option {
        position: relative;
        background-size: cover;
    }
    .preview {
        display: block;
        width: 100%;
        aspect-ratio: 16 / 9;
    }
    .option {
        aspect-ratio: 16 / 9;
        justify-content: flex-end;
    }
    img {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
    }

    .sample {
        position: absolute;
        inset: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 4px;
        font-size: 1.05em;
        text-shadow: 0 2px 8px rgb(0 0 0 / 0.65);
    }
    .sample small {
        font-size: 0.65em;
    }

    .name {
        padding: 6px 10px;
    }
    .option .name {
        position: relative;
        background-color: rgb(0 0 0 / 0.55);
        color: white;
        font-size: 0.85em;
    }
    .name small {
        opacity: 0.7;
    }
</style>
