<script lang="ts">
// Home page: splash for newcomers explaining what gamestack does and how
// it's used. The OAuth callback also lands here (the ATProto loopback
// client_id allows no other path), so signed-in visitors are forwarded
// to /games; guests get the login link.

import { session } from '#lib/session.svelte.ts';
import { goto } from '$app/navigation';
import { resolve } from '$app/paths';

$effect(() => {
	if (session.status === 'loggedIn') goto(resolve('games'));
});
</script>

{#if session.status !== 'loggedIn'}
	<div class="mx-auto w-full max-w-3xl px-4 py-12 sm:py-16">
		<!-- Hero -->
		<section class="mb-12 text-center">
			<h1 class="h2 mb-4 tracking-tight">Remember The Rules to All of Your Board Games</h1>
			<p class="mx-auto mb-8 max-w-2xl text-lg text-base-content/70">
			    Gamestack is a simple app that tells you which of your board games to play next to have
				the best chance of remembering the rules for every game in your collection.
			</p>
			<div class="flex items-center justify-center gap-2">
				<a href={resolve('login')} class="btn preset-filled-primary-500 btn-lg">
					Log in with your Atmosphere Account
				</a>
				<a
					href="https://atmosphereaccount.com/"
					target="_blank"
					rel="noopener noreferrer"
					class="btn-icon btn-sm text-base-content/60 hover:text-primary-500"
					aria-label="What is an Atmosphere Account?"
					title="What is an Atmosphere Account?">
					<svg
						viewBox="0 0 16 16"
						fill="none"
						stroke="currentColor"
						stroke-width="1.5"
						class="size-5"
						aria-hidden="true">
						<circle cx="8" cy="8" r="6.75" />
						<path
							stroke-linecap="round"
							d="M8 7.25v3.5M8 4.91v.18"
							stroke-linejoin="round" />
					</svg>
				</a>
			</div>
		</section>

		<!-- Usage flow -->
		<section class="mb-12">
			<h2 class="h5 mb-5 text-center">How it works</h2>
			<ol class="grid gap-4 sm:grid-cols-3">
				<li class="card p-5">
					<span
						class="mb-3 inline-grid size-8 place-items-center rounded-full bg-primary-500 text-sm font-bold text-primary-50"
						>1</span
					>
					<h3 class="h6 mb-1">Add your games</h3>
					<p class="text-sm text-base-content/70">
					    Just add a name and optionally a picture of your game to add it to your library.
					</p>
				</li>
				<li class="card p-5">
					<span
						class="mb-3 inline-grid size-8 place-items-center rounded-full bg-primary-500 text-sm font-bold text-primary-50"
						>2</span
					>
					<h3 class="h6 mb-1">Log each play</h3>
					<p class="text-sm text-base-content/70">
					    Each time you play, select how hard it was for you to remember the rules.
					</p>
				</li>
				<li class="card p-5">
					<span
						class="mb-3 inline-grid size-8 place-items-center rounded-full bg-primary-500 text-sm font-bold text-primary-50"
						>3</span
					>
					<h3 class="h6 mb-1">See which games to play next</h3>
					<p class="text-sm text-base-content/70">
					    Games are sorted by the ones you are most likely to forget.
					</p>
				</li>
			</ol>
		</section>

		<!-- Details -->
		<section class="text-center">
			<p class="mx-auto mb-6 max-w-2xl text-base-content/70">
			    Games are sorted using a <a class="underline" href="https://en.wikipedia.org/wiki/Spaced_repetition">Spaced Repetition</a> algorithm to estimate the best game to play to keep your memory of all of them fresh.
			</p>
			<p class="mx-auto mb-6 max-w-2xl text-base-content/70">
			    A "Due Date" is calculated for each game, but you obviously don't have to listen to it! The most important thing is to have fun!
			</p>
			<p class="mx-auto mb-6 max-w-2xl text-base-content/70">
			    All your data is stored privately using your <a href="https://atmosphereaccount.com/" class="underline">Atmosphere Account</a>.
			</p>
			<p class="mx-auto mb-6 max-w-2xl text-base-content/70 italic">
			    This is tiny little experimental app by <a href="https://zicklag.dev" class="underline">@zicklag.dev</a>.
			</p>
		</section>
	</div>
{/if}
