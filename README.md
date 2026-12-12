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
| `js/panel.js` | Test panel (tap a title five times) |
| `js/vendor/chess.js` | Chess rules library by Jeff Hlywa (BSD licence, see `chess.LICENSE`) |

## Check your changes
`node tests/levels.test.js` confirms every level can still be won.

## Not built yet
Accounts and advertising are still pending.

## Play a friend online

Open the Netlify site and choose **Play → Play a friend online**. Create a room and share its invite link or room code. A tab can reconnect after refresh from the room lobby. Rooms expire after 24 hours without a move or a player joining.

The Netlify build installs the dependency in `package.json` and publishes the room function in `netlify/functions`. Room state is stored in Netlify Blobs. Online play needs the hosted site or Netlify Dev. Opening `index.html` directly still works for offline modes. The host can choose a time control before creating a room. Timed matches start after White’s first legal move. Online rooms use no accounts.
