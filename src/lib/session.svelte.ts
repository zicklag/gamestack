// ATProto session singleton (Svelte 5 runes live in `.svelte.ts`).
//
// OAuth is delegated to @atproto/oauth-client-browser (PKCE, DPoP, PAR,
// refresh, IndexedDB state/session stores, and cross-tab sync are all the
// library's business). This store mirrors the resulting session into runes
// state for the UI, resolves the display profile through the DPoP-bound
// session fetch, and exposes authedFetch for app data calls.
//
// Development (loopback host): loopback client (metadata pinned to the root
// path — the ATProto loopback client_id spec allows no other path, so the
// authorization redirect always comes back to "/"; the home page then
// forwards signed-in users to /games). Anywhere else (GitHub Pages): a
// discoverable client whose client_id is the metadata document generated
// into the build at scripts/generate-oauth-metadata.mjs, from the same
// builder and scope list used here.

import {
	type AccountAgent,
	Client,
	getBlobCidString,
	xrpc,
} from '@atproto/lex';
import {
	atprotoLoopbackClientMetadata,
	BrowserOAuthClient,
	buildLoopbackClientId,
	type OAuthClientMetadataInput,
	type OAuthSession,
} from '@atproto/oauth-client-browser';
import * as app from '#lexicons/app.js';
import * as com from '#lexicons/com.js';
import { buildClientMetadata } from '#lib/oauth-metadata.js';
import scopes from '#lib/oauth-scopes.json';

export interface Profile {
	did: string;
	handle: string;
	displayName?: string;
	avatarUrl?: string;
}

export type SessionStatus = 'loading' | 'loggedOut' | 'loggedIn';

// com.atproto.identity.resolveHandle XRPC service; the library's guide
// cautions that this leaks handle lookups to Bluesky — a self-hosted
// resolver or DoH-based resolution can replace it later
const HANDLE_RESOLVER = 'https://bsky.social';
const CALLBACK_PATH = '/';

// OAuth scopes: src/lib/oauth-scopes.json is the source of truth, shared with
// the deployed metadata generator. The space scope carries manage=create so
// the app can create the `personal` space on first login (see
// src/lib/gamestack/space.svelte.ts); blob:image/* covers uploads through
// com.atproto.repo.uploadBlob (see src/lib/gamestack/blob.ts).
const SPACE_SCOPE = scopes.join(' ');

// development loopback client: client_id built from this origin, metadata
// object expanded to the spec's hardcoded loopback shape; the redirect is
// pinned to the root path (loopback client_id allows no other), and the
// home page forwards signed-in users to /games
const LOOPBACK_CLIENT_METADATA = (): OAuthClientMetadataInput => {
	const clientId = buildLoopbackClientId({
		hostname: window.location.hostname,
		port: window.location.port,
		pathname: CALLBACK_PATH,
	});
	// The PDS resolves loopback clients by re-deriving their metadata from
	// the client_id alone (see @atproto/oauth-provider ClientManager +
	// loopbackMetadata), so the scope has to be declared inside the
	// client_id itself — overriding `scope` on the metadata object is not
	// seen by the authorization server.
	const scopedClientId = `${clientId}&scope=${encodeURIComponent(SPACE_SCOPE)}`;
	return atprotoLoopbackClientMetadata(scopedClientId);
};

// Hosted client: the authorization server fetches the client_id to read the
// metadata document, generated into the build at base/oauth-client-metadata
// .json from these same origin, base, and scopes. The redirect is the app
// root, which is also the OAuth callback path (see CALLBACK_PATH).
const HOSTED_CLIENT_METADATA = (): OAuthClientMetadataInput =>
	buildClientMetadata({
		origin: window.location.origin,
		base: __APP_BASE__,
		scopes,
	});

const LOOPBACK_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

class SessionStore {
	#inited = false;
	#client: BrowserOAuthClient | null = null;
	/** The library-owned OAuthSession: non-reactive (it holds tokens). */
	#session: OAuthSession | null = null;
	status = $state<SessionStatus>('loading');
	profile = $state<Profile | null>(null);

	/** Wire the client up once: restores a session or processes the OAuth
	 * callback redirect; idempotent per page load (call at app mount). */
	async init() {
		if (this.#inited) return;
		this.#inited = true;
		try {
			const client = this.#clientInstance();
			const result = await client.init();
			if (result) this.#adopt(result.session);
			else this.#clear();
		} catch (err) {
			// fixLocation throws while navigating localhost -> 127.0.0.1
			if (
				err instanceof Error &&
				err.message.startsWith('Redirecting to loopback IP')
			)
				return;
			console.error('gamestack session init failed:', err);
			this.#clear();
		}
	}

	/** Resolve the handle and send the browser to the authorization screen
	 * (full-page redirect; the promise never resolves on success). */
	async startLogin(handleInput: string) {
		const handle = handleInput.trim();
		if (!handle) throw new Error('Enter your Bluesky handle');
		await this.#clientInstance().signIn(handle, { scope: SPACE_SCOPE });
	}

	/** Sign out: drop the UI session immediately, then revoke best-effort. */
	async logout() {
		const s = this.#session;
		this.#clear();
		if (s) {
			try {
				await s.signOut();
			} catch {
				// revocation is best-effort; the local session is gone either way
			}
		}
	}

	/** Authenticated XRPC call against the user's PDS (DPoP-bound, with the
	 * library handling token refresh transparently). */
	async authedFetch(path: string, init?: RequestInit): Promise<Response> {
		const s = this.#session;
		if (!s) throw new Error('Not signed in');
		return s.fetchHandler(path.startsWith('/') ? path : `/${path}`, init);
	}

	#clientInstance(): BrowserOAuthClient {
		if (!this.#client) {
			this.#client = new BrowserOAuthClient({
				handleResolver: HANDLE_RESOLVER,
				clientMetadata: LOOPBACK_HOSTS.includes(window.location.hostname)
					? LOOPBACK_CLIENT_METADATA()
					: HOSTED_CLIENT_METADATA(),
				// session invalidation (revoked/expired refresh) -> UI out; the
				// library also relays this across tabs on its own
				onSessionDeleted: (sub) => {
					if (sub === this.#session?.did) this.#clear();
				},
			});
		}
		return this.#client;
	}

	#adopt(s: OAuthSession) {
		this.#session = s;
		this.status = 'loggedIn';
		this.#loadProfile();
	}

	#clear() {
		this.#session = null;
		this.profile = null;
		this.status = 'loggedOut';
	}

	/** Display profile via the user's PDS: repo handle + profile record. */
	#loadProfile() {
		const s = this.#session;
		if (!s) return;
		(async () => {
			const repo = await xrpc(
				this.#agent(),
				com.atproto.repo.describeRepo.main,
				{ params: { repo: s.did } },
			);
			const p: Profile = { did: s.did, handle: repo.body.handle || s.did };
			try {
				const records = await xrpc(
					this.#agent(),
					com.atproto.repo.listRecords.main,
					{
						params: {
							repo: s.did,
							collection: 'app.bsky.actor.profile',
							limit: 1,
						},
					},
				);
				const value = records.body.records?.[0]?.value;
				// `value` is LexValue-typed; narrow to the profile record before use
				if (app.bsky.actor.profile.$matches(value)) {
					if (value.displayName) p.displayName = value.displayName;
					// legacy profiles (pre-blob-ref) may carry the cid as a bare string
					const avatar = value.avatar
						? getBlobCidString(value.avatar)
						: undefined;
					if (avatar) {
						const blob = await xrpc(
							this.#agent(),
							com.atproto.sync.getBlob.main,
							{ params: { did: s.did, cid: avatar } },
						);
						p.avatarUrl = URL.createObjectURL(
							new Blob([blob.body], { type: blob.encoding ?? '' }),
						);
					}
				}
			} catch {
				// avatar/display name are decorative
			}
			if (this.#session === s) this.profile = p;
		})().catch(() => {
			// keep the did placeholder; retry on next mount
		});
	}

	/** An `Agent` for @atproto/lex XRPC calls, routed through the DPoP-bound
	 * OAuth session fetch (token refresh handled by the oauth client). */
	#agent(): AccountAgent {
		const s = this.#session;
		if (!s) throw new Error('Not signed in');
		return {
			did: s.did,
			fetchHandler: (path, init) => s.fetchHandler(path, init),
		};
	}

	/** A fresh `Client` (an authenticated `AccountAgent`) for app data
	 * calls: space writes, record CRUD, blob upload. Construct per use; the
	 * underlying OAuth session is shared and holds the live tokens. */
	client(): Client {
		const s = this.#session;
		if (!s) throw new Error('Not signed in');
		return new Client({
			did: s.did,
			fetchHandler: (path, init) => s.fetchHandler(path, init),
		});
	}
}

export const session = new SessionStore();
