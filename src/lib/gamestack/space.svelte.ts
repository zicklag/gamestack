// Space bootstrap: ensure the user has a `dev.zicklag.gamestack.space` space
// with the `personal` skey, and expose a `SpaceClient` for the app's data.
//
// The space is created lazily, on first login, under the user's own DID with
// the `com.atproto.personalspace.policy` baseline policy (their PDS is the
// space host). OAuth access is requested through the
// `space:dev.zicklag.gamestack.space` scope (see session.startLogin).

import { type Client, isSpaceRefString } from '@atproto/lex';
import {
	listSpaces,
	personalspace,
	SpaceClient,
	type SpaceRefString,
} from '@atproto/lex-space';
import spaceSchema from '#lexicons/dev/zicklag/gamestack/space.js';

export const SPACE_TYPE = spaceSchema.$spaceType;
export const PERSONAL_SKEY = 'personal';

/**
 * The user's personal gamestack space: created if it does not exist yet.
 * Keep one instance per login; a `SpaceClient` holds its own credential
 * cache and renews it as needed.
 */
export async function ensurePersonalSpace(client: Client) {
	const did = client.did;
	if (!did) throw new Error('Not signed in');

	const spaceUri = `at:space/${did}/${SPACE_TYPE}/${PERSONAL_SKEY}`;
	if (!isSpaceRefString(spaceUri)) throw new Error('Invalid space URI');
	const existing = await listExisting(client, spaceUri);
	if (existing) return existing;

	return SpaceClient.createSpace(client.agent, spaceSchema, {
		skey: PERSONAL_SKEY,
		policy: personalspace.policy.$build({}),
	});
}

async function listExisting(client: Client, spaceUri: SpaceRefString & string) {
	// listSpaces derives its required grant from the filters: without
	// `spaceDid` it demands `authority=*`, which our `authority=self`
	// scope does not cover. Filtering on our own DID matches the scope.
	const { spaces } = await client.call(listSpaces, {
		spaceDid: client.did,
		spaceType: SPACE_TYPE,
	});
	const mine = spaces?.find((s: { space: string }) => s.space === spaceUri);
	if (!mine) return null;
	return SpaceClient.openSpace(spaceSchema, spaceUri, {
		agent: client.agent,
	});
}
