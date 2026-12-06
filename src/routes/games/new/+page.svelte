<script lang="ts">
// New game page: name + optional image upload; creating navigates to the
// game's detail page.

import Spinner from '#lib/components/Spinner.svelte';
import { app } from '#lib/gamestack/app.svelte.ts';
import { goto } from '$app/navigation';
import { resolve } from '$app/paths';

let name = $state('');
let fileInput = $state<HTMLInputElement | null>(null);
let imageFile = $state<File | null>(null);
let imagePreviewUrl = $state('');
let busy = $state(false);
let error = $state('');

function pickImage(e: Event) {
	const files = (e.currentTarget as HTMLInputElement).files;
	const file = files?.[0] ?? null;
	if (file && !file.type.startsWith('image/')) return;
	if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
	imageFile = file;
	imagePreviewUrl = file ? URL.createObjectURL(file) : '';
}

async function submit(e: SubmitEvent) {
	e.preventDefault();
	if (busy || !name.trim()) return;
	busy = true;
	error = '';
	try {
		const rkey = await app.addGame({ name: name.trim(), imageFile });
		if (rkey) goto(resolve(`games/${rkey}`));
	} catch {
		error = app.error || 'Could not save the game';
		busy = false;
	}
}
</script>

<div class="mx-auto w-full max-w-lg p-4">
	<form class="card p-6" onsubmit={submit}>
		<h1 class="h4 mb-5">Add a game</h1>

		<label class="label mb-1 block" for="game-name">Name</label>
		<input
			id="game-name"
			type="text"
			class="input mb-4 w-full"
			bind:value={name}
			placeholder="Cascadia"
			maxlength={200}
			required
		/>

		<label class="label mb-1 block" for="game-image">Photo (optional)</label>
		<input
			id="game-image"
			type="file"
			class="input mb-4 w-full"
			accept="image/*"
			bind:this={fileInput}
			onchange={pickImage}
		/>
		{#if imagePreviewUrl}
			<img
				src={imagePreviewUrl}
				alt=""
				class="mb-4 max-h-40 rounded object-contain"
			/>
		{/if}

		{#if error}
			<div class="mb-4 alert alert-error preset-filled-error-500 text-sm">{error}</div>
		{/if}

		<div class="flex justify-end gap-2">
			<a href={resolve('games')} class="btn preset-tonal">Cancel</a>
			<button type="submit" class="btn preset-filled-primary-500" disabled={busy || !name.trim()}>
				{#if busy}<Spinner class="size-4" />{:else}Add game{/if}
			</button>
		</div>
	</form>
</div>
