import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	server: { host: '127.0.0.1', port: 5173 },
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					/^.*[/\\]node_modules[/\\].*$/.test(filename)
						? undefined
						: (true as const),
			},
			adapter: adapter({ fallback: 'index.html' }),
		}),
	],
});
