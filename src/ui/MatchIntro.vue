<template>
  <dialog id="matchIntro" aria-label="Match intro" @cancel.prevent>
    <video id="matchIntroVideo" preload="auto" playsinline aria-label="Guess the Frame intro"></video>
    <div class="match-intro-countdown" role="status" aria-atomic="true">
      <span>Get ready</span>
      <strong id="matchIntroSeconds"></strong>
    </div>
  </dialog>
</template>

<style scoped>
#matchIntro {
  position: fixed;
  inset: 0;
  margin: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  padding: 0;
  border: 0;
  overflow: hidden;
  background: #101015;
  color: #fff;
}

#matchIntro[open] {
  display: grid;
  place-items: center;
}

#matchIntroVideo {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  visibility: hidden;
}

#matchIntro[data-phase="video"] #matchIntroVideo {
  visibility: visible;
}

:global(body:has(#matchIntro[open][data-phase="video"]) > :not(#app)),
:global(#app:has(#matchIntro[open][data-phase="video"]) > :not(#matchIntro)) {
  display: none !important;
}

:global(body:has(#matchIntro[open][data-phase="video"])) {
  background: #101015 !important;
}

.match-intro-countdown {
  display: grid;
  justify-items: center;
  gap: 0.75rem;
  font-size: clamp(1rem, 3vw, 1.5rem);
  font-weight: 800;
  text-transform: uppercase;
}

#matchIntro[data-phase="video"] .match-intro-countdown {
  visibility: hidden;
}

#matchIntroSeconds {
  color: #facc15;
  font-size: clamp(5rem, 25vw, 14rem);
  font-variant-numeric: tabular-nums;
  line-height: 0.85;
}

#matchIntroSeconds:empty {
  display: none;
}
</style>
