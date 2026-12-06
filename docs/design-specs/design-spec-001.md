# Design Spec 001

## Synopsis

We're making "gamestack" a tiny app that is designed to help you remember the rules to all the board games you want to play!

The way it goes about this is very simple:

1. You add a board game to your collection.

- It only needs a name, but you can add a photo for more fun.

2. You log when you play that game, and how well you ( or your whole family! ) remembered the rules for the game this time around.
3. Game stack will show you a sorted list of all your games, ordered by using the [ts-fsrs] library's spaced repetition algorithm.

[ts-fsrs]: https://github.com/open-spaced-repetition/ts-fsrs

## UX

### Home Page & Easy Play Game Button

- The home page will primarily be a sorted list of your games.
- The list will have a play icon button to the right of each game that will show a simple modal asking how easy it was to remember the rules and showing a button for every option, and which can be dismissed with escape / clicking outside the model.
  - Clicking the button will record a new play of the game at the current time and date with the recorded difficulty.

### Play Log

In the header navbar there will be a "Play Log" link, which links to a page that allows you to view / edit the play log.

The play log has an entry for every game you play, the time it was played, and how easy it was at the time to remember the rules.

The Play log will be a simple list, with each item showing the game, date, and difficulty level.

Each item will have an edit and delete button on it. Delete requires a confirmation dialog. Edit shows an edit dialog.

At the top there is also a button to add a new log entry, which shows the edit dialog for a new log entry and lets you save it with any date for any existing game.

### Game Page

If you click on a game's name in the list on the home page it will bring you to the game's page.

This will show you the name and image of the game in your library. You can edit the name and image on this page by clicking the edit button next to the name, or by clicking on the image. Hovering over the image shows the little picture icon and allows you to select a new image.

Under the name and picture there is a play lot, using the same list / edit components as the main play log page, but the list is filtered to log entries for the particular game being viewed.

Clicking the new log entry button on this page will make sure to set the default value of the game field in the log entry editor dialog to the game for the page we are on.

### New Game Button

The header will contain a "+ New Game" button that will bring you to a page where you can set the name and image of a game and save it to add it to to your game library.

## Technical Details

All data will be stored on ATProto in ATProto spaces. Spaces are very new and in Beta, do your research if you need to to get a grip on things. You might be able to find some agent guidance specificially for spaces.

### Lexicons

We will need a couple original lexicon definitions for this app. Lexicons will be namespaced under `dev.zicklag.gamestack`.

We'll need `dev.zicklag.gamestack.game`, which will be a game in your game library. That's what will contain the name and image for the game.

We'll need `dev.zicklag.gamestack.log.play` which will will have one record for every time you play a game. It will need to contain an at URI linking to the game that was played, the selection of the difficulty in remembering the rules, and the date that the game was played.

The `dev.zicklag.gamestack.game` record will also need a `schedulerData` field which will be an open union that will contain data used to schedule when to play that game again.

Since we're using ts-fsrs for scheduling we'll also create a lexicon for the tsfsrs scheduling data, and that's the lexicon we'll use for the `schedulerData` field: `dev.zicklag.gamestack.scheduler.tsFsrsV6.card`.

Finally, `gamestack.game` will have a `dueDate` which the scheduler will compute and update along with `schedulerData` every time we play the game.

So playing a game will result in a new `gamestack.log.play` entry, and then an update to the `gamestack.game` due date and scheduler data.

#### Spaces

For now, to keep things simple all of these records will be put into a `dev.zicklag.gamestack.space` space, with an `skey` of `personal`. So these will all just be private personal logs and game library, but maybe we'll let you share your games with other people later.

## Agent's Questions

These are the questions that the agent had after reading the above proposal. The human answers to them are below:

1. **Rating scale** — Does the play-modal's four-option difficulty map 1:1 onto ts-fsrs `Rating` (`Again` / `Hard` / `Good` / `Easy`), and do we label the buttons with the raw rating terms or game-flavored wording?
2. **Recompute policy** — Play-log entries can be edited (date / difficulty) or deleted, which invalidates the game's `schedulerData` and `dueDate`. Should the play log be the single source of truth, with scheduler state rebuilt after every edit/delete by replaying that game's log through ts-fsrs? Related: ts-fsrs v6 returns both a card and a per-review log (`revlog`) from every review; do we persist revlogs as their own space records, or treat them as derived data reproducible from the play log?
3. **Home list ordering** — "Ordered by the algorithm" is read as sorting by `dueDate` ascending. Where do never-played games (no `schedulerData` / `dueDate` yet) go, and does that make `schedulerData` / `dueDate` optional fields on the game record?
4. **ts-fsrs version** — Which library version do we pin? v6 changes the serialized card shape (`dueAt`, `lastReviewAt`, `scheduleStatus`, fractional days), and the scheduler-data lexicon's fields must match the pinned version, suggesting a versioned NSID.
5. **Card ID** — ts-fsrs v6 cards carry an application-defined `cardId`. OK to derive it from the game's rkey?
6. **Game rkey scheme** — Slug of the game name (readable URIs, breaks on rename) or TID?
7. **Game image / blobs** — Image is a record blob; `com.atproto.repo.uploadBlob` is not yet in the codegen install list. When an image is replaced or a game deleted, do we clean up old blobs or leave GC to the PDS?
8. **Space key** — Should the space lexicon hard-code the `personal` skey (literal key type), or leave the key open since other shareable gamestack spaces may come later?
9. **Lexicon publishing** — Publishing writes lexicon records to your ATProto account; should I leave that to you?
10. **Game deletion** — The UX has edit/play for games but no delete. Should deleting a game (with confirmation) also delete its play-log entries?
11. **Auth gating** — Currently the home page renders a guest view. Make the home page a descriptive landing page for logged-out visitors and redirect every other page to `/login` when signed out?
12. **Space bootstrap** — On first login, the app should ensure a `personal` gamestack space exists, creating one with `com.atproto.personalspace.policy` under the user's own DID if missing. That requires requesting `manage=create` in the OAuth space scope — acceptable?

### Human Answers

1. For the difficulty scale we can just use ts-fsrs's ratings unchanged: Again/Hard/Good/Easy.
2. The play log records should be the pure source of truth for the card's actual scheduler state. If the play log is manually edited, we can reconstruct the card's scheduler state by re-playing all of the entries in the play log for the particular game.
3. The home list is sorted by due date. We could have a sidebar on the home page with a random sort of games that haven't been played yet. This means that due date should and `schedulerData` should not be required.
4. We should pin v6 of ts-fsrs for now and use `dev.zicklag.gamestack.scheduler.tsFsrsV6.card` for the scheduler data lexicon, including the version numbers in the NSID.
5. We can use the game's rkey for the ts-fsrs card ID.
6. We should use TIDs for the game rkeys.
7. We will need to add `com.atproto.repo.uploadBlob` to our lexicons list for @atproto/lex. We don't need to worry about cleaning up old blobs because that is part of PDS blob handling automatically.
8. We do not want to have the `dev.zicklag.gamestack.space` lexicon force the `skey` to be `personal`, because we might have other gamestack spaces that can be shared with other people moving forward.
9. Do not publish lexicons, I'll do that.
10. We should allow deleting a game from the game's page ( with confirmation dialog ). The confirmation dialog should clarify that all of the game's play log entries will also be deleted.
11. The home page, when not logged in should show a nice page explaining what the app is and how it works in a informative, nice, marketing page style, that isn't too pitch-y and sticks mostly to cleanly telling you what to expect from the app. All the other pages can redirect to login if you aren't logged in.
12. We will create the space for storing the records if it doesn't esist after logging in, so we will need to request permission to create spaces of type `dev.zicklag.gamestack.space`.
