<script lang="ts">
// Modal to record a play of a game: a date picker (defaults to today)
// plus the four ts-fsrs difficulty options, labeled game-flavored per
// design clarification #1 (Again/Hard/Good/Easy).
import { Dialog } from '@skeletonlabs/skeleton-svelte';
import {
	dateInputValue,
	RATING_LABELS,
	RATINGS,
	type Rating,
} from '#lib/gamestack/app.svelte.ts';

let {
	gameName,
	onsubmit,
	onclose,
	busy = false,
	error = '',
}: {
	gameName: string;
	onsubmit: (rating: Rating, playedAt: Date) => void;
	onclose: () => void;
	busy?: boolean;
	error?: string;
} = $props();

let date = $state(dateInputValue(new Date()));
let rating = $state<Rating | null>(null);

function submit(e: SubmitEvent) {
	e.preventDefault();
	if (busy || rating === null) return;
	onsubmit(rating, new Date(`${date}T12:00:00`));
}
</script>

<Dialog open onOpenChange={(details) => !details.open && onclose()}>
	<Dialog.Backdrop class="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" />
	<Dialog.Positioner class="fixed inset-0 z-50 grid place-items-center p-4">
		<Dialog.Content class="card w-88 max-w-[92vw] p-5">
			<Dialog.Title class="h5">Log a play</Dialog.Title>
			<Dialog.Description class="mb-4 text-sm text-base-content/70">
				{gameName}
			</Dialog.Description>

			<form onsubmit={submit}>
				<label class="label mb-1 block" for="play-date">When did you play?</label>
				<input
					id="play-date"
					type="date"
					class="input mb-4 w-full"
					bind:value={date}
					max={dateInputValue(new Date())}
				/>

				<p class="label mb-1">How well did you remember the rules?</p>
				<div class="mb-4 grid grid-cols-2 gap-2">
					{#each RATINGS as value (value)}
						<button
							type="button"
							class="btn btn-sm {rating === value
								? 'preset-filled-primary-500'
								: 'preset-outlined-primary-500'}"
							aria-pressed={rating === value}
							onclick={() => (rating = value)}
						>
							{RATING_LABELS[value]}
						</button>
					{/each}
				</div>

				{#if error}
					<div class="mb-4 alert alert-error preset-filled-error-500 text-sm">{error}</div>
				{/if}

				<div class="flex justify-end gap-2">
					<button type="button" class="btn preset-tonal" onclick={onclose}>Cancel</button>
					<button
						type="submit"
						class="btn preset-filled-primary-500"
						disabled={busy || rating === null}
					>
						{#if busy}Saving&hellip;{:else}Save play{/if}
					</button>
				</div>
			</form>
		</Dialog.Content>
	</Dialog.Positioner>
</Dialog>
