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
const metadata = buildClientMetadata({ origin, base, scopes });

// A document with a non-https client_id is fetched by the authorization
// server but rejected, failing login with "invalid_client_metadata".
// Refuse to ship one (loopback stays http per the ATProto dev spec).
const LOOPBACK_HOSTS = ['localhost', '127.0.0.1', '[::1]'];
for (const uri of [
	metadata.client_id,
	metadata.client_uri,
	...metadata.redirect_uris,
]) {
	const url = new URL(uri);
	const loopback = LOOPBACK_HOSTS.includes(url.hostname);
	if (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) {
		throw new Error(
			`refusing to write OAuth client metadata with a non-https URL: ${uri}\n` +
				`(SITE_ORIGIN was ${JSON.stringify(origin)})`,
		);
	}
}

// adapter-static emits the site root; Pages serves it under BASE_PATH, so the
// file at the build root is reachable at <origin><base>/oauth-client-metadata
// .json — the same URL the client derives from __APP_BASE__.
const outFile = join(outDir, 'oauth-client-metadata.json');
writeFileSync(outFile, `${JSON.stringify(metadata, null, '\t')}\n`);
console.log(`wrote ${outFile} (client_id ${metadata.client_id})`);
