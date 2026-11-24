---
name: scoopcast-update-avatars
description: Update Guess The Frame player avatar artwork, display names, or picker choices in the standalone Scoopcast Vue project. Use for avatar previews, fallbacks, or replacing an existing avatar across the lobby, game, and results.
---

# Update Scoopcast avatars

Work from the Vue project with `src/game/runtime.js` and `public/avvtar/`. The folder spelling is intentional.

1. Identify the avatar key and requested change. Search the key, image filename, and display name before editing. The four main keys are `aman`, `aziz`, `vish`, and `amish`. Older keys in `AVATAR_MAP` can resolve to the same artwork.
2. For an art-only update, prefer keeping the same key, URL, crop, and accent. Place or replace the art in `public/avvtar/`. Keep a square composition that works inside the circular crop. A different file extension or path requires updating the actual consumers.
3. For a new option or a renamed asset, inspect `AVATAR_MAP`, the picker markup in `src/ui/App.vue`, default players in `src/game/state.js`, and avatar preload lists in `src/game/frameDisplay.js` and `vite.config.mjs`. Search `src/ui/WinnerScreen.vue` and the preview, winner, chat, and fallback code in `src/game/runtime.js` for separate references. Keep saved and shared avatar keys working when replacing existing art.
4. Build with `npm.cmd run build`. Preview the avatar in Create Room and Join Room, then in the lobby, chat or leaderboard, and results. Check for failed image requests and confirm the avatar is recognizable at thumbnail size.

See `docs/DESIGN.md` for the visual conventions and `docs/ARCHITECTURE.md` for the file map.

