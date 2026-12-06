// OAuth client metadata for the app deployed at `origin + base`. The same
// object is passed to BrowserOAuthClient and (via
// scripts/generate-oauth-metadata.mjs) written to the client_id URL, so the
// browser and the authorization server always see identical metadata.

/**
 * @param {{ origin: string; base: string; scopes: readonly string[] }} options
 * @returns {import('@atproto/oauth-client-browser').OAuthClientMetadataInput}
 */
export function buildClientMetadata({ origin, base, scopes }) {
	const url = `${origin}${base}`;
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
