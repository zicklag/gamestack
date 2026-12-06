<script lang="ts">
// One row of a play-log list: game name (optional), date, and rating, with
// edit/delete actions. Edit opens a dialog pre-filled with the entry's
// current values; delete asks for confirmation first.
import { Dialog } from '@skeletonlabs/skeleton-svelte';
import Spinner from '#lib/components/Spinner.svelte';
import {
	app,
	dateInputValue,
	type PlayItem,
	parseDateInput,
	RATING_LABELS,
	RATINGS,
	type Rating,
} from '#lib/gamestack/app.svelte.ts';
import { resolve } from '$app/paths';

let { play, showGame = true }: { play: PlayItem; showGame?: boolean } =
	$props();

let editing = $state(false);
let confirmingDelete = $state(false);
let editBusy = $state(false);
let editError = $state('');
let editDate = $state('');
let editRating = $state<Rating>(3);

const gameName = $derived(app.gameNameOf(play.value.game));
const gameHref = $derived(resolve(`games/${app.gameRkeyOf(play.value.game)}`));

function openEdit() {
	editDate = dateInputValue(parseDateInput(play.value.playedAt));
	editRating = play.value.rating as Rating;
	editError = '';
	editing = true;
}

async function submitEdit(e: SubmitEvent) {
	e.preventDefault();
	editBusy = true;
	editError = '';
	try {
		await app.editPlay(play, editRating, new Date(`${editDate}T12:00:00`));
		editing = false;
	} catch {
		editError = app.error || 'Could not save the play';
	} finally {
		editBusy = false;
	}
}

async function remove() {
	try {
		await app.removePlay(play);
		confirmingDelete = false;
	} catch {
		// app.error describes the failure; row stays open
	}
}
</script>

<li
	class="flex items-center justify-between gap-3 border-b border-surface-200-800 py-2.5 last:border-b-0"
>
	<div class="min-w-0">
		<div class="truncate font-medium">
			{#if showGame}
				<a href={gameHref} class="hover:text-primary-500">{gameName}</a>
			{:else}
				<span>{gameName}</span>
			{/if}
		</div>
		<div class="text-sm text-base-content/70">
			{parseDateInput(play.value.playedAt.slice(0, 10)).toLocaleDateString()}
			<span aria-hidden="true">&middot;</span>
			{RATING_LABELS[play.value.rating as Rating]}
		</div>
	</div>
	<div class="flex shrink-0 items-center gap-1">
		<button
			type="button"
			class="btn-icon btn-sm preset-tonal"
			aria-label="Edit play"
			onclick={openEdit}
		>
			&#9998;
		</button>
		<button
			type="button"
			class="btn-icon btn-sm preset-tonal-error"
			aria-label="Delete play"
			onclick={() => (confirmingDelete = true)}
		>
			&#128465;
		</button>
	</div>
</li>

{#if editing}
	<Dialog open onOpenChange={(details) => (editing = details.open)}>
		<Dialog.Backdrop class="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" />
		<Dialog.Positioner class="fixed inset-0 z-50 grid place-items-center p-4">
			<Dialog.Content class="card w-88 max-w-[92vw] p-5">
				<Dialog.Title class="h5 mb-4">Edit play</Dialog.Title>
				<form onsubmit={submitEdit}>
					<label class="label mb-1 block" for="edit-date">Played on</label>
					<input
						id="edit-date"
						type="date"
						class="input mb-4 w-full"
						bind:value={editDate}
						max={dateInputValue(new Date())}
					/>
					<p class="label mb-1">How well did you remember the rules?</p>
					<div class="mb-4 grid grid-cols-2 gap-2">
						{#each RATINGS as value (value)}
							<button
								type="button"
								class="btn btn-sm {editRating === value
									? 'preset-filled-primary-500'
									: 'preset-outlined-primary-500'}"
								aria-pressed={editRating === value}
								onclick={() => (editRating = value)}
							>
								{RATING_LABELS[value]}
							</button>
						{/each}
					</div>
					{#if editError}
						<div class="mb-4 alert alert-error preset-filled-error-500 text-sm">
							{editError}
						</div>
					{/if}
					<div class="flex justify-end gap-2">
						<button type="button" class="btn preset-tonal" onclick={() => (editing = false)}>
							Cancel
						</button>
						<button type="submit" class="btn preset-filled-primary-500" disabled={editBusy}>
							{#if editBusy}Saving&hellip;{:else}Save{/if}
						</button>
					</div>
				</form>
			</Dialog.Content>
		</Dialog.Positioner>
	</Dialog>
{/if}

{#if confirmingDelete}
	<Dialog open onOpenChange={(details) => (confirmingDelete = details.open)}>
		<Dialog.Backdrop class="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" />
		<Dialog.Positioner class="fixed inset-0 z-50 grid place-items-center p-4">
			<Dialog.Content class="card w-80 max-w-[92vw] p-5">
				<Dialog.Title class="h5 mb-2">Delete play?</Dialog.Title>
				<p class="mb-5 text-sm text-base-content/70">
					This removes the play from your log. The game's schedule will be rebuilt from
					the remaining plays.
				</p>
				<div class="flex justify-end gap-2">
					<button
						type="button"
						class="btn preset-tonal"
						onclick={() => (confirmingDelete = false)}
					>
						Cancel
					</button>
					<button type="button" class="btn preset-filled-error-500" onclick={remove}>
						Delete play
					</button>
				</div>
			</Dialog.Content>
		</Dialog.Positioner>
	</Dialog>
{/if}
