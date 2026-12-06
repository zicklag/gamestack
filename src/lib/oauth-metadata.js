// OAuth client metadata for the app deployed at `origin + base`. The same
// object is passed to BrowserOAuthClient and (via
// scripts/generate-oauth-metadata.mjs) written to the client_id URL, so the
// browser and the authorization server always see identical metadata.

const LOOPBACK_HOSTNAMES = ['localhost', '127.0.0.1', '[::1]'];

/** @param {string} hostname */
function isLoopbackHostname(hostname) {
	return LOOPBACK_HOSTNAMES.includes(hostname);
}

/**
 * Canonical site origin: no trailing slash, and https outside loopback.
 *
 * `actions/configure-pages` reports a custom domain as `http://<domain>`,
 * which @atproto/oauth-types rejects (http URLs may only be loopback). The
 * browser always sees `https:` in production, so anything else makes the
 * served document disagree with the client_id the app asks the
 * authorization server to fetch.
 *
 * @param {string} origin
 * @returns {string}
 */
export function normalizeOrigin(origin) {
	const url = new URL(origin);
	if (url.protocol === 'http:' && !isLoopbackHostname(url.hostname)) {
		url.protocol = 'https:';
	}
	return url.origin;
}

/**
 * Normalize a deployment base path: '' or '/segment' (no trailing slash).
 *
 * @param {string} base
 * @returns {string}
 */
export function normalizeBase(base) {
	const trimmed = base.replace(/\/+$/, '');
	if (!trimmed || trimmed === '/') return '';
	return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

/**
 * @param {{ origin: string; base: string; scopes: readonly string[] }} options
 * @returns {import('@atproto/oauth-client-browser').OAuthClientMetadataInput}
 */
export function buildClientMetadata({ origin, base, scopes }) {
	const url = `${normalizeOrigin(origin)}${normalizeBase(base)}`;
	return {
		client_id: `${url}/oauth-client-metadata.json`,
		client_name: 'gamestack',
		client_uri: `${url}/`,
		redirect_uris: [`${url}/`],
		response_types: ['code'],
		grant_types: ['authorization_code', 'refresh_token'],
		token_endpoint_auth_method: 'none',
		application_type: 'web',
		dpop_bound_access_tokens: true,
		scope: scopes.join(' '),
	};
}
