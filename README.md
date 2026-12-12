# ChessQuest (working name)

A beginner chess adventure in plain HTML, CSS and JavaScript. No install or build step:
open `index.html` in a browser.

## Files
| File | What it holds |
|---|---|
| `js/levels.js` | Levels, drawn as text maps |
| `js/rules.js` | Movement, pawn behaviour, hints |
| `js/map.js` | Level map |
| `js/progress.js` | Saved progress and unlocking |
| `js/game.js` | Board, buttons, messages |
| `js/panel.js` | Test panel (tap the title five times) |
| `js/sound.js` | Sound effects |
| `js/art.js` | Pictures |
| `css/style.css` | Look and layout |
| `tests/levels.test.js` | `node tests/levels.test.js` checks levels and unlocking |

## Roadmap
1. Done: three knight levels, hints, test panel, sound
2. Done: level map and saved progress
3. Rook and bishop levels (needs new movement rules)
4. A first small battle with more than one of your pieces
5. Test with real beginners, then decide what comes next

## Rule for changes
Run the test after editing a level or a rule.
