<script setup>
import { computed } from 'vue'
import { activeScreen } from './state.js'

function createRoom() { window.MultiplayerEngine.openCreateModal() }
function joinRoom() { window.MultiplayerEngine.openJoinModal() }

const isActive = computed(() => activeScreen.value === 'homeScreen')
</script>

<template>
<div id="homeScreen" class="screen" :class="{ active: isActive }">

      <!-- Decorative scattered shapes -->
      <div class="nb-shapes" aria-hidden="true">
        <div class="nb-shape nb-circle" style="top:12%;left:6%;background:var(--nb-yellow,#FACC15)"></div>
        <div class="nb-shape nb-square" style="top:22%;right:10%;background:var(--nb-blue,#3B82F6)"></div>
        <div class="nb-shape nb-star-shape" style="bottom:28%;left:4%;color:var(--nb-pink,#FF6B9D)">★</div>
        <div class="nb-shape nb-circle nb-sm" style="top:55%;right:7%;background:var(--nb-green,#84CC16)"></div>
        <div class="nb-shape nb-square nb-sm" style="bottom:12%;right:18%;background:var(--nb-orange,#FB923C)"></div>
        <div class="nb-shape nb-circle nb-xs" style="top:8%;left:42%;background:var(--nb-pink,#FF6B9D)"></div>
        <div class="nb-shape nb-diamond" style="bottom:38%;left:12%;background:var(--nb-blue,#3B82F6)"></div>
        <div class="nb-shape nb-circle nb-xs" style="top:45%;right:22%;background:var(--nb-yellow,#FACC15)"></div>
        <div class="nb-shape nb-square nb-xs" style="bottom:22%;left:25%;background:var(--nb-green,#84CC16)"></div>
        <div class="nb-shape nb-star-shape nb-sm" style="top:35%;right:5%;color:var(--nb-orange,#FB923C)">✦</div>
      </div>

      <!-- Film strip marquee — neobrutalist -->
      <div class="h-filmstrip" aria-hidden="true">
        <div class="h-film-cell">MARVEL</div><div class="h-film-cell">DC</div><div class="h-film-cell">HARRY POTTER</div><div class="h-film-cell">STAR WARS</div><div class="h-film-cell">LORD OF THE RINGS</div><div class="h-film-cell">THE HOBBIT</div><div class="h-film-cell">FAST &amp; FURIOUS</div><div class="h-film-cell">JURASSIC PARK</div><div class="h-film-cell">MISSION IMPOSSIBLE</div><div class="h-film-cell">JOHN WICK</div><div class="h-film-cell">JAMES BOND</div><div class="h-film-cell">PIRATES OF THE CARIBBEAN</div><div class="h-film-cell">TRANSFORMERS</div><div class="h-film-cell">SPIDER-MAN</div><div class="h-film-cell">BATMAN</div><div class="h-film-cell">SUPERMAN</div><div class="h-film-cell">X-MEN</div><div class="h-film-cell">AVENGERS</div><div class="h-film-cell">IRON MAN</div><div class="h-film-cell">NARUTO</div><div class="h-film-cell">ONE PIECE</div><div class="h-film-cell">DRAGON BALL</div><div class="h-film-cell">ATTACK ON TITAN</div><div class="h-film-cell">DEMON SLAYER</div><div class="h-film-cell">DEATH NOTE</div><div class="h-film-cell">JUJUTSU KAISEN</div><div class="h-film-cell">BLEACH</div><div class="h-film-cell">MY HERO ACADEMIA</div><div class="h-film-cell">CHAINSAW MAN</div><div class="h-film-cell">SPY X FAMILY</div><div class="h-film-cell">MARVEL</div><div class="h-film-cell">DC</div><div class="h-film-cell">HARRY POTTER</div><div class="h-film-cell">STAR WARS</div><div class="h-film-cell">LORD OF THE RINGS</div><div class="h-film-cell">THE HOBBIT</div><div class="h-film-cell">FAST &amp; FURIOUS</div><div class="h-film-cell">JURASSIC PARK</div><div class="h-film-cell">MISSION IMPOSSIBLE</div><div class="h-film-cell">JOHN WICK</div><div class="h-film-cell">JAMES BOND</div><div class="h-film-cell">PIRATES OF THE CARIBBEAN</div><div class="h-film-cell">TRANSFORMERS</div><div class="h-film-cell">SPIDER-MAN</div><div class="h-film-cell">BATMAN</div><div class="h-film-cell">SUPERMAN</div><div class="h-film-cell">X-MEN</div><div class="h-film-cell">AVENGERS</div><div class="h-film-cell">IRON MAN</div><div class="h-film-cell">NARUTO</div><div class="h-film-cell">ONE PIECE</div><div class="h-film-cell">DRAGON BALL</div><div class="h-film-cell">ATTACK ON TITAN</div><div class="h-film-cell">DEMON SLAYER</div><div class="h-film-cell">DEATH NOTE</div><div class="h-film-cell">JUJUTSU KAISEN</div><div class="h-film-cell">BLEACH</div><div class="h-film-cell">MY HERO ACADEMIA</div><div class="h-film-cell">CHAINSAW MAN</div><div class="h-film-cell">SPY X FAMILY</div>
      </div>

      <!-- Hero Logo Image -->
      <h1 class="h-hero m-0 p-0 leading-none">
        <img src="/bg/guess_the_frame-fast.webp" width="720" height="720" alt="Guess The Frame by Asmit" class="h-logo-img" decoding="async" fetchpriority="high">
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

      <!-- Bottom caption -->
      <div class="h-footer">How many can <em>you</em> name?</div>

      <!-- invisible secret trigger — Space x5 opens admin -->
      
      <div id="hSecretHint" class="h-secret-hint"></div>

    </div>
</template>
