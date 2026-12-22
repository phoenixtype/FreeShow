<script lang="ts">
    import { onDestroy, tick } from "svelte"
    import { clockText, screenCountdown, startCountdownTo, stopCountdown } from "../../../scriptural/countdownTo"
    import { clearScreenMessage, MESSAGE_LIMIT, screenMessage, showScreenMessage } from "../../../scriptural/screenMessage"
    import { activePopup, outLocked } from "../../../stores"
    import { translateText } from "../../../utils/language"
    import T from "../../helpers/T.svelte"
    import { joinTimeBig } from "../../helpers/time"
    import HRule from "../../input/HRule.svelte"
    import MaterialButton from "../../inputs/MaterialButton.svelte"
    import MaterialTextInput from "../../inputs/MaterialTextInput.svelte"
    import MaterialTimePicker from "../../inputs/MaterialTimePicker.svelte"

    // MESSAGE

    const READY = ["operator.ready_nursery", "operator.ready_car", "operator.ready_starting"]
    const STAYS = [
        { seconds: 30, label: "operator.for_30_seconds" },
        { seconds: 120, label: "operator.for_2_minutes" },
        { seconds: 0, label: "operator.until_taken_down" }
    ]

    let words = ""
    let seconds = STAYS[0].seconds
    let messageNotice = ""
    // the box takes no more than goes on the screen; the line under it says so
    $: if (words.length > MESSAGE_LIMIT) words = words.slice(0, MESSAGE_LIMIT)

    let field: HTMLElement
    async function fill(key: string) {
        words = translateText(key)
        await tick()
        // ready to add to: "Please move your car: " waits for the plate
        const input = field?.querySelector("input")
        input?.focus()
        input?.setSelectionRange(words.length, words.length)
    }

    function show() {
        const answer = showScreenMessage(words, seconds)
        if (answer.ok) activePopup.set(null)
        else messageNotice = answer.reason
    }

    // the time a message has left, counted while the popup is open
    let now = Date.now()
    const everySecond = setInterval(() => (now = Date.now()), 1000)
    onDestroy(() => clearInterval(everySecond))
    $: secondsLeft = $screenMessage?.endsAt ? Math.max(0, Math.ceil(($screenMessage.endsAt - now) / 1000)) : 0

    // COUNTDOWN

    // services start on the hour or the half hour: the next of the two
    function nextHalfHour() {
        const time = new Date()
        time.setMinutes(time.getMinutes() < 30 ? 30 : 60, 0, 0)
        return clockText(time)
    }

    let time = $screenCountdown?.at || nextHalfHour()
    let countdownNotice = ""

    function startCountdown() {
        const [hour, minute] = time.split(":").map(Number)
        // the time box holds the 24-hour clock, so morning or afternoon is already known
        const answer = startCountdownTo(hour, minute, hour < 12 ? "am" : "pm")
        if (answer.ok) activePopup.set(null)
        else countdownNotice = answer.reason
    }
</script>

<div class="message" bind:this={field}>
    {#if $outLocked}
        <p class="notice"><T id="operator.screen_locked" /></p>
    {/if}

    {#if $screenMessage}
        <p class="up">
            {#if secondsLeft}<T id="operator.message_up_for" replace={[joinTimeBig(secondsLeft, false)]} />{:else}<T id="operator.message_up" />{/if}
            <strong>{$screenMessage.text}</strong>
        </p>
    {/if}

    <MaterialTextInput label="operator.message_words" bind:value={words} autofocus on:keydown={(e) => e.key === "Enter" && show()} />
    {#if words.length >= MESSAGE_LIMIT}
        <p class="limit"><T id="operator.message_limit" replace={[String(MESSAGE_LIMIT)]} /></p>
    {/if}

    <div class="pills">
        {#each READY as key}
            <MaterialButton variant="outlined" small on:click={() => fill(key)}>
                <T id={key} />
            </MaterialButton>
        {/each}
    </div>

    <div class="row">
        <div class="pills stay">
            <span><T id="operator.stay_up" /></span>
            {#each STAYS as stay}
                <MaterialButton variant={seconds === stay.seconds ? "contained" : "outlined"} small on:click={() => (seconds = stay.seconds)}>
                    <T id={stay.label} />
                </MaterialButton>
            {/each}
        </div>

        <div class="actions">
            {#if $screenMessage}
                <MaterialButton variant="outlined" disabled={$outLocked} on:click={clearScreenMessage}>
                    <T id="operator.take_down" />
                </MaterialButton>
            {/if}
            <MaterialButton variant="contained" disabled={$outLocked || !words.trim()} on:click={show}>
                <T id="operator.show" />
            </MaterialButton>
        </div>
    </div>
    {#if messageNotice && !$outLocked}
        <p class="notice">{messageNotice}</p>
    {/if}

    <HRule title="operator.countdown" />

    {#if $screenCountdown}
        <p class="up"><T id="operator.countdown_up" replace={[$screenCountdown.at]} /></p>
    {/if}

    <div class="row">
        <div class="time">
            <MaterialTimePicker label="operator.countdown_to" bind:value={time} on:keydown={(e) => e.key === "Enter" && startCountdown()} />
        </div>

        <div class="actions">
            {#if $screenCountdown}
                <MaterialButton variant="outlined" disabled={$outLocked} on:click={stopCountdown}>
                    <T id="operator.stop_countdown" />
                </MaterialButton>
            {/if}
            <MaterialButton variant="contained" disabled={$outLocked} on:click={startCountdown}>
                <T id="operator.start_countdown" />
            </MaterialButton>
        </div>
    </div>
    {#if countdownNotice && !$outLocked}
        <p class="notice">{countdownNotice}</p>
    {/if}
</div>

<style>
    .message {
        width: min(760px, calc(100vw - 120px));
        display: flex;
        flex-direction: column;
        gap: 10px;
    }

    /* a message can be three lines long: it is shown whole */
    .up,
    .limit,
    .notice {
        white-space: normal;
    }
    .up strong {
        font-weight: 600;
    }
    .limit {
        color: var(--muted-text);
    }
    .notice {
        color: var(--error-text);
    }

    .row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
    }
    .actions {
        display: flex;
        gap: 8px;
        margin-inline-start: auto;
    }

    .pills {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
    }
    .pills :global(button) {
        border-radius: 999px;
    }
    /* chosen: filled with the app's accent, never black, with ink that reads on it in both themes */
    .pills.stay :global(button.contained) {
        background: var(--accent) !important;
        color: color-mix(in srgb, var(--accent) 15%, black) !important;
    }

    .time {
        width: 240px;
    }
</style>
