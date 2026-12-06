# TODO

## Drop `validate: false` on game writes (currently a no-op)

`createGame`/`putGame` in `src/lib/gamestack/data.ts` pass `validate: false`,
but that is NOT sufficient: the float rejection happens in the PDS's
xrpc-server request-body check, before the handler ever sees `validate`.
`com.atproto.space.putRecord` declares `record: lexMap` and the body parser
(`xrpc-server/dist/util.js`) deep-validates every nested value as a lexicon
value — non-integer floats are not lexicon values, so
`$.record.schedulerData.data.stability` (e.g. `0.1104`) fails no matter what.

Fix options:

- ~~Encode ts-fsrs floats differently~~ DONE: `schedulerData.data` now holds
  the whole ts-fsrs card as a JSON string (valid lexicon value, passes the
  body parser). App-side: `scheduler.ts` `serializeCard`/`deserializeCard`.
- Keep or drop `validate: false` on the game writes: the record-lexicon
  lookup on the PDS treats custom NSIDs as 'unknown' either way, so the flag
  is currently a no-op; drop it when convenient.

# TODO
