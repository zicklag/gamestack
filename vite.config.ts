import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
	// GitHub Pages project sites are served from /<repo>; dev stays at the root.
	// The deploy workflow sets BASE_PATH=/gamestack.
	const base = (loadEnv(mode, '.', 'BASE_PATH').BASE_PATH ?? '') as
		| ''
		| `/${string}`;

	return {
		// The app needs its own base path at runtime to build the OAuth
		// client_id; Vite's BASE_URL is not reliable here (SvelteKit emits "./").
		define: { __APP_BASE__: JSON.stringify(base) },
		server: { host: '127.0.0.1', port: 5173 },
		plugins: [
			tailwindcss(),
			sveltekit({
				paths: { base },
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
	};
});
