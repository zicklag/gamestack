<script lang="ts">
// Game detail page: name, image (click to replace), edit form, delete
// (confirmation cascades to the game's play-log entries), and this
// game's filtered play history.
import { Dialog } from '@skeletonlabs/skeleton-svelte';
import PlayRow from '#lib/components/PlayRow.svelte';
import Spinner from '#lib/components/Spinner.svelte';
import {
	app,
	dateInputValue,
	type PlayItem,
} from '#lib/gamestack/app.svelte.ts';
import { session } from '#lib/session.svelte.ts';
import { goto } from '$app/navigation';
import { resolve } from '$app/paths';

let { params }: { params: { rkey: string } } = $props();

let editing = $state(false);
let editName = $state('');
let editImageFile = $state<File | null>(null);
let editImagePreviewUrl = $state('');
let editUrl = $state('');
let editBusy = $state(false);

let confirmingDelete = $state(false);
let deleteBusy = $state(false);

let loggingPlay = $state<PlayItem | null>(null);

const game = $derived(app.gameByRkey(params.rkey));
const gamePlays = $derived(
	game ? app.playsNewestFirst.filter((p) => p.value.game === game.uri) : [],
);

function startEdit() {
	if (!game) return;
	editName = game.value.name;
	editImageFile = null;
	editImagePreviewUrl = '';
	editUrl = app.gameImageUrls[game.rkey] ?? '';
	editBusy = false;
	editing = true;
}

function pickImage(e: Event) {
	const files = (e.currentTarget as HTMLInputElement).files;
	const file = files?.[0] ?? null;
	if (file && !file.type.startsWith('image/')) return;
	if (editImagePreviewUrl) URL.revokeObjectURL(editImagePreviewUrl);
	editImageFile = file;
	editImagePreviewUrl = file ? URL.createObjectURL(file) : '';
}

async function submitEdit(e: SubmitEvent) {
	e.preventDefault();
	if (!game || !editName.trim()) return;
	editBusy = true;
	try {
		await app.editGame(game.rkey, {
			name: editName.trim(),
			imageFile: editImageFile,
		});
		editing = false;
	} catch {
		// form stays open; app.error is surfaced below
	} finally {
		editBusy = false;
	}
}

async function removeGame() {
	if (!game) return;
	deleteBusy = true;
	try {
		await app.removeGame(game.rkey);
		await goto(resolve('games'));
	} finally {
		deleteBusy = false;
		confirmingDelete = false;
	}
}

$effect(() => {
	if (session.status === 'loggedIn') void app.load();
});
</script>

<div class="mx-auto w-full max-w-3xl p-4">
	{#if app.status === 'loading' && !game}
		<div class="grid place-items-center py-16">
			<Spinner class="size-8 text-base-content/50" />
		</div>
	{:else if !game}
		<div class="card p-6">
			<p class="mb-4 text-base-content/70">This game is not in your library.</p>
			<a href={resolve('games')} class="btn preset-tonal">Back to home</a>
		</div>
	{:else}
		<div class="mb-4 flex items-start justify-between gap-4">
			<div class="flex min-w-0 items-center gap-4">
				{#if app.gameImageUrls[game.rkey]}
					<button
						type="button"
						class="shrink-0 cursor-pointer"
						title="Click to replace the photo"
						onclick={startEdit}
					>
						<img
							src={app.gameImageUrls[game.rkey]}
							alt="Photo of {game.value.name}"
							class="max-h-64 max-w-48 rounded object-contain"
						/>
					</button>
				{/if}
				<div class="min-w-0">
					<h1 class="h3 truncate">{game.value.name}</h1>
					<p class="text-sm text-base-content/70">
						{#if gamePlays.length > 0}
							Played {gamePlays.length}
							{gamePlays.length === 1 ? 'time' : 'times'} &middot; last
							{new Date(gamePlays[0].value.playedAt).toLocaleDateString()}
						{:else}
							Not played yet
						{/if}
					</p>
				</div>
			</div>
			<div class="flex shrink-0 gap-2">
				<button type="button" class="btn btn-sm preset-tonal" onclick={startEdit}>Edit</button>
				<button
					type="button"
					class="btn btn-sm preset-tonal-error"
					onclick={() => (confirmingDelete = true)}
				>
					Delete
				</button>
			</div>
		</div>

		<div class="mb-6 flex items-center justify-between gap-2">
			<h2 class="h5">Play history</h2>
			<a href={resolve('log')} class="btn btn-sm preset-tonal">Full play log</a>
		</div>

		{#if gamePlays.length === 0}
			<div class="card mb-6 p-5 text-sm text-base-content/70">
				No plays logged for this game yet. Log the first one from the home page's play
				button, or add an entry via the full play log.
			</div>
		{:else}
			<ul class="card mb-6 px-4">
				{#each gamePlays as play (play.rkey)}
					<PlayRow {play} />
				{/each}
			</ul>
		{/if}
	{/if}
</div>

{#if game && editing}
	<Dialog open onOpenChange={(details) => (editing = details.open)}>
		<Dialog.Backdrop class="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" />
		<Dialog.Positioner class="fixed inset-0 z-50 grid place-items-center p-4">
			<Dialog.Content class="card w-88 max-w-[92vw] p-5">
				<Dialog.Title class="h5 mb-4">Edit {game.value.name}</Dialog.Title>
				<form onsubmit={submitEdit}>
					<label class="label mb-1 block" for="edit-name">Name</label>
					<input
						id="edit-name"
						type="text"
						class="input mb-4 w-full"
						bind:value={editName}
						maxlength={200}
						required
					/>
					<label class="label mb-1 block" for="edit-image">Photo</label>
					<input
						id="edit-image"
						type="file"
						class="input mb-4 w-full"
						accept="image/*"
						onchange={pickImage}
					/>
					<div class="mb-4 grid h-40 place-items-center rounded bg-surface-100-900">
						{#if editImagePreviewUrl}
							<img
								src={editImagePreviewUrl}
								alt=""
								class="max-h-40 rounded object-contain"
							/>
						{:else if editUrl}
							<img src={editUrl} alt="" class="max-h-40 rounded object-contain" />
						{:else}
							<span class="text-sm text-base-content/50">No photo</span>
						{/if}
					</div>

					{#if app.error && editBusy}
						<div class="mb-4 alert alert-error preset-filled-error-500 text-sm">
							{app.error}
						</div>
					{/if}

					<div class="flex justify-end gap-2">
						<button type="button" class="btn preset-tonal" onclick={() => (editing = false)}>
							Cancel
						</button>
						<button
							type="submit"
							class="btn preset-filled-primary-500"
							disabled={editBusy || !editName.trim()}
						>
							{#if editBusy}Saving&hellip;{:else}Save{/if}
						</button>
					</div>
				</form>
			</Dialog.Content>
		</Dialog.Positioner>
	</Dialog>
{/if}

{#if game && confirmingDelete}
	<Dialog open onOpenChange={(details) => (confirmingDelete = details.open)}>
		<Dialog.Backdrop class="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" />
		<Dialog.Positioner class="fixed inset-0 z-50 grid place-items-center p-4">
			<Dialog.Content class="card w-88 max-w-[92vw] p-5">
				<Dialog.Title class="h5 mb-2">Delete {game.value.name}?</Dialog.Title>
				<p class="mb-5 text-sm text-base-content/70">
					All {gamePlays.length} of this game's play-log
					{gamePlays.length === 1 ? 'entry' : 'entries'} will be deleted with it. This
					cannot be undone.
				</p>
				<div class="flex justify-end gap-2">
					<button
						type="button"
						class="btn preset-tonal"
						onclick={() => (confirmingDelete = false)}
					>
						Cancel
					</button>
					<button
						type="button"
						class="btn preset-filled-error-500"
						disabled={deleteBusy}
						onclick={removeGame}
					>
						{#if deleteBusy}Deleting&hellip;{:else}Delete game{/if}
					</button>
				</div>
			</Dialog.Content>
		</Dialog.Positioner>
	</Dialog>
{/if}
