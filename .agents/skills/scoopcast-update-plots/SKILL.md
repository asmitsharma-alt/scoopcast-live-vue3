---
name: scoopcast-update-plots
description: Add, replace, or correct Guess the Plot clues, answers, years, and accepted alternate titles in the standalone Scoopcast Vue game.
---

# Update Guess the Plot

Edit section 2 in `src/game/catalog.js`. That catalog feeds both the local controller and the multiplayer server.

1. Locate the entry by title and year, or add one with `type: 'plot'`. Use `plot` for the clue. Preserve `answer`, `year`, `aliases`, and any intentional `displayAnswer` when the request only changes wording.
2. Write a short, original synopsis with enough distinguishing details for the intended difficulty. Keep the canonical title and accepted aliases out of the clue. Add only specific alternate names or transliterations to `aliases`, since the matcher already accepts some partial words and typos.
3. Run `npm.cmd run build`. Preview the plot card and reveal. If the title or aliases changed, check the canonical title, intended alternatives, and one close but incorrect guess. If a round was added or removed, verify the available count in the lobby.

Example entry

```js
{ type: 'plot', plot: 'A retired pilot crosses a dying world to find a new home for humanity.', answer: 'INTERSTELLAR', year: '2014', aliases: ['INTERSTELLAR 2014'] }
```

`answer` stays the guess target even when `displayAnswer` customizes the reveal text. See `docs/RULES.md` for how guesses are scored.

