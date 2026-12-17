# Guess The Frame rules

## Round types

| Mode | What players see | Default room catalog |
| --- | --- | ---: |
| Guess the Frame | A still from a movie or show | 20 |
| Guess the Plot | A short synopsis | 10 |
| Guess the Eye | A cropped eye image followed by a full reveal | 10 |

Room hosts can select modes, round counts, and timer length in the lobby. The default guessing timer is 15 seconds. Room matches build a shuffled selection from the enabled catalog sections. Keep titles, aliases, years, and media paired with their own entries.

## Room matches

- The host starts the match and controls progression after an answer reveal. Guests submit guesses through the game UI.
- The room server matches guesses against the canonical answer and its aliases. The matcher normalizes text and accepts some partial titles and typos, so use distinctive aliases.
- The first three players credited with a correct guess in a round earn 10, 7, and 5 points respectively. A player can score only once per round.
- A player may use one private hint per round for a deduction of 4 points. Scores can go below zero. The usual title hint shows alternating characters.
- After the final scheduled round, the match moves directly to results. Equal scores share a rank. For example, scores of 12, 12, and 5 place the players 1st, 1st, and 3rd.

## Local controller

The local controller has a separate flow for guessing, the judge phase, answer reveal, and manual scoring. Its defaults are 15 seconds of guessing, 5 seconds for the judge phase, and a 2-second reveal before scoring. A normal scoring award is 10 points. A judge award is 20 points. These local values come from `GS.settings`.

## Editing content

`answer` is the canonical match text. `aliases` adds accepted alternatives. `displayAnswer` controls the reveal text when an entry supplies it. An artwork or clue change typically needs only the matching catalog entry and asset file.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the game-state and scoring files.

