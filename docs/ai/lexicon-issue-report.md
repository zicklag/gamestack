# Lexicon issue report: floats rejected in space record writes

**Date:** 2026-12-06
**Scope:** gamestack (`/home/zicklag/git/zicklag/gamestack`), PDS `pds.ktech.studio`

## Symptom

Saving a play record fails server-side with:

```
{"error":"InvalidRequest","message":"Expected one of null, boolean, integer,
string, cid, bytes, array or object value type (got 0.1104)
at $.record.schedulerData.data.stability"}
```

The value `0.1104` is a ts-fsrs card field (`stability`), serialized inside
`dev.zicklag.gamestack.scheduler.tsFsrsV6.card#card` under the game record's
opaque `schedulerData` union payload.

## Root cause (verified against the running PDS image)

The PDS (`pds.ktech.studio`, Docker image
`ghcr.io/bluesky-social/atproto:pds-spaces-alpha`, version string
`0.4.6000` in `/xrpc/_health`) rejects the write in its **XRPC request-body
parser**, before the endpoint handler runs:

1. `com.atproto.space.putRecord` declares its input as
   `record: <lexicon "unknown">` (codegen: `l.lexMap()`).
2. `xrpc-server` (`dist/util.js`, `parseXrpcInput`) **always** runs
   `input.schema.parse(lexBody)` on the parsed JSON body — there is no
   conditional skip.
3. `LexMapSchema.validateInContext` recursively validates every nested value
   through `LexValueSchema`: allowed types are null, boolean, **integer**,
   string, cid, bytes, array, object. Non-integer numbers (floats) are not
   lexicon values.
4. So any space record containing a raw float fails at parse time — the
   `validate` tri-state (`validate: false`) is **never consulted** at this
   stage; it only affects the later record-schema check in
   `pds/dist/repo/prepare.js` (`validateRecord`), which would have been a
   no-op anyway (custom lexicons are not bundled; unknown NSIDs return
   `'unknown'` unless `validate: true`).

Relevant image internals:

- `lexicons/com/atproto/space/putRecord.defs.js` — `record: l.lexMap()`
- `@atproto/xrpc-server/dist/util.js` — `input.schema.parse(lexBody)`
- `@atproto/lex-schema/dist/schema/lex-map.js` — recursive `lexValue()` check,
  `EXPECTED_TYPES` list without floats
- `@atproto/lex-data/dist/lex.js` — `isLexScalar()`: number is valid only when
  `Number.isInteger(value)`

## Why the app-side lexicon can't fix it

Codegen maps lexicon `"unknown"` to `l.lexMap()` on both ends. There is no
lexicon primitive or codegen escape hatch that lets a nested value be a raw
float: `lexValue`/`lexMap` enforce the same integer-only rule. Client-side
validation is already permissive (the app's game schema passes the opaque
payload); only the server-side body check blocks.

## Fix decision

Serialize the ts-fsrs card as a **JSON string** inside the opaque payload:

- Lexicon: `schedulerData` = `{ $type: card, data: string }` (the string is the
  JSON-encoded ts-fsrs card).
- App: `serializeCard()` stringifies the card; deserialization parses it back
  before handing it to ts-fsrs.

A JSON string is a valid lexicon value, so it passes the PDS body parser
regardless of content. `validate: false` on the game writes can then be
dropped (kept only if further schema drift is discovered).

## Upstream note

Arguably a bug in `pds-spaces-alpha`: `validate: false` is supposed to skip
record validation (`createRecord`/`putRecord` `validate` param docs: "Tri-state
server-side validation"), but the body-level `lexMap` check makes raw floats
un-writable no matter the flag. Worth filing/reporting to
`bluesky-social/atproto` (spaces alpha work) — future readers should check
whether a newer `pds-spaces-alpha` (current pull digest as of 2026-12: image
built 2026-11-24) has changed `record: lexMap` before relying on the
string-encoding workaround.
