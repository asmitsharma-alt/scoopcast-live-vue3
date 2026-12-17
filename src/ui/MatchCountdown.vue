<script setup>
import { activeScreen, countdownBeat } from './state.js'

const phrases = ['REAL MARVEL FAN!', 'WHO’S THE', 'LET’S SEE']
</script>

<template>
  <section id="howToAnswerScreen" class="screen" :class="{ active: activeScreen === 'howToAnswerScreen' }">
    <div v-if="activeScreen === 'howToAnswerScreen'" class="countdown" role="timer" aria-live="polite">
      <div :key="countdownBeat" class="beat">
        <strong>{{ countdownBeat }}</strong>
        <h2>{{ phrases[countdownBeat - 1] }}</h2>
      </div>
    </div>
  </section>
</template>

<style scoped>
.countdown {
  width: 100%; display: grid; place-items: center;
  font-family: 'Lilita One', sans-serif; color: var(--doom-ink);
}
.beat { display: grid; justify-items: center; animation: land .25s cubic-bezier(.18,.82,.3,1.22) both; }
strong {
  display: grid; place-items: center; width: 1.52em; aspect-ratio: 1;
  border: .045em solid; border-radius: 50%; background: var(--doom-lime);
  font-size: min(31vw, 30vh, 220px); line-height: 1; font-weight: 400;
  box-shadow: inset 0 0 0 .035em #eeffda, inset 0 0 0 .055em var(--doom-emerald), .03em .04em 0;
}
h2 {
  margin: -.28em 0 0; padding: .15em .38em .2em; transform: rotate(-2deg);
  font: 400 min(8vw, 10vh, 92px)/1 'Lilita One', sans-serif;
  color: #f3ffdc; background: var(--doom-emerald); white-space: nowrap;
  border: .065em solid var(--doom-ink); box-shadow: .07em .09em 0 var(--doom-ink);
}
@keyframes land { from { transform: scale(.8); opacity: .4; } to { transform: scale(1); opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .beat { animation: none; } }
</style>
