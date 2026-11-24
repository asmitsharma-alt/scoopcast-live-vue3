# Guess The Frame design

The game uses a cinema-party look with a patterned wallpaper, cream surfaces, thick black outlines, hard offset shadows, and bright category accents. Keep the existing layout, artwork, and animation timing for content updates.

## Visual reference

| Element | Implementation |
| --- | --- |
| Brand and wallpaper | `public/bg/guess_the_frame.webp` and `public/bg/cinema_bg.webp` |
| Core palette | Cream `#FFFDF5`, ink `#1A1A1A`, pink `#FF6B9D`, blue `#3B82F6`, yellow `#FACC15`, and green `#84CC16` |
| Type | DM Sans for common UI, Space Grotesk and Space Mono for selected labels and counters, and Lilita One for prominent victory elements |
| Styles | Global rules and screen-specific overrides in `public/css/game.css` with utility styles in `public/css/tailwind.min.css` |

The five screen components are Home, Player Lobby, How to Answer, Game, and Winner. Keep their IDs and existing element hierarchy when making a visual change. CSS selectors and runtime updates depend on that structure.

## Artwork and clue copy

- **Avatars.** Keep the face centered in a square image with room for the circular crop. Check it in the picker, on player cards, in small leaderboard and chat thumbnails, and on the results screen. Retain the existing player accent when changing artwork alone.
- **Movie frames.** Prefer WebP at the source aspect ratio. Preview the image in the game frame, and check that the subject remains legible with the existing layout and ambient glow.
- **Eye rounds.** Check both the cropped clue and the full reveal at the same time. Each asset has its own catalog path.
- **Plot rounds.** Write a readable clue with distinct story details. Avoid the title and accepted aliases in the clue. Check long text in the gameplay card and long titles in the reveal overlay.

## Visual review

Preview at 1280×720 and 1920×1080. Use the regular URL for phone and tablet testing. Check that the lobby scrolls behind the bottom controls, the keyboard keeps the guess input visible, and reduced motion preserves access to all controls.

For component paths and tests, see [ARCHITECTURE.md](ARCHITECTURE.md).

