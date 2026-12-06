# sv

Everything you need to build a Svelte project, powered by [`sv`](https://github.com/sveltejs/cli).

## Creating a project

If you're seeing this, you've probably already done this step. Congrats!

```sh
# create a new project
npx sv create my-app
```

To recreate this project with the same configuration:

```sh
# recreate this project
npx sv@1.7.1 create --template minimal --types ts --no-install .
```

## Adding features

Add features to your project with `sv add`:

```sh
npx sv add
```

For example, to add Tailwind CSS:

```sh
npx sv add tailwindcss
```

## Developing

Once you've created a project and installed dependencies with `npm install` (or `pnpm install` or `yarn`), start a development server:

```sh
npm run dev

# or start the server and open the app in a new browser tab
npm run dev -- --open
```

## Building

To create a production version of your app:

```sh
npm run build
```

You can preview the production build with `npm run preview`.

> To deploy your app, you may need to install an [adapter](https://svelte.dev/docs/kit/adapters) for your target environment.

## Deployment

Pushes to `main` build the SPA and deploy it to GitHub Pages at
<https://zicklag.github.io/gamestack/> (`.github/workflows/deploy.yml`). Set
the repository's Pages source to "GitHub Actions" once.

The workflow reads the origin and base path from `actions/configure-pages`, so
project sites, user sites, and custom domains all work. `paths.base` is set
via `BASE_PATH`; internal links use `resolve()` from `$app/paths`.
`build/404.html` is a copy of the SPA shell so deep links still boot the
client router.

OAuth scopes live in `src/lib/oauth-scopes.json` (source of truth). After the
build, `scripts/generate-oauth-metadata.mjs` writes
`build/oauth-client-metadata.json` — the document the authorization server
fetches at the client_id URL — from that scope list and the deployment
origin/base. The app builds the same metadata client-side
(`src/lib/oauth-metadata.js`). Local dev keeps using the ATProto loopback
client.
