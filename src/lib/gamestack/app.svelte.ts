// Reactive application state for the gamestack UI. Components read and
// mutate exclusively through this store; it wraps the data layer (data.ts)
// and rebuilds each game's scheduler state (scheduler.ts) after every
// play-log mutation: the play log is the source of truth and scheduler
// fields on game records are derived caches.

import { type BlobRef, type Client, getBlobCidString } from '@atproto/lex';
import type { SpaceClient } from '@atproto/lex-space';
import type spaceSchema from '#lexicons/dev/zicklag/gamestack/space.js';
import { session } from '#lib/session.svelte.ts';
import { imageUrl, uploadImage } from './blob.ts';
import {
	createGame,
	createPlay,
	deleteGame,
	deletePlay,
	deletePlaysForGame,
	GAME_COLLECTION,
	listGames,
	listPlays,
	putGame,
	putPlay,
} from './data.ts';
import { replayLog, serializeCard } from './scheduler.ts';
import { ensurePersonalSpace } from './space.svelte.ts';
import type { Game, PlayRecord } from './types.ts';

/** ts-fsrs rating: 1 = Again, 2 = Hard, 3 = Good, 4 = Easy. */
export type Rating = 1 | 2 | 3 | 4;

export const RATINGS = [1, 2, 3, 4] as const;

/** Game-flavored labels for ts-fsrs ratings (per design clarification #1). */
export const RATING_LABELS: Record<Rating, string> = {
	1: 'Forgot the rules',
	2: 'Looked them up',
	3: 'Mostly remembered',
	4: 'Knew them all',
};

/** A game record with its record key and full at:// URI. */
export type GameItem = {
	rkey: string;
	value: Game;
	uri: string;
};

/** A game that has been played at least once (due date is guaranteed). */
export type DueGame = GameItem & { value: Game & { dueDate: string } };

/** One play-log entry: its record key and record value. */
export type PlayItem = {
	rkey: string;
	value: PlayRecord;
};

/** The last segment of an at:// URI: its record key. */
function rkeyOf(uri: string): string {
	return uri.split('/').pop() ?? '';
}

/** yyyy-mm-dd for `<input type="date">`, in local time. */
export function dateInputValue(date: Date): string {
	const m = String(date.getMonth() + 1).padStart(2, '0');
	const d = String(date.getDate()).padStart(2, '0');
	return `${date.getFullYear()}-${m}-${d}`;
}

/** Parse a yyyy-mm-dd `<input type="date">` value as local midday. */
export function parseDateInput(value: string): Date {
	return new Date(`${value}T12:00:00`);
}

type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

class AppStore {
	status = $state<LoadStatus>('idle');
	/** Last failed-mutation error, shown by the pages that trigger actions. */
	error = $state('');
	games = $state<GameItem[]>([]);
	plays = $state<PlayItem[]>([]);
	/** Random iteration order of never-played game rkeys (home sidebar). */
	unplayedOrder = $state<string[]>([]);
	/** Object URLs for game images, keyed by game rkey. */
	gameImageUrls = $state<Record<string, string>>({});
	/** True while a mutation + refresh round-trip is running. */
	busy = $state(false);

	#space: SpaceClient<typeof spaceSchema> | null = null;
	#loadedFor: string | null = null;

	/** Object URLs for game image blobs, keyed by blob CID. */
	#blobUrls = $state<Record<string, string>>({});

	/** Games with a due date (played before), sorted by due date ascending. */
	dueGames = $derived.by(() => {
		const due: DueGame[] = [];
		for (const game of this.games) {
			if (game.value.dueDate) due.push(game as DueGame);
		}
		return due.sort((a, b) => a.value.dueDate.localeCompare(b.value.dueDate));
	});

	/** Never-played games, in the stored random order (clarification #3). */
	unplayedGames = $derived.by(() => {
		const byRkey = new Map(this.games.map((g) => [g.rkey, g]));
		return this.unplayedOrder
			.map((rkey) => byRkey.get(rkey))
			.filter((g) => g !== undefined);
	});

	/** All plays, most recent first. */
	playsNewestFirst = $derived.by(() =>
		this.plays.toSorted((a, b) =>
			b.value.playedAt.localeCompare(a.value.playedAt),
		),
	);

	gameByRkey(rkey: string): GameItem | null {
		return this.games.find((g) => g.rkey === rkey) ?? null;
	}

	gameByUri(uri: string): GameItem | null {
		return this.games.find((g) => g.uri === uri) ?? null;
	}

	/** Display name of the game a play record points at. */
	gameNameOf(uri: string): string {
		return this.gameByUri(uri)?.value.name ?? uri;
	}

	/** Record key of the game a play record points at. */
	gameRkeyOf(uri: string): string {
		return rkeyOf(uri);
	}

	playsForGame(uri: string): PlayItem[] {
		return this.plays.filter((p) => p.value.game === uri);
	}

	/** Load the personal space, games, and play log once per login. */
	async load(force = false) {
		if (session.status !== 'loggedIn') return;
		let client: Client;
		try {
			client = session.client();
		} catch {
			return;
		}
		const did = client.did;
		if (!did) return;
		if (!force && this.#loadedFor === did) return;
		this.#loadedFor = did;
		this.status = 'loading';
		this.error = '';
		try {
			this.#space = await ensurePersonalSpace(client);
			this.#applyFetched(await this.#fetchAll());
			this.status = 'ready';
			void this.#loadImages();
		} catch (err) {
			this.#loadedFor = null;
			this.status = 'error';
			this.error = err instanceof Error ? err.message : String(err);
		}
	}

	/** Drop all state (on logout). */
	reset() {
		for (const url of Object.values(this.#blobUrls)) URL.revokeObjectURL(url);
		for (const url of Object.values(this.gameImageUrls)) {
			URL.revokeObjectURL(url);
		}
		this.#space = null;
		this.#loadedFor = null;
		this.#blobUrls = {};
		this.gameImageUrls = {};
		this.games = [];
		this.plays = [];
		this.unplayedOrder = [];
		this.status = 'idle';
		this.error = '';
		this.busy = false;
	}

	// --- actions ------------------------------------------------------------

	/** Log a new play of a game and rebuild its scheduler state. */
	async logPlay(gameUri: string, rating: Rating, playedAt: Date) {
		await this.#run(async () => {
			await createPlay(this.#requireSpace(), {
				game: gameUri,
				playedAt: playedAt.toISOString(),
				rating,
			});
			return gameUri;
		});
	}

	/** Edit an existing play entry, then rebuild its game's scheduler. */
	async editPlay(play: PlayItem, rating: Rating, playedAt: Date) {
		await this.#run(async () => {
			await putPlay(this.#requireSpace(), play.rkey, {
				game: play.value.game,
				playedAt: playedAt.toISOString(),
				rating,
			});
			return play.value.game;
		});
	}

	/** Delete a play entry, then rebuild its game's scheduler state. */
	async removePlay(play: PlayItem) {
		await this.#run(async () => {
			await deletePlay(this.#requireSpace(), play.rkey);
			return play.value.game;
		});
	}

	/** Add a game to the library; resolves to its record key. */
	async addGame(input: { name: string; imageFile?: File | null }) {
		let created = '';
		await this.#run(async () => {
			const image = input.imageFile
				? await this.#upload(input.imageFile)
				: undefined;
			const result = await createGame(this.#requireSpace(), {
				name: input.name,
				image,
			});
			created = rkeyOf(result.uri);
		});
		return created;
	}

	/** Update a game's name and/or image (scheduler fields are preserved). */
	async editGame(
		rkey: string,
		input: { name: string; imageFile?: File | null },
	) {
		await this.#run(async () => {
			const game = this.gameByRkey(rkey);
			if (!game) throw new Error('Game not found');
			const image = input.imageFile
				? await this.#upload(input.imageFile)
				: game.value.image;
			await putGame(this.#requireSpace(), rkey, {
				name: input.name,
				image,
				dueDate: game.value.dueDate,
				schedulerData: game.value.schedulerData,
			});
		});
	}

	/** Delete a game and cascade-delete all of its play-log entries. */
	async removeGame(rkey: string) {
		await this.#run(async () => {
			const space = this.#requireSpace();
			const game = this.gameByRkey(rkey);
			if (!game) return;
			await deletePlaysForGame(space, this.plays, game.uri);
			await deleteGame(space, rkey);
		});
	}

	// --- internals ----------------------------------------------------------

	#requireSpace(): SpaceClient<typeof spaceSchema> {
		const space = this.#space;
		if (!space) throw new Error('Not signed in');
		return space;
	}

	#upload(file: File) {
		return uploadImage(
			session.client(),
			file,
			file.type || 'application/octet-stream',
		);
	}

	/** Perform one mutation, then re-fetch games and plays, rebuild the
	 * affected game's scheduler state against the fresh log, and re-fetch
	 * again. Rebuild must come after the refetch: it replays the game's
	 * stored play log, which must include the mutation. Rethrows. */
	async #run<T>(fn: () => Promise<T>): Promise<T> {
		if (this.busy) throw new Error('Another action is still running');
		this.busy = true;
		this.error = '';
		try {
			const result = await fn();
			this.#applyFetched(await this.#fetchAll());
			if (typeof result === 'string') {
				await this.#rebuildGame(result);
				this.#applyFetched(await this.#fetchAll());
			}
			void this.#loadImages();
			return result;
		} catch (err) {
			this.error = err instanceof Error ? err.message : String(err);
			throw err;
		} finally {
			this.busy = false;
		}
	}

	/** Reconstruct a game's dueDate/schedulerData by replaying its full
	 * play log; an empty log clears both derived fields. */
	async #rebuildGame(gameUri: string) {
		const game = this.gameByUri(gameUri);
		if (!game) return;
		const plays = this.playsForGame(gameUri);
		const card = plays.length
			? await replayLog(
					plays.map((p) => ({
						rating: p.value.rating as Rating,
						playedAt: new Date(p.value.playedAt),
					})),
					game.rkey,
				)
			: null;
		const serialized = serializeCard(card);
		await putGame(this.#requireSpace(), game.rkey, {
			name: game.value.name,
			image: game.value.image,
			dueDate: serialized?.dueDate,
			schedulerData: serialized?.schedulerData,
		});
	}

	async #fetchAll(): Promise<{ games: GameItem[]; plays: PlayItem[] }> {
		const space = this.#requireSpace();
		const [gameList, playItems] = await Promise.all([
			listGames(space),
			(async () => {
				const items: PlayItem[] = [];
				// `await` accepts either a Promise or a bare AsyncGenerator
				const plays = await listPlays(space);
				for await (const item of plays) {
					if (item.valid) items.push({ rkey: item.rkey, value: item.value });
				}
				return items;
			})(),
		]);
		const games: GameItem[] = gameList.records.flatMap((record) =>
			record.valid
				? [
						{
							rkey: record.rkey,
							value: record.value,
							// Space-qualified record URI, as play records reference it:
							// at:space/{spaceDid}/{spaceType}/{skey}/{repoDid}/{collection}/{rkey}
							uri: `${space.uri}/${space.did}/${GAME_COLLECTION}/${record.rkey}`,
						},
					]
				: [],
		);
		return { games, plays: playItems };
	}

	#applyFetched(fetched: { games: GameItem[]; plays: PlayItem[] }) {
		this.games = fetched.games;
		this.plays = fetched.plays;
		const played = new Set<string>(fetched.plays.map((p) => p.value.game));
		const unplayed = fetched.games
			.filter((g) => !played.has(g.uri))
			.map((g) => g.rkey);
		// Fisher-Yates shuffle: random sidebar order per clarification #3
		for (let i = unplayed.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[unplayed[i], unplayed[j]] = [unplayed[j], unplayed[i]];
		}
		this.unplayedOrder = unplayed;
	}

	/** Fetch object URLs for game images not cached yet. */
	async #loadImages() {
		const space = this.#space;
		if (!space) return;
		for (const game of this.games) {
			const blob: BlobRef | undefined = game.value.image;
			if (!blob) continue;
			const cid = getBlobCidString(blob);
			if (this.#blobUrls[cid]) continue;
			try {
				const url = await imageUrl(space, blob);
				this.#blobUrls[cid] = url;
				this.gameImageUrls = { ...this.gameImageUrls, [game.rkey]: url };
			} catch {
				// image display is decorative; skip on failure
			}
		}
	}
}

export const app = new AppStore();
