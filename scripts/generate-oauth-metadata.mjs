// Writes the OAuth client metadata document into the static build, at the
// URL that is also used as client_id. Run after `pnpm build`
// (adapter-static wipes the output directory), with the deployment's origin
// and base path:
//
//   SITE_ORIGIN=https://user.github.io BASE_PATH=/repo \
//     node scripts/generate-oauth-metadata.mjs
//
// Optional: OUT_DIR (default "build"). Scopes come from
// src/lib/oauth-scopes.json, the single source of truth shared with the app.

import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildClientMetadata } from '../src/lib/oauth-metadata.js';

const root = fileURLToPath(new URL('..', import.meta.url));

const origin = process.env.SITE_ORIGIN;
if (!origin) {
	throw new Error('SITE_ORIGIN is required, e.g. https://user.github.io');
}
const base = process.env.BASE_PATH ?? '';
const outDir = resolve(root, process.env.OUT_DIR ?? 'build');

const scopes = JSON.parse(
	readFileSync(join(root, 'src/lib/oauth-scopes.json'), 'utf8'),
);
const metadata = buildClientMetadata({
	origin: origin.replace(/\/$/, ''),
	base,
	scopes,
});

const outFile = join(outDir, 'oauth-client-metadata.json');
writeFileSync(outFile, `${JSON.stringify(metadata, null, '\t')}\n`);
console.log(`wrote ${outFile} (client_id ${metadata.client_id})`);
