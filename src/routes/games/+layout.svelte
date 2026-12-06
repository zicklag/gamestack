<script lang="ts">
// Auth gate for /games: spinner while the session restores, redirect to
// /login once it resolves signed out.

import Spinner from '#lib/components/Spinner.svelte';
import { session } from '#lib/session.svelte.ts';
import { goto } from '$app/navigation';

let { children }: { children?: import('svelte').Snippet } = $props();

$effect(() => {
	if (session.status === 'loggedOut') goto('/login');
});
</script>

{#if session.status === 'loading'}
	<div class="grid flex-1 place-items-center">
		<Spinner class="size-8 text-base-content/50" />
	</div>
{:else if session.status === 'loggedIn'}
	{@render children?.()}
{/if}
