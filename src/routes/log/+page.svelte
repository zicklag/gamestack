<script lang="ts">
// Full play log: every play, newest first, plus a button to add a new
// entry for any existing game. Rows share the edit/delete UI with the
// game pages (PlayRow).
import { Dialog } from '@skeletonlabs/skeleton-svelte';
import PlayRow from '#lib/components/PlayRow.svelte';
import RatingModal from '#lib/components/RatingModal.svelte';
import Spinner from '#lib/components/Spinner.svelte';
import {
	app,
	dateInputValue,
	parseDateInput,
	RATING_LABELS,
	RATINGS,
	type Rating,
} from '#lib/gamestack/app.svelte.ts';
import { session } from '#lib/session.svelte.ts';

let adding = $state(false);
let addGameUri = $state('');
let addDate = $state('');
let addRating = $state<Rating>(3);
let addBusy = $state(false);
let addError = $state('');

function openAdd() {
	addGameUri = app.games[0]?.uri ?? '';
	addDate = dateInputValue(new Date());
	addRating = 3;
	addError = '';
	adding = true;
}

async function submitAdd(e: SubmitEvent) {
	e.preventDefault();
	if (!addGameUri) return;
	addBusy = true;
	addError = '';
	try {
		await app.logPlay(addGameUri, addRating, parseDateInput(addDate));
		adding = false;
	} catch {
		addError = app.error || 'Could not save the play';
	} finally {
		addBusy = false;
	}
}

$effect(() => {
	if (session.status === 'loggedIn') void app.load();
});
</script>

<div class="mx-auto w-full max-w-3xl p-4">
	<div class="mb-3 flex items-center justify-between gap-2">
		<h1 class="h4">Play log</h1>
		<button
			type="button"
			class="btn btn-sm preset-filled-primary-500"
			disabled={app.games.length === 0}
			onclick={openAdd}
		>
			+ New entry
		</button>
	</div>

	{#if app.status === 'loading'}
		<div class="grid place-items-center py-16">
			<Spinner class="size-8 text-base-content/50" />
		</div>
	{:else if app.status === 'error'}
		<div class="alert alert-error preset-filled-error-500">
			Could not load your play log: {app.error}
		</div>
	{:else if app.playsNewestFirst.length === 0}
		<div class="card p-6 text-sm text-base-content/70">
			Nothing logged yet. Play something and log it from the home page, or add an entry
			with the button above.
		</div>
	{:else}
		<ul class="card px-4">
			{#each app.playsNewestFirst as play (play.rkey)}
				<PlayRow {play} />
			{/each}
		</ul>
	{/if}
</div>

{#if adding}
	<Dialog open onOpenChange={(details) => (adding = details.open)}>
		<Dialog.Backdrop class="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" />
		<Dialog.Positioner class="fixed inset-0 z-50 grid place-items-center p-4">
			<Dialog.Content class="card w-88 max-w-[92vw] p-5">
				<Dialog.Title class="h5 mb-4">New play-log entry</Dialog.Title>
				<form onsubmit={submitAdd}>
					<label class="label mb-1 block" for="add-game">Game</label>
					<select id="add-game" class="input mb-4 w-full" bind:value={addGameUri}>
						{#each app.games as game (game.rkey)}
							<option value={game.uri}>{game.value.name}</option>
						{/each}
					</select>

					<label class="label mb-1 block" for="add-date">Played on</label>
					<input
						id="add-date"
						type="date"
						class="input mb-4 w-full"
						bind:value={addDate}
						max={dateInputValue(new Date())}
					/>

					<p class="label mb-1">How well did you remember the rules?</p>
					<div class="mb-4 grid grid-cols-2 gap-2">
						{#each RATINGS as value (value)}
							<button
								type="button"
								class="btn btn-sm {addRating === value
									? 'preset-filled-primary-500'
									: 'preset-outlined-primary-500'}"
								aria-pressed={addRating === value}
								onclick={() => (addRating = value)}
							>
								{RATING_LABELS[value]}
							</button>
						{/each}
					</div>

					{#if addError}
						<div class="mb-4 alert alert-error preset-filled-error-500 text-sm">{addError}</div>
					{/if}

					<div class="flex justify-end gap-2">
						<button type="button" class="btn preset-tonal" onclick={() => (adding = false)}>
							Cancel
						</button>
						<button
							type="submit"
							class="btn preset-filled-primary-500"
							disabled={addBusy || !addGameUri}
						>
							{#if addBusy}Saving&hellip;{:else}Add entry{/if}
						</button>
					</div>
				</form>
			</Dialog.Content>
		</Dialog.Positioner>
	</Dialog>
{/if}
