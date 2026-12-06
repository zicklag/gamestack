<script lang="ts">
import Spinner from '#lib/components/Spinner.svelte';
import { session } from '#lib/session.svelte.ts';
</script>

<div class="grid flex-1 place-items-center">
	{#if session.status === 'loading'}
		<Spinner class="size-8 text-base-content/50" />
	{:else}
	<div class="text-center">
		<h1 class="h3 mb-2">gamestack</h1>
		<p class="mb-6 text-base-content/70">
			{#if session.status === 'loggedIn'}
				Signed in as {session.profile?.displayName ?? session.profile?.handle}
			{:else}
				You're browsing as a guest.
			{/if}
		</p>
		<a
			href="/login"
			class="btn preset-filled-primary-500 {session.status === 'loggedIn' ? 'hidden' : ''}"
		>
			Log in
		</a>
	</div>
	{/if}
</div>

