// Data access for gamestack: game records and play-log records, stored in
// the user's personal gamestack space (see space.svelte.ts). All state is
// a function of the play log; games carry derived scheduler data.

import {
	asAtUriString,
	asDatetimeString,
	asUnknown$TypedObject,
	type BlobRef,
} from '@atproto/lex';
import type { SpaceClient } from '@atproto/lex-space';
import type spaceSchema from '#lexicons/dev/zicklag/gamestack/space.js';
import {
	game as gameSchema,
	log as logNs,
} from '#lexicons/dev/zicklag/gamestack.js';
import type { PlayRecord } from '#lib/gamestack/types.ts';

export const GAME_COLLECTION = gameSchema.$type;
export const PLAY_COLLECTION = logNs.play.$type;

// ---------------------------------------------------------------------------
// Games

/** List the user's games, unsorted. */
export async function listGames(space: SpaceClient<typeof spaceSchema>) {
	return space.list(GAME_COLLECTION);
}

export async function getGame(
	space: SpaceClient<typeof spaceSchema>,
	rkey: string,
) {
	return space.get(GAME_COLLECTION, { rkey });
}

export async function createGame(
	space: SpaceClient<typeof spaceSchema>,
	data: { name: string; image?: BlobRef },
) {
	return space.create(gameSchema.$build(data), { validate: false });
}

export async function putGame(
	space: SpaceClient<typeof spaceSchema>,
	rkey: string,
	data: {
		name: string;
		image?: BlobRef;
		dueDate?: string;
		schedulerData?: unknown;
	},
) {
	return space.put(
		gameSchema.$build({
			...data,
			dueDate: data.dueDate ? asDatetimeString(data.dueDate) : undefined,
			schedulerData: data.schedulerData
				? asUnknown$TypedObject(
						data.schedulerData as { readonly $type: string },
					)
				: undefined,
		}),
		// The schedulerData payload is opaque (ts-fsrs card with floats, which
		// lexicon primitives cannot express): skip PDS-side lexicon validation.
		{ rkey, validate: false },
	);
}

export async function deleteGame(
	space: SpaceClient<typeof spaceSchema>,
	rkey: string,
) {
	return space.delete(GAME_COLLECTION, { rkey });
}

// ---------------------------------------------------------------------------
// Play log

/** List all of the user's play-log entries, unsorted. */
export function listPlays(space: SpaceClient<typeof spaceSchema>) {
	return space.listAll(PLAY_COLLECTION);
}

export async function createPlay(
	space: SpaceClient<typeof spaceSchema>,
	data: { game: string; playedAt: string; rating: number },
) {
	return space.create(
		logNs.play.$build({
			game: asAtUriString(data.game),
			playedAt: asDatetimeString(data.playedAt),
			rating: data.rating,
		}),
	);
}

export async function putPlay(
	space: SpaceClient<typeof spaceSchema>,
	rkey: string,
	data: { game: string; playedAt: string; rating: number },
) {
	return space.put(
		logNs.play.$build({
			game: asAtUriString(data.game),
			playedAt: asDatetimeString(data.playedAt),
			rating: data.rating,
		}),
		{ rkey },
	);
}

export async function deletePlay(
	space: SpaceClient<typeof spaceSchema>,
	rkey: string,
) {
	return space.delete(PLAY_COLLECTION, { rkey });
}

/** Delete every play-log entry for one game (cascade from deleteGame). */
export async function deletePlaysForGame(
	space: SpaceClient<typeof spaceSchema>,
	plays: { rkey: string; value: PlayRecord }[],
	gameUri: string,
) {
	return space.applyWrites((op) =>
		plays
			.filter((p) => p.value.game === gameUri)
			.map((p) => op.delete(PLAY_COLLECTION, { rkey: p.rkey })),
	);
}
