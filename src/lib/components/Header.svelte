<script lang="ts">
// App bar: brand left, session state right. Shows login entry point or
// the signed-in user (avatar, display name/handle, logout).
import { Avatar } from '@skeletonlabs/skeleton-svelte';
import Spinner from '#lib/components/Spinner.svelte';
import { session } from '#lib/session.svelte.ts';
import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
</script>

<header
	class="flex h-12 shrink-0 items-center justify-between border-b border-surface-200-800 px-4 select-none"
>
	<a href={resolve('')} class="text-h6 font-semibold tracking-tight">Gamestack</a>

	<div class="flex items-center gap-3">
		{#if session.status === 'loggedIn'}
			<nav class="flex items-center gap-1" aria-label="Main">
				<a href={resolve('games')} class="btn btn-sm preset-tonal">Home</a>
				<a href={resolve('log')} class="btn btn-sm preset-tonal">Play log</a>
			</nav>
		{/if}
	</div>

	<div class="flex items-center gap-3">
		{#if session.status === 'loading'}
			<Spinner class="size-5 text-base-content/50" />
		{:else if session.status === 'loggedOut'}
			<button
				type="button"
				class="btn preset-filled-primary-500 btn-sm"
				onclick={() => goto(resolve('login'))}
			>
				Log in
			</button>
		{:else if session.profile}
			<Avatar class="size-8">
				{#if session.profile.avatarUrl}
					<Avatar.Image src={session.profile.avatarUrl} alt="avatar" />
				{/if}
				<Avatar.Fallback class="grid place-items-center bg-primary-100 text-primary-950 text-xs font-semibold">
					{session.profile.handle.slice(0, 1).toUpperCase()}
				</Avatar.Fallback>
			</Avatar>
			<span
				class="max-w-44 truncate text-sm text-base-content/80"
				title={session.profile.did}
			>
				{session.profile.displayName ?? session.profile.handle}
			</span>
			<button
				type="button"
				class="btn preset-outlined-primary-500 btn-sm"
				onclick={() => session.logout()}
			>
				Log out
			</button>
		{/if}
	</div>
</header>
