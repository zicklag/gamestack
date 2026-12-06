<script lang="ts">
// App shell: header above routed content; kicks off the one-time session
// restore client-side (SPA mode, so effects are browser-only).
import '../app.css';
import Header from '#lib/components/Header.svelte';
import { session } from '#lib/session.svelte.ts';

let { children }: { children?: import('svelte').Snippet } = $props();

$effect(() => {
	session.init();
});
</script>

<div class="flex h-dvh flex-col">
	<Header />
	{@render children?.()}
</div>
