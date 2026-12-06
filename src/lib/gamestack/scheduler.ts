// Spaced-repetition scheduling: derive a game's scheduler state by replaying
// its play log through ts-fsrs v6 (FSRS-7, DefaultScheduler).
//
// The play log is the source of truth. Every mutation to a game's play log
// (a new play, an edit, a delete) triggers a full replay of that game's
// entries, which is cheap: replaying N plays is N in-memory `review()` calls.
// The rebuilt card is serialized into the game record's `schedulerData` and
// `dueDate` fields; those are derived caches, never loaded back as state.

import {
	DefaultScheduler,
	type DefaultSchedulerCard as TsFsrsCard,
} from 'ts-fsrs';
import type { Card as TsFsrsV6Card } from '#lexicons/dev/zicklag/gamestack/scheduler/tsFsrsV6/card.js';

export type PlayEntry = {
	/** ts-fsrs Rating: 1 = Again, 2 = Hard, 3 = Good, 4 = Easy. */
	rating: 1 | 2 | 3 | 4;
	/** When the game was played. */
	playedAt: Date;
};

// The card payload is opaque to the schema: a single `data` field holding
// the JSON-encoded ts-fsrs card, with the $type NSID identifying the shape.
export type SerializedCard = TsFsrsV6Card;

/** The result of serializing a replayed card; null means never played. */
export type SerializedResult = {
	schedulerData: SerializedCard;
	dueDate: string;
} | null;

/** A replayed ts-fsrs FSRS-7 card, straight from the scheduler. */
export type ReplayedCard = TsFsrsCard<'FSRS-7'> | null;

type Scheduler = Awaited<ReturnType<typeof DefaultScheduler<'FSRS-7'>>>;

// Application-wide scheduler preset: FSRS-7 defaults. Replaying the whole
// log from the start makes past config changes irrelevant: state is a pure
// function of the current play log.
let scheduler: Scheduler | null = null;

async function getScheduler() {
	scheduler ??= await DefaultScheduler();
	return scheduler;
}

/**
 * Replay a game's play log in chronological order and return the final
 * card state. The passed entries are sorted; caller order does not matter.
 * Returns null when the game has never been played.
 */
export async function replayLog(
	entries: PlayEntry[],
	cardId: string,
): Promise<ReplayedCard> {
	const s = await getScheduler();
	let card = null as ReplayedCard;
	for (const entry of [...entries].sort(
		(a, b) => a.playedAt.getTime() - b.playedAt.getTime(),
	)) {
		card ??= s.newCard({ now: entry.playedAt, cardId });
		card = s.review({
			card,
			grade: entry.rating as 1 | 2 | 3 | 4,
			now: entry.playedAt,
		}).card;
	}
	return card;
}

/**
 * Serialize a replayed (or null, for no plays) card into the shape the
 * `dev.zicklag.gamestack.scheduler.tsFsrsV6.card` lexicon record expects.
 * The ts-fsrs card is a black box: its internals include non-integer
 * floats, which the PDS rejects (lexicon values disallow raw floats), so
 * the whole card is JSON-encoded to a string; parsed back by
 * {@link deserializeCard}.
 */
export function serializeCard(card: ReplayedCard): SerializedResult {
	if (!card) return null;
	const data = JSON.stringify(card, (_k, v) =>
		v instanceof Date ? v.toISOString() : v,
	);
	return {
		dueDate: card.dueAt.toISOString(),
		schedulerData: {
			$type: 'dev.zicklag.gamestack.scheduler.tsFsrsV6.card#card',
			data,
		},
	};
}

/**
 * Parse a schedulerData payload written by {@link serializeCard} back into
 * the ts-fsrs card shape (dates restored to `Date`). Returns null when
 * missing or not a card payload (e.g. an older incompatibly-shaped record).
 */
export function deserializeCard(schedulerData: unknown): ReplayedCard {
	if (
		typeof schedulerData !== 'object' ||
		schedulerData === null ||
		!('$type' in schedulerData) ||
		schedulerData.$type !== 'dev.zicklag.gamestack.scheduler.tsFsrsV6.card#card'
	) {
		return null;
	}
	if (!('data' in schedulerData)) return null;
	const { data } = schedulerData;
	if (typeof data !== 'string') return null;
	try {
		const card: unknown = JSON.parse(data, (_k, v) =>
			DATE_FIELDS[_k] ? new Date(v) : v,
		);
		return card as ReplayedCard;
	} catch {
		return null;
	}
}

/** ts-fsrs card fields carrying dates, restored to `Date` on read. */
const DATE_FIELDS: Record<string, true> = { dueAt: true, lastReviewAt: true };
