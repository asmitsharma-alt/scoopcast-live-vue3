<script setup>
import { ref, onUnmounted } from 'vue'
import { movieClues } from './movieClues.js'

const compact = window.matchMedia('(max-width: 850px)')
const showField = ref(compact.matches)
function updateField() {
  showField.value = compact.matches
}
compact.addEventListener('change', updateField)
onUnmounted(() => compact.removeEventListener('change', updateField))
const guideOpened = ref(false)
const page = ref(0)
const perPage = 17
const pages = Math.ceil(movieClues.length / perPage)
const guide = ref(null)
const selected = ref(null)
function show(index = null) {
  guideOpened.value = true
  selected.value = index
  guide.value.showModal()
  guide.value.scrollTop = 0
}
</script>

<template>
  <button type="button" class="h-footer egg-index" @click="show()">How many can you guess?</button>
  <div v-if="showField" class="egg-field">
    <button v-for="([, item], index) in movieClues" :key="index" type="button"
      :class="{ 'on-page': Math.floor(index / perPage) === page }"
      :aria-label="'Reveal clue ' + (index + 1) + ' — ' + item"
      :style="{'--angle': ((index * 47) % 35 - 17) + 'deg'}" @click="show(index)">
      <svg aria-hidden="true"><use :href="'/bg/comic-icons.svg#film-' + (index + 1)" /></svg>
    </button>
    <button type="button" class="next-clues" aria-label="Next group of movie clues"
      @click="page = (page + 1) % pages">{{ page + 1 }}/{{ pages }} →</button>
  </div>
  <dialog ref="guide" class="egg-guide" aria-labelledby="egg-title" @click.self="guide.close()">
    <header>
      <h2 id="egg-title">{{ selected === null ? 'Marvel movie clues' : 'Movie clue ' + (selected + 1) }}</h2>
      <button type="button" aria-label="Close movie clues" @click="guide.close()">✕</button>
    </header>
    <template v-for="([film, item, detail], index) in (guideOpened ? movieClues : [])" :key="film">
      <article v-if="selected === null || selected === index">
        <svg aria-hidden="true"><use :href="'/bg/comic-icons.svg#film-' + (index + 1)" /></svg>
        <div><strong>{{ index + 1 }}. {{ film }}</strong><p>{{ detail }}</p></div>
      </article>
    </template>
    <button v-if="selected !== null" type="button" class="all-films" @click="show()">See all {{ movieClues.length }} clues</button>
  </dialog>
</template>

<style scoped>
.egg-field {
  position:absolute;
  inset: 50px 1% 26px;
  display:grid;
  grid-template-columns: repeat(5,1fr) 36% repeat(5,1fr);
  grid-template-rows: repeat(9,1fr);
  gap: 2px;
}
.egg-field::before {
  content:'';
  grid-area: 1 / 6 / 10 / 7;
}
.egg-field button {
  min-height:0;
  min-width:0;
  position:relative;
  background:none;
  border:0;
  transform:rotate(var(--angle));
}
.egg-field .next-clues { display:none; }
@media(min-width:851px) {
  .egg-field button:nth-child(81) { grid-column:2; }
  .egg-field button:nth-child(83) { grid-column:5; }
  .egg-field button:nth-child(84) { grid-column:8; }
  .egg-field button:nth-child(85) { grid-column:10; }
}
.egg-field svg { position:absolute; inset:0; width:100%; height:100%; }
.egg-field button:nth-child(3n) svg { scale:.84; }
.egg-field button:is(:hover,:focus-visible) { transform:none; filter:drop-shadow(2px 3px 0 #e6b952); }
.egg-guide {
  margin:auto;
  width:min(92vw,560px);
  max-height:76dvh;
  border:3px solid #232629;
  border-radius:14px;
  background:#fff9eb;
  color:#232629;
  box-shadow:5px 5px #232629;
  padding:0;
  text-align:left;
  font:16px/1.4 'DM Sans',sans-serif;
}
.egg-guide::backdrop { background:#22232896; }
.egg-guide header,.egg-guide article { display:flex; align-items:center; gap:14px; padding:16px; border-bottom:1px solid #becfc9; }
.egg-guide header { position:sticky; top:0; background:#e4efdb; justify-content:space-between; }
.egg-guide h2 { font-size:18px; font-weight:900; }
.egg-guide svg { width:64px; height:64px; flex:none; }
.egg-guide button { padding:6px 10px; background:#cdf278; border:2px solid; border-radius:6px; font-weight:800; }
.all-films { margin:16px; }
@media(max-width:850px) {
  .egg-field { grid-template-columns: repeat(6,1fr); grid-template-rows: 14% repeat(3, 15%) 26% 15%; inset: 50px 1% 48px; }
  .egg-field::before { grid-area: 2 / 2 / 5 / 6; }
  .egg-field::after { content:""; grid-area: 5 / 1 / 6 / 7; }
  .egg-field button:not(.on-page) { display:none; }
  .egg-field button.next-clues {
    display:block;
    align-self:center;
    background:#cdf278;
    border:2px solid #232629;
    border-radius:8px;
    min-height:40px;
    font:bold 12px sans-serif;
    color:#232629;
  }
}
</style>
