<script lang="ts">
// Login page: ATProto OAuth ("Auth for PDS"). The user gives their handle
// and is redirected to their PDS's authorization screen; the redirect
// comes back to "/" where client.init() completes the flow. The dev
// client is a loopback client on 127.0.0.1 (handled by the library).
import { session } from '#lib/session.svelte.ts';

let handle = $state('');
let error = $state('');
let busy = $state(false);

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
		<h1 class="h4 mb-1">Log in</h1>
		<p class="mb-5 text-sm text-base-content/70">
			Sign in with your Bluesky handle. Your PDS handles authentication via atproto OAuth
			&mdash; gamestack never sees your password.
		</p>

		<label class="label mb-1 block" for="handle">Handle</label>
		<input
			id="handle"
			type="text"
			class="input mb-5 w-full"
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
