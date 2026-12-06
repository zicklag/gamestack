// Shared data model types for gamestack views and data access, re-exported
// from the generated lexicon schemas so they can never drift from the records.

import type { BlobRef } from '@atproto/lex';
import type { Main as GameRecord } from '#lexicons/dev/zicklag/gamestack/game.js';
import type { Main as PlayLogRecord } from '#lexicons/dev/zicklag/gamestack/log/play.js';
import type { Card as TsFsrsV6Card } from '#lexicons/dev/zicklag/gamestack/scheduler/tsFsrsV6/card.js';

/** A `dev.zicklag.gamestack.game` record value. */
export type Game = GameRecord;

/** A `dev.zicklag.gamestack.log.play` record value. */
export type PlayRecord = PlayLogRecord;

export type { BlobRef, TsFsrsV6Card };
