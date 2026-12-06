<script lang="ts">
// Login page: ATProto OAuth ("Auth for PDS"). The user gives their handle
// and is redirected to their PDS's authorization screen; the redirect
// comes back to "/" where client.init() completes the flow. The dev
// client is a loopback client on 127.0.0.1 (handled by the library).
import { session } from '#lib/session.svelte.ts';

let handle = $state('');
let error = $state('');
let busy = $state(false);
let handleInput = $state<HTMLInputElement>();

// Focus the handle on arrival (client-side navigation does not fire the
// native autofocus attribute, so do it explicitly).
$effect(() => {
	handleInput?.focus();
});

async function submit(e: SubmitEvent) {
	e.preventDefault();
	if (busy) return;
	busy = true;
	error = '';
	try {
		await session.startLogin(handle);
		// on success the browser navigates away; never reached
	} catch (err) {
		error = err instanceof Error ? err.message : 'Sign-in failed to start';
		busy = false;
	}
}
</script>

<div class="grid flex-1 place-items-center">
	<form class="card w-88 max-w-[90vw] p-6" onsubmit={submit}>
		<h1 class="h5 text-center mb-5">
			Log in with your Atmosphere Account
			<a
				href="https://atmosphereaccount.com/"
				target="_blank"
				rel="noopener noreferrer"
				class="ml-1 inline-block align-middle text-base-content/60 hover:text-primary-500"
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
					<path stroke-linecap="round" d="M8 7.25v3.5M8 4.91v.18" stroke-linejoin="round" />
				</svg>
			</a>
		</h1>
		<p class="text-sm text-center mb-4">Gamestack never sees your password.</p>

		<label class="label mb-1 block" for="handle">Handle</label>
		<input
			id="handle"
			type="text"
			class="input mb-5 w-full"
			bind:this={handleInput}
			bind:value={handle}
			autocomplete="username webauthn"
			placeholder="you.bsky.social"
			required
		/>

		{#if error}
			<div class="mb-4 alert alert-error preset-filled-error-500 text-sm">{error}</div>
		{/if}

		<button type="submit" class="btn preset-filled-primary-500 w-full" disabled={busy}>
			{#if session.status === 'loading'}
				Connecting&hellip;
			{:else if busy}
				Redirecting to your PDS&hellip;
			{:else}
				Continue
			{/if}
		</button>
	</form>
</div>
