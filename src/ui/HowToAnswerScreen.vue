<script setup>
import { computed } from 'vue'
import { activeScreen } from './state.js'

const isActive = computed(() => activeScreen.value === 'howToAnswerScreen')
</script>

<template>
<div id="howToAnswerScreen" class="screen" :class="{ active: isActive }">
      <div class="hta-modal-card">
        <!-- TOP HEADER: BADGE | HOW TO PLAY TITLE | TIMER BOX -->
        <div class="hta-header">
          <div class="hta-badge">QUICK GUIDE</div>
          <div class="hta-title-wrap">
            <svg class="hta-title-burst" viewBox="0 0 24 24" fill="none">
              <path d="M4 12L1 12M6 6L2 3M6 18L2 21" stroke="#FF5E97" stroke-width="3.5" stroke-linecap="round"></path>
            </svg>
            <h2 class="hta-title">HOW TO PLAY</h2>
            <svg class="hta-title-burst right" viewBox="0 0 24 24" fill="none">
              <path d="M4 12L1 12M6 6L2 3M6 18L2 21" stroke="#FF5E97" stroke-width="3.5" stroke-linecap="round"></path>
            </svg>
          </div>
          <div class="hta-timer-badge">
            <span class="hta-timer-icon">⏱️</span>
            <div class="hta-timer-text-wrap">
              <span class="hta-timer-digits" id="htaTimerCount">10s</span>
              <span class="hta-timer-label">GAME STARTS IN</span>
            </div>
          </div>
        </div>

        <!-- SMOOTH TIMER BAR -->
        <div class="hta-timer-bar-wrap">
          <div class="hta-timer-bar-fill" id="htaTimerBar"></div>
        </div>

        <!-- 3-STEP ARCADE CARDS -->
        <div class="hta-grid">
          <!-- STEP 1: WATCH FRAME -->
          <div class="hta-step-card step-1">
            <div class="hta-hero-art">
              <svg class="hta-svg-hero" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
                <!-- Yellow comic sparkles -->
                <path d="M12 28L7 25M14 18L9 13M22 14L21 7" stroke="#F59E0B" stroke-width="3.5" stroke-linecap="round"></path>
                <path d="M68 28L73 25M66 18L71 13M58 14L59 7" stroke="#F59E0B" stroke-width="3.5" stroke-linecap="round"></path>
                <!-- Clapperboard top stick (angled open) -->
                <g transform="rotate(-12 20 32)">
                  <rect x="18" y="16" width="46" height="12" rx="4" fill="#1E293B" stroke="#111111" stroke-width="3.5"></rect>
                  <path d="M26 16L32 28M38 16L44 28M50 16L56 28" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round"></path>
                </g>
                <!-- Clapperboard bottom body -->
                <rect x="18" y="32" width="46" height="34" rx="6" fill="#1E293B" stroke="#111111" stroke-width="3.5"></rect>
                <path d="M25 32L31 44M37 32L43 44M49 32L55 44" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round"></path>
                <line x1="24" y1="50" x2="58" y2="50" stroke="#64748B" stroke-width="2.5" stroke-linecap="round"></line>
                <line x1="24" y1="57" x2="48" y2="57" stroke="#64748B" stroke-width="2.5" stroke-linecap="round"></line>
              </svg>
            </div>
            <h3 class="hta-step-title">STEP 1: WATCH FRAME</h3>
            <p class="hta-step-desc">Look closely at the screenshot for clues.</p>
            <div class="hta-bottom-pill pill-yellow">30s Round</div>
          </div>

          <!-- STEP 2: TYPE GUESS -->
          <div class="hta-step-card step-2">
            <div class="hta-hero-art">
              <svg class="hta-svg-hero" viewBox="0 0 90 70" fill="none" xmlns="http://www.w3.org/2000/svg">
                <!-- Cyan comic sparkles -->
                <path d="M12 22L7 19M15 13L10 8" stroke="#0284C7" stroke-width="3.5" stroke-linecap="round"></path>
                <path d="M78 22L83 19M75 13L80 8" stroke="#0284C7" stroke-width="3.5" stroke-linecap="round"></path>
                <!-- 3D Keyboard Body -->
                <rect x="15" y="24" width="60" height="34" rx="8" fill="#0F172A"></rect>
                <rect x="15" y="20" width="60" height="34" rx="8" fill="#1E293B" stroke="#111111" stroke-width="3.5"></rect>
                <!-- Keycaps Row 1 -->
                <rect x="20" y="25" width="6" height="5" rx="1.5" fill="#FFFFFF"></rect>
                <rect x="28" y="25" width="6" height="5" rx="1.5" fill="#FFFFFF"></rect>
                <rect x="36" y="25" width="6" height="5" rx="1.5" fill="#FFFFFF"></rect>
                <rect x="44" y="25" width="6" height="5" rx="1.5" fill="#FFFFFF"></rect>
                <rect x="52" y="25" width="6" height="5" rx="1.5" fill="#FFFFFF"></rect>
                <rect x="60" y="25" width="10" height="5" rx="1.5" fill="#F43F5E"></rect>
                <!-- Keycaps Row 2 -->
                <rect x="20" y="33" width="8" height="5" rx="1.5" fill="#38BDF8"></rect>
                <rect x="30" y="33" width="6" height="5" rx="1.5" fill="#FFFFFF"></rect>
                <rect x="38" y="33" width="6" height="5" rx="1.5" fill="#FFFFFF"></rect>
                <rect x="46" y="33" width="6" height="5" rx="1.5" fill="#FFFFFF"></rect>
                <rect x="54" y="33" width="6" height="5" rx="1.5" fill="#FFFFFF"></rect>
                <rect x="62" y="33" width="8" height="5" rx="1.5" fill="#FFFFFF"></rect>
                <!-- Keycaps Row 3 -->
                <rect x="20" y="41" width="10" height="5" rx="1.5" fill="#F43F5E"></rect>
                <rect x="32" y="41" width="26" height="5" rx="1.5" fill="#FFFFFF"></rect>
                <rect x="60" y="41" width="10" height="5" rx="1.5" fill="#38BDF8"></rect>
              </svg>
            </div>
            <h3 class="hta-step-title">STEP 2: TYPE GUESS</h3>
            <p class="hta-step-desc">Typos are forgiven! Acronyms accepted.</p>
            <div class="hta-search-pill">
              <span class="hsp-search-icon">🔍</span>
              <span class="hsp-search-text">Inception</span>
              <span class="hsp-typo-badge">TYPO OK</span>
            </div>
          </div>

          <!-- STEP 3: UNLIMITED TRIES -->
          <div class="hta-step-card step-3">
            <div class="hta-hero-art">
              <svg class="hta-svg-hero" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
                <!-- Green comic sparkles -->
                <path d="M14 22L9 19M16 13L11 8" stroke="#16A34A" stroke-width="3.5" stroke-linecap="round"></path>
                <path d="M66 22L71 19M64 13L69 8" stroke="#16A34A" stroke-width="3.5" stroke-linecap="round"></path>
                <!-- Target circles -->
                <circle cx="40" cy="42" r="28" fill="#EF4444" stroke="#111111" stroke-width="3.5"></circle>
                <circle cx="40" cy="42" r="21" fill="#FFFFFF" stroke="#111111" stroke-width="2.5"></circle>
                <circle cx="40" cy="42" r="14" fill="#EF4444" stroke="#111111" stroke-width="2.5"></circle>
                <circle cx="40" cy="42" r="7" fill="#FFFFFF" stroke="#111111" stroke-width="2"></circle>
                <circle cx="40" cy="42" r="3" fill="#EF4444"></circle>
                <!-- Dart hitting bullseye -->
                <g transform="rotate(40 40 42)">
                  <line x1="40" y1="42" x2="40" y2="12" stroke="#2563EB" stroke-width="4.5" stroke-linecap="round"></line>
                  <!-- Dart fletching / fins -->
                  <path d="M34 16L40 22L46 16L40 8Z" fill="#3B82F6" stroke="#111111" stroke-width="2"></path>
                  <path d="M40 20L40 8" stroke="#1D4ED8" stroke-width="2"></path>
                </g>
              </svg>
            </div>
            <h3 class="hta-step-title">STEP 3: UNLIMITED TRIES</h3>
            <p class="hta-step-desc">No penalty for wrong guesses! Keep guessing fast.</p>
            <div class="hta-bottom-pill pill-green">Unlimited Tries</div>
          </div>
        </div>

        <!-- POINTING SYSTEM SECTION -->
        <div class="hta-pointing-header">
          <div class="hta-pointing-title">
            <span>🏆</span>
            <span>POINTING SYSTEM</span>
          </div>
          <div class="hta-divider-line"></div>
        </div>

        <div class="hta-scoring-strip">
          <!-- 1ST PLACE -->
          <div class="hta-score-pill pill-gold">
            <div class="hsp-icon-wrap">
              <svg class="hsp-medal-svg" viewBox="0 0 36 36" fill="none">
                <path d="M12 4L14 18L18 15L22 18L24 4H12Z" fill="#F43F5E"></path>
                <circle cx="18" cy="22" r="11" fill="#FBBF24" stroke="#B45309" stroke-width="2"></circle>
                <text x="18" y="26" text-anchor="middle" font-size="12" font-weight="900" fill="#78350F" font-family="Lilita One, sans-serif">1</text>
              </svg>
            </div>
            <div class="hsp-info">
              <span class="hsp-place">1st Place</span>
              <span class="hsp-pts">+10 PTS</span>
            </div>
          </div>

          <!-- 2ND PLACE -->
          <div class="hta-score-pill pill-silver">
            <div class="hsp-icon-wrap">
              <svg class="hsp-medal-svg" viewBox="0 0 36 36" fill="none">
                <path d="M12 4L14 18L18 15L22 18L24 4H12Z" fill="#3B82F6"></path>
                <circle cx="18" cy="22" r="11" fill="#E2E8F0" stroke="#64748B" stroke-width="2"></circle>
                <text x="18" y="26" text-anchor="middle" font-size="12" font-weight="900" fill="#334155" font-family="Lilita One, sans-serif">2</text>
              </svg>
            </div>
            <div class="hsp-info">
              <span class="hsp-place">2nd Place</span>
              <span class="hsp-pts">+7 PTS</span>
            </div>
          </div>

          <!-- 3RD PLACE -->
          <div class="hta-score-pill pill-bronze">
            <div class="hsp-icon-wrap">
              <svg class="hsp-medal-svg" viewBox="0 0 36 36" fill="none">
                <path d="M12 4L14 18L18 15L22 18L24 4H12Z" fill="#EA580C"></path>
                <circle cx="18" cy="22" r="11" fill="#FDBA74" stroke="#C2410C" stroke-width="2"></circle>
                <text x="18" y="26" text-anchor="middle" font-size="12" font-weight="900" fill="#7C2D12" font-family="Lilita One, sans-serif">3</text>
              </svg>
            </div>
            <div class="hsp-info">
              <span class="hsp-place">3rd Place</span>
              <span class="hsp-pts">+5 PTS</span>
            </div>
          </div>

          <!-- HINT USED -->
          <div class="hta-score-pill pill-hint">
            <div class="hsp-icon-wrap">
              <svg class="hsp-medal-svg" viewBox="0 0 36 36" fill="none">
                <path d="M18 6C13.5 6 10 9.5 10 14C10 17 12 19.5 14 22V24H22V22C24 19.5 26 17 26 14C26 9.5 22.5 6 18 6Z" fill="#FDE047" stroke="#A16207" stroke-width="2"></path>
                <path d="M15 27H21M16 29H20" stroke="#713F12" stroke-width="2" stroke-linecap="round"></path>
              </svg>
            </div>
            <div class="hsp-info">
              <span class="hsp-place">Hint Used</span>
              <span class="hsp-pts minus">-4 PTS</span>
            </div>
          </div>

          <!-- WRONG GUESS -->
          <div class="hta-score-pill pill-wrong">
            <div class="hsp-icon-wrap">
              <svg class="hsp-medal-svg" viewBox="0 0 36 36" fill="none">
                <path d="M18 6L9 10V18C9 23.5 13 28 18 30C23 28 27 23.5 27 18V10L18 6Z" fill="#94A3B8" stroke="#334155" stroke-width="2"></path>
                <path d="M18 10L18 26" stroke="#475569" stroke-width="1.5"></path>
              </svg>
            </div>
            <div class="hsp-info">
              <span class="hsp-place">Wrong Guess</span>
              <span class="hsp-pts zero">0 PTS</span>
            </div>
          </div>
        </div>

        <!-- CENTERED FOOTER ACTION: BIG GREEN START BUTTON WITH ACTION RAYS -->
        <div class="hta-footer-center">
          <div id="htaClientStatus" class="hta-client-status" style="display:none;">
            <span class="hta-spinner">⏳</span>
            <span id="htaClientStatusText">Reading rules... Waiting for host (10s)</span>
          </div>
          <div class="hta-btn-container">
            <div class="hta-action-rays left">
              <span></span><span></span><span></span>
            </div>
            <button id="htaHostStartBtn" class="hta-start-btn" onclick="HowToAnswerGuide.handleHostClick()" disabled="">
              <span class="hta-play-icon">▶</span>
              <span class="hta-btn-text">START GAME</span>
            </button>
            <div class="hta-action-rays right">
              <span></span><span></span><span></span>
            </div>
          </div>
        </div>
      </div>
    </div>
</template>
