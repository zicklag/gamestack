<script lang="ts">
// Home page: for logged-out visitors a short marketing page; signed in, a
// due list (played games sorted by due date) with a sidebar of
// never-played games in random order, plus "+ Add game".
import RatingModal from '#lib/components/RatingModal.svelte';
import Spinner from '#lib/components/Spinner.svelte';
import { app, type Rating } from '#lib/gamestack/app.svelte.ts';
import { session } from '#lib/session.svelte.ts';
import { resolve } from '$app/paths';

let loggingGameUri = $state<string | null>(null);
let logBusy = $state(false);
let logError = $state('');

function openLogModal(gameUri: string) {
	logError = '';
	loggingGameUri = gameUri;
}

async function submitLog(rating: Rating, playedAt: Date) {
	if (!loggingGameUri) return;
	logBusy = true;
	logError = '';
	try {
		await app.logPlay(loggingGameUri, rating, playedAt);
		loggingGameUri = null;
	} catch {
		logError = app.error || 'Could not save the play';
	} finally {
		logBusy = false;
	}
}

$effect(() => {
	if (session.status === 'loggedIn') void app.load();
});
</script>

{#if session.status === 'loggedOut'}
	<div class="mx-auto w-full max-w-3xl px-4 py-16">
		<h1 class="h2 mb-3">Remember the rules to every game on your shelf</h1>
		<p class="mb-10 text-lg text-base-content/70">
			gamestack keeps track of the board games you play and how well you remembered their
			rules, then quietly reminds you which game could use a refresher &mdash; so the next
			game night never starts with a rulebook argument.
		</p>

		<div class="mb-10 grid gap-4 sm:grid-cols-3">
			<div class="card p-5">
				<h2 class="h6 mb-1">1. Add your games</h2>
				<p class="text-sm text-base-content/70">
					Build your library: a name is all it takes, and an optional photo makes it
					prettier.
				</p>
			</div>
			<div class="card p-5">
				<h2 class="h6 mb-1">2. Log each play</h2>
				<p class="text-sm text-base-content/70">
					After a game night, note how well the rules came back: forgot them, looked
					them up, mostly remembered, or knew them all.
				</p>
			</div>
			<div class="card p-5">
				<h2 class="h6 mb-1">3. Get reminded</h2>
				<p class="text-sm text-base-content/70">
					A spaced-repetition schedule decides which game you should play next to keep
					every set of rules fresh.
				</p>
			</div>
		</div>

		<p class="mb-8 text-base-content/70">
			Games you play often will drift down the list; ones you leave on the shelf drift up.
			The more honestly you log a play, the better the schedule fits your family.
		</p>

		<a href={resolve('login')} class="btn preset-filled-primary-500">Log in to get started</a>
	</div>
{:else if session.status === 'loading' || app.status === 'loading'}
	<div class="grid flex-1 place-items-center">
		<Spinner class="size-8 text-base-content/50" />
	</div>
{:else if app.status === 'error'}
	<div class="grid flex-1 place-items-center p-8">
		<div class="alert alert-error preset-filled-error-500">
			Could not load your library: {app.error}
		</div>
	</div>
{:else}
	<div class="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 gap-6 p-4 md:grid-cols-[1fr_16rem]">
		<section>
			<div class="mb-3 flex items-center justify-between gap-2">
				<h1 class="h4">Due games</h1>
				<a href={resolve('games/new')} class="btn btn-sm preset-filled-primary-500">+ Add game</a>
			</div>
			{#if app.dueGames.length === 0}
				<div class="card p-6 text-sm text-base-content/70">
					No games are due yet. Log a play on one of the games at the right &mdash; or add
					a new one &mdash; and its schedule will start building.
				</div>
			{:else}
				<ul class="card divide-y divide-surface-200-800 px-4">
					{#each app.dueGames as game (game.rkey)}
						<li class="flex items-center justify-between gap-3 py-3">
							<a
								href={resolve(`games/${game.rkey}`)}
								class="flex min-w-0 items-center gap-3 hover:text-primary-500"
							>
								{#if app.gameImageUrls[game.rkey]}
									<img
										src={app.gameImageUrls[game.rkey]}
										alt=""
										class="size-10 shrink-0 rounded object-cover"
									/>
								{/if}
								<span class="truncate font-medium">{game.value.name}</span>
							</a>
							<div class="flex shrink-0 items-center gap-2">
								<span class="text-sm text-base-content/70">
									Due {game.value.dueDate.slice(0, 10).split('-').reverse().join('/')}
								</span>
								<button
									type="button"
									class="btn-icon btn-sm preset-filled-primary-500"
									aria-label={`Log a play of ${game.value.name}`}
									title="Log play"
									onclick={() => openLogModal(game.uri)}
								>
									&#9654;
								</button>
							</div>
						</li>
					{/each}
				</ul>
			{/if}
		</section>

		<aside>
			<h2 class="h6 mb-3">Not played yet</h2>
			{#if app.unplayedGames.length === 0}
				<div class="card p-4 text-sm text-base-content/70">
					Every game in your library has been played at least once.
				</div>
			{:else}
				<ul class="card divide-y divide-surface-200-800 px-4">
					{#each app.unplayedGames as game (game.rkey)}
						<li class="flex items-center justify-between gap-2 py-2.5">
							<a
								href={resolve(`games/${game.rkey}`)}
								class="flex min-w-0 items-center gap-3 hover:text-primary-500"
							>
								{#if app.gameImageUrls[game.rkey]}
									<img
										src={app.gameImageUrls[game.rkey]}
										alt=""
										class="size-10 shrink-0 rounded object-cover"
									/>
								{/if}
								<span class="truncate">{game.value.name}</span>
							</a>
							<button
								type="button"
								class="btn-icon btn-sm preset-filled-primary-500"
								aria-label={`Log a play of ${game.value.name}`}
								title="Log play"
								onclick={() => openLogModal(game.uri)}
							>
								&#9654;
							</button>
						</li>
					{/each}
				</ul>
			{/if}
		</aside>
	</div>
{/if}

{#if loggingGameUri}
	<RatingModal
		gameName={app.gameNameOf(loggingGameUri)}
		onsubmit={submitLog}
		onclose={() => (loggingGameUri = null)}
		busy={logBusy}
		error={logError}
	/>
{/if}
