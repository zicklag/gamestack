// Blob helpers for game records: uploading images and building object URLs
// for display.
//
// Game records live in the user's personal space repo, so their blobs must be
// read through com.atproto.space.getBlob (space-scoped), not
// com.atproto.sync.getBlob, which only serves the account's own repo blobs.

import type { Client } from '@atproto/lex';
import { getBlobCidString } from '@atproto/lex';
import type { SpaceClient } from '@atproto/lex-space';
import uploadBlobLex from '#lexicons/com/atproto/repo/uploadBlob.js';
import type spaceSchema from '#lexicons/dev/zicklag/gamestack/space.js';
import type { BlobRef } from '#lib/gamestack/types.ts';

/** Upload an image blob, returning the blob reference for a game record. */
export async function uploadImage(
	client: Client,
	bytes: BlobPart,
	mimeType: string,
): Promise<BlobRef> {
	const { body } = await client.xrpc(uploadBlobLex, {
		// Blob uploads always go to the account's own PDS repo, independent of
		// any space.
		body: new Blob([bytes], { type: mimeType }),
	});
	return body.blob;
}

/** Object URL for a game's stored image blob, fetched from its space repo. */
export async function imageUrl(
	space: SpaceClient<typeof spaceSchema>,
	blob: BlobRef,
): Promise<string> {
	const { body, headers } = await space.getBlob({
		repo: space.did,
		cid: getBlobCidString(blob),
	});
	const type = headers.get('content-type') || 'application/octet-stream';
	return URL.createObjectURL(new Blob([body], { type }));
}
