<script setup>
import MovieEggs from './MovieEggs.vue'
import { computed } from 'vue'
import { activeScreen } from './state.js'

function createRoom() { window.MultiplayerEngine.openCreateModal() }
function joinRoom() { window.MultiplayerEngine.openJoinModal() }

const filmTitles = [
  'Iron Man', 'Thor', 'The Avengers', 'Iron Man 3', 'Winter Soldier',
  'Guardians', 'Age of Ultron', 'Ant-Man', 'Civil War', 'Doctor Strange',
  'Homecoming', 'Ragnarok', 'Black Panther', 'Infinity War', 'Captain Marvel',
  'Endgame', 'Black Widow', 'Shang-Chi', 'No Way Home', 'Doomsday',
]

const isActive = computed(() => activeScreen.value === 'homeScreen')
</script>

<template>
<div id="homeScreen" class="screen" :class="{ active: isActive }">

      <div class="h-filmstrip" aria-hidden="true">
        <template v-for="copy in 2" :key="copy">
          <div v-for="label in filmTitles" :key="label" class="h-film-cell">{{ label }}</div>
        </template>
      </div>

      <!-- Hero Logo Image -->
      <h1 class="h-hero m-0 p-0 leading-none">
        <img src="/bg/doomsday-home-logo.svg" width="720" height="720" alt="Scoopcast presents Guess the Frame — Doomsday Special" class="h-logo-img" decoding="async" fetchpriority="high">
      </h1>

      <!-- Action cards for Online Multiplayer & Local -->
      <div class="h-cards-multiplayer">
        <button type="button" class="h-card-mp h-card-create" @click="createRoom">
          <svg class="h-btn-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="8" x2="12" y2="16"></line>
            <line x1="8" y1="12" x2="16" y2="12"></line>
          </svg>
          <span class="h-card-title-lg">Create Room</span>
        </button>
        <button type="button" class="h-card-mp h-card-join" @click="joinRoom">
          <svg class="h-btn-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="2" y="6" width="20" height="12" rx="3"></rect>
            <path d="M6 12h4m-2-2v4"></path>
            <circle cx="15" cy="11" r="1" fill="currentColor"></circle>
            <circle cx="18" cy="13" r="1" fill="currentColor"></circle>
          </svg>
          <span class="h-card-title-lg">Join Room</span>
        </button>
      </div>

      <MovieEggs />

      <!-- invisible secret trigger — Space x5 opens admin -->
      
      <a hidden class="art-credit" href="/bg/art-credits.txt" target="_blank" rel="noopener">Artwork credits</a>
      <div id="hSecretHint" class="h-secret-hint"></div>

    </div>
</template>
