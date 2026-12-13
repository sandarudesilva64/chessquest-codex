# ChessQuest (working name)

A beginner chess adventure in plain HTML, CSS and JavaScript. No install or build step:
open `index.html` in a browser.

## What's in the game
- 14 adventure levels: every piece (with a moving demo), a team battle, check, checkmate, two medium battles and a final boss
- Stars for each level, and board colours unlocked by stars
- Three endless puzzle modes, checkmate practice, and a daily challenge with a local streak
- Full chess against the computer (easy, medium, hard), guided play, and two players on one device
- Match move history, a flip-board control, and PGN downloads
- Hints, take back, sounds, saved progress
- An unfinished full-board match is saved and can be resumed

## Files
| File | What it holds |
|---|---|
| `js/levels.js` | The adventure levels (edit these to change the game) |
| `js/rules.js` | Rules for the small 6x6 levels, and the solver |
| `js/puzzles.js` | Random puzzle generator |
| `js/demo.js` | "How it moves" animations |
| `js/saved.js` | The unfinished match |
| `js/mini.js` | Playing a small level |
| `js/chess-mode.js` | Playing on the full board |
| `js/ai.js` | The computer opponent |
| `js/screen.js` | Board and buttons |
| `js/home.js` | Home screen and level map |
| `js/progress.js` | Saved stars |
| `js/sound.js`, `js/art.js` | Sounds and pictures |
| `js/panel.js` | Test panel (tap a title five times; only when run on your own computer) |
| `js/vendor/chess.js` | Chess rules library by Jeff Hlywa (BSD licence, see `chess.LICENSE`) |
| `icons/`, `manifest.webmanifest` | App icon, link preview picture, and add-to-home-screen settings |

## Check your changes
`node tests/levels.test.js` confirms every level can still be won.

## Not built yet
Accounts and advertising are still pending.

## Play a friend online

Open the website and choose **Play → Play a friend online**. Create a room and share its invite link or room code. A tab can reconnect after refresh from the room lobby. Rooms expire after 24 hours without a move or a player joining.

## Hosting (Cloudflare Workers, free plan)
`wrangler.jsonc` describes the site. Cloudflare serves the pages, and `cloudflare/worker.mjs` answers `/api/rooms`, keeping rooms in a Durable Object. `.assetsignore` lists files that are not published.

- Run it locally: `npm install`, then `npm run dev`
- Publish by hand: `npm run deploy` (normally Cloudflare publishes on each push)

The host can choose a time control before creating a room. Timed matches start after White's first legal move. Online rooms use no accounts. Opening `index.html` directly still works for the offline modes.
