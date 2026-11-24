---
name: scoopcast-update-frames
description: Add, replace, or correct movie frames and eye-round images in the standalone Scoopcast Vue game. Use for round artwork, canonical titles, frame aliases, or cropped and full eye images.
---

# Update Scoopcast frames

Work from the shared catalog in `src/game/catalog.js`. Match the requested title and mode before editing.

## Guess the Frame

Put the image in `public/GUESSTHEFRAME/` and edit only the matching entry in section 1 of `GS.sections`. WebP is the current catalog format. A media-only replacement keeps the entry’s title, year, and aliases. Use a fresh URL for new bytes when an existing on-demand image may be cached.

A frame entry has this shape.

```js
{ type: 'image', content: 'GUESSTHEFRAME/Example (2024).webp', answer: 'EXAMPLE', year: '2024', aliases: ['EXAMPLE 2024'] }
```

## Guess the Eye

Put the cropped clue and full image in `public/GUESSTHEEYES/`. Edit section 3 with `type: 'eye'`, `content` for the clue, and `revealContent` for the full image. Match both filenames exactly, including punctuation and Unicode. Keep any intentional `displayAnswer` override when updating art.

## Verify

- Confirm every changed `content` and `revealContent` resolves to an actual file under `public/`.
- Run `npm.cmd run build` and preview the clue and answer reveal. Check title, year, crop, and image requests.
- When adding or removing a round, verify the available count and host playlist in the lobby. Treat changes to default counts as a separate gameplay decision unless the request includes them.

