# @atproto/lex v0.x type notes (gamestack)

Tricks demystified while wiring the game/play-log data layer. Everything here
was verified against the installed versions (`@atproto/lex` 0.7.x / client
0.10.1, `@atproto/lex-space` 0.1.0, `@atproto/lex-schema` 0.4.0,
`@atproto/syntax` 0.8.0, `@sveltejs/kit` 3.5.0) — re-check if deps bump.

## Branded string types everywhere

Lexicon schemas don't use plain `string` for formatted fields. Generated
`.defs.ts` files carry branded/template-literal types:

- `DatetimeString` — `` `${string}-...T...Z` `` or offset form
- `AtUriString` — public or `at:space/...` forms
- `RecordKeyString` — `string & {}` (any rkey)
- `TidString` — plain `string` alias (not branded!), used by `tid`-keyed records

Source: `@atproto/syntax` (`aturi_validation.d.ts`, `datetime.d.ts`,
`tid.d.ts`, `recordkey.d.ts`), re-exported from `@atproto/lex`.

**Practical rule:** the last hop into a schema-typed call must be a branded
type. Coerce with the `as*String` helpers from `@atproto/lex`
(`asDatetimeString`, `asAtUriString`, …) at the boundary where app code
builds record values — e.g. after `new Date(...).toISOString()`.
`currentDatetimeString()` gives a correctly-typed "now" directly.

## Record keys: rkey is optional for `tid`/`any` keys

`RecordKeyOptions<T, AlsoOptionalWhenRecordKeyIs>` (in
`@atproto/lex-rpc/dist/record-key.d.ts`):

```ts
T['key'] extends `literal:${string}` | AlsoOptionalWhenRecordKeyIs
  ? { rkey?: InferRecordKey<T> }
  : { rkey: InferRecordKey<T> }
```

`SpaceClient.CreateOptions` passes `'tid' | 'any'` as the second param, so for
tid-keyed collections `space.create($build(rec))` works **one-arg**; rkey is
optional (server assigns a TID). `rkey` (the type) is `InferRecordKey<T>` →
`RecordKeyValue<'tid'>` → `TidString` → plain `string`. So a plain string rkey
is fine — if the error complains about rkey, look elsewhere (e.g. wrong
collection constant, not branding).

## `SpaceClient` must be parameterized with the concrete space schema

`class SpaceClient<S extends Space = Space>` — the default generic is
unconstrained, so `SpaceClient` (bare) erases collection typing and
`space.create/put/delete/list` fall back to weak overloads that reject
`$build` output. Always pass the real schema:

```ts
import spaceSchema from '#lexicons/dev/zicklag/gamestack/space.js';
function f(space: SpaceClient<typeof spaceSchema>) { ... }
```

## Collection constants must keep their literal type

`gameSchema.$type` is the literal `'dev.zicklag.gamestack.game'`. `space.list`
takes `const C extends SpaceCollection<S>`, so a `const`-typed (`as const` or
direct `$type` reference) argument is required — a `string`-typed
"collection" constant widens to `string` and fails
(`Argument of type 'string' is not assignable to parameter of type
'"dev.zicklag.gamestack.game" | ...'`). Copy-paste bugs (using the game
constant for the play collection) surface exactly here.

## Build records with `$build`, create with one arg

`gameSchema.$build({...})` returns a properly `$type`-tagged record value;
`InferInput<typeof gameSchema>`/`$build` output is exactly what
`space.create/put` accept. `ReturnType<typeof gameSchema.$build>['$type']`
is the literal nsid — verified, matches `SpaceCollection<S>`.

## list/listAll output item shape

`space.list` returns `{ records: ListRecordItem<Infer<T>>[] }` (note: field
is **`records`**, items are `ListRecordItem`, not `{items}`), and

```ts
type ListRecordItem<Value extends LexMap> = Omit<ListedRecord, 'value'> &
	(
		| { valid: true; value: Value }
		| { valid: false; value?: LexMap; error: LexValidationError }
	);
```

so item values need a `valid` check before use:
`records.filter(r => r.valid && r.value.game === uri)`. `listAll` is an
`AsyncGenerator` of the same items (no `records` wrapper).

## ts-fsrs v6 typing quirks

- `DefaultScheduler()` is async; cache the instance.
- `scheduler.newCard({ now, cardId })` — `cardId` can be string or number;
  runtime probes confirmed string works; serialize `String(card.cardId)`.
- Card type: `stabilityFast`, `stability`, `difficulty` are `number`;
  `dueAt`/`lastReviewAt` are `Date`; `lastReviewAt` is `null` for a new card.
- The serialized lexicon card (`scheduler.tsFsrsV6.card`) expects
  `DatetimeString` for `dueAt`/`lastReviewAt` and a **nullable**
  `lastReviewAt` (declared with top-level `"nullable": ["lastReviewAt"]` in
  the lexicon — inline `"nullable": true` on a property is NOT how goat/lex
  build model it; the object-level list is).
- Don't reconstruct the FSRSCard return type via conditional inference
  (`Awaited<ReturnType<...>> extends { newCard(...): infer C }`) — it infers
  a narrower type missing `stabilityFast` in some paths. Extract via
  `Parameters`/`ReturnType` of the method on a concrete scheduler instance
  type, or type the intermediate as the union of what serialization reads.

## XRPC call shapes

- `client.xrpc(nsSchema, { params | body })` — not `client.call(...)`.
- `com.atproto.repo.uploadBlob`: `body: new Blob([bytes], { type: mimeType })`
  → response `body.blob` is a `BlobRef` (typed: `l.BlobRef` from
  `@atproto/lex`; not `Blob`). No separate `encoding` option — the Blob's
  `type` is used.
- `com.atproto.sync.getBlob`: raw bytes in `body` (Uint8Array), content type
  from `headers.get('content-type')`.

## SvelteKit package-imports → tsconfig pitfall

Kit's `sync` maps `#aliases` from package.json `"imports"` into TS `paths`
only after the dev server/build has loaded the vite plugin config; a bare
`svelte-kit sync` run can leave `node_modules/$app/tsconfig.json` with stale
(older-style) `#lib`-style paths and new aliases unresolved. If `pnpm run
check` reports can't-find-module for `#lexicons/...`, run `pnpm run prepare`
(vite build) or start the dev server once, then re-run checks. `tsconfig.json`
here extends `$app/tsconfig`, which is generated.

## OAuth: loopback client scope must live in the client_id

The PDS (rivet-pds uses `@atproto/oauth-provider` 0.15.x) re-derives loopback
client metadata from the **client_id string alone** — a `scope` override on
the metadata object passed to `BrowserOAuthClient` is never seen by the
authorization server, and `signIn(handle, { scope })` requests that validate
against the derived metadata fail with `invalid_scope`.

Fix: encode the scope inside the client_id itself:

```ts
const clientId = buildLoopbackClientId({ hostname, port, pathname });
const scopedClientId = `${clientId}&scope=${encodeURIComponent(SCOPE)}`;
const metadata = atprotoLoopbackClientMetadata(scopedClientId);
```

`parseAtprotoLoopbackClientId` picks the `scope` query param (default
`atproto`) up and carries it through `buildMetadataInternal`. Verified
against the provider's validation stack (`@atproto/oauth-types` 0.6.3).
Note the PDS caches loopback clients (~600s TTL, `ClientManager`) — after
changing the scope, stale metadata from earlier attempts may persist until
PDS restart or TTL expiry; a changed client_id string caches separately.

Also: `signIn`-time scope (`atproto space:<nsid>?authority=self&manage=create`)
must be a subset of what the client_id declares. The space-scope grammar is
`space:<space-type-nsid>?authority=self[&manage=create]`; `manage=create`
allows first-run space creation under the user's own DID.
