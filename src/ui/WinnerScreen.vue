<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { activeScreen } from './state.js'

const isActive = computed(() => activeScreen.value === 'winnerScreen')
const memeVideo = ref(null)

function prepareMemeAudio() {
  const video = memeVideo.value
  if (!video || isActive.value) return
  video.play().catch(() => {})
  video.pause()
}

onMounted(() => document.addEventListener('click', prepareMemeAudio, { capture: true, once: true }))
onBeforeUnmount(() => document.removeEventListener('click', prepareMemeAudio, true))

watch(isActive, (active, _, onCleanup) => {
  if (!active) return
  const video = memeVideo.value
  const timer = setTimeout(async () => {
    video.muted = false
    try {
      await video.play()
    } catch (error) {
      if (isActive.value && error.name === 'NotAllowedError') {
        video.muted = true
        await video.play().catch(() => {})
      }
    }
  }, 2000)
  onCleanup(() => {
    clearTimeout(timer)
    video.pause()
    if (video.currentTime > 0) video.currentTime = 0
  })
}, { flush: 'post' })
</script>

<template>
<div id="winnerScreen" class="screen" :class="{ active: isActive }">
    <div class="comic-confetti-layer" id="confettiBox" aria-hidden="true"></div>

    <aside class="winner-meme" aria-labelledby="winnerMemeTitle">
      <h2 class="cw-meme-header cw-meme-header-left cw-meme-title" id="winnerMemeTitle">Vish Exposed</h2>
      <div class="cw-meme-body">
        <video ref="memeVideo" class="cw-meme-img-wrap" :src="isActive ? '/media/vish-exposed.mp4' : undefined"
          preload="auto" playsinline aria-labelledby="winnerMemeTitle"></video>
      </div>
    </aside>

    <div class="comic-winner-card">
      
      <!-- Corner Accent Polygons from Mockup -->
      <div class="corner-poly poly-top-left" aria-hidden="true"></div>
      <div class="corner-poly poly-bottom-left" aria-hidden="true"></div>
      <div class="corner-poly poly-bottom-right" aria-hidden="true"></div>

      <!-- ── INTERACTIVE PARTY POPPERS (MOUNTED ON WINNER CARD FRONT) ── -->
      <div class="cw-party-popper popper-left" id="popperLeft" onclick="WinnerScreen.triggerPopper('left')" role="button" tabindex="0" title="Click to pop confetti!">
        <div class="popper-blast-lines">
          <span></span><span></span><span></span>
        </div>
        <svg class="popper-cone" width="48" height="54" viewBox="0 0 46 52" fill="none">
          <path d="M23 48L3 8C3 8 13 2 23 2C33 2 43 8 43 8L23 48Z" fill="#EC4899" stroke="#000000" stroke-width="3.5" stroke-linejoin="round"></path>
          <path d="M14 26C17 29 29 29 32 26" stroke="#FDE047" stroke-width="3.5" stroke-linecap="round"></path>
          <path d="M19 14C21 16 25 16 27 14" stroke="#38BDF8" stroke-width="3.5" stroke-linecap="round"></path>
          <circle cx="23" cy="8" r="3" fill="#FDE047"></circle>
        </svg>
        <span class="popper-tooltip">🎉 POP ME!</span>
      </div>

      <div class="cw-party-popper popper-right" id="popperRight" onclick="WinnerScreen.triggerPopper('right')" role="button" tabindex="0" title="Click to pop confetti!">
        <div class="popper-blast-lines">
          <span></span><span></span><span></span>
        </div>
        <svg class="popper-cone" width="48" height="54" viewBox="0 0 46 52" fill="none">
          <path d="M23 48L3 8C3 8 13 2 23 2C33 2 43 8 43 8L23 48Z" fill="#3B82F6" stroke="#000000" stroke-width="3.5" stroke-linejoin="round"></path>
          <path d="M14 26C17 29 29 29 32 26" stroke="#FACC15" stroke-width="3.5" stroke-linecap="round"></path>
          <path d="M19 14C21 16 25 16 27 14" stroke="#4ADE80" stroke-width="3.5" stroke-linecap="round"></path>
          <circle cx="23" cy="8" r="3" fill="#FACC15"></circle>
        </svg>
        <span class="popper-tooltip">🎉 POP ME!</span>
      </div>

      <!-- ── VICTORY HEADER ── -->
      <div class="cw-victory-section">
        <div class="cw-victory-banner-wrap">
          <!-- Left 3 Radiating Burst Lines -->
          <div class="cw-burst-dashes left-dashes" aria-hidden="true">
            <svg viewBox="0 0 38 46" fill="none" xmlns="http://www.w3.org/2000/svg">
              <line x1="33" y1="13" x2="11" y2="4" stroke="#111827" stroke-width="6" stroke-linecap="round"></line>
              <line x1="35" y1="23" x2="8" y2="23" stroke="#111827" stroke-width="6" stroke-linecap="round"></line>
              <line x1="33" y1="33" x2="11" y2="42" stroke="#111827" stroke-width="6" stroke-linecap="round"></line>
            </svg>
          </div>

          <!-- Center Tilted Yellow Box -->
          <div class="cw-victory-badge">
            <h1 class="cw-victory-title">VICTORY!</h1>
          </div>

          <!-- Right 3 Radiating Burst Lines -->
          <div class="cw-burst-dashes right-dashes" aria-hidden="true">
            <svg viewBox="0 0 38 46" fill="none" xmlns="http://www.w3.org/2000/svg">
              <line x1="5" y1="13" x2="27" y2="4" stroke="#111827" stroke-width="6" stroke-linecap="round"></line>
              <line x1="3" y1="23" x2="30" y2="23" stroke="#111827" stroke-width="6" stroke-linecap="round"></line>
              <line x1="5" y1="33" x2="27" y2="42" stroke="#111827" stroke-width="6" stroke-linecap="round"></line>
            </svg>
          </div>
        </div>
      </div>

      <!-- ── 3-COLUMN MAIN STAGE: LEFT MESSAGE | CENTER PODIUM | RIGHT SCOREBOARD ── -->
      <div class="cw-center-stage-grid">
        
        <!-- LEFT COLUMN: MESSAGE BOX -->
        <div class="cw-left-col">
          <div class="cw-msg-card">
            <div class="cw-info-header">
              <span class="msg-icon-wrap" aria-hidden="true">
                <svg width="22" height="20" viewBox="0 0 24 22" fill="none" stroke="#4F46E5" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path>
                  <circle cx="9" cy="11.5" r="1" fill="#4F46E5"></circle>
                  <circle cx="12" cy="11.5" r="1" fill="#4F46E5"></circle>
                  <circle cx="15" cy="11.5" r="1" fill="#4F46E5"></circle>
                </svg>
              </span>
              <span>MESSAGE</span>
            </div>
            <p class="cw-info-text">
              Umeed hai ki aap sabhi ko game khelne mein maza aaya hoga! milte hai agle hafte
            </p>
          </div>
        </div>

        <!-- CENTER COLUMN: 3 PODIUM RUNNER CARDS -->
        <div class="cw-center-col">
          <div class="cw-stage-section">
            <!-- Card 2 (Left - Ayush) -->
            <div class="cw-runner-col">
              <div class="cw-card-burst burst-left" aria-hidden="true">
                <svg viewBox="0 0 30 25" width="22" height="18" fill="none">
                  <line x1="22" y1="22" x2="8" y2="6" stroke="#111827" stroke-width="4" stroke-linecap="round"></line>
                  <line x1="28" y1="12" x2="16" y2="2" stroke="#111827" stroke-width="4" stroke-linecap="round"></line>
                </svg>
              </div>
              <div class="cw-runner-card runner-blue" id="silverCard">
                <div class="runner-rank-tab blue-tab">2</div>
                <div class="runner-avatar-frame" id="silverAvatarWrap">
                  <img loading="lazy" decoding="async" id="silverAvatarImg" src="avvtar/ayush.webp" alt="2nd Place" onerror="this.onerror=null;this.src='avvtar/ayush.webp'">
                </div>
                <div class="runner-nameplate" id="silverName">AYUSH</div>
                <div class="runner-score-tag blue-score-tag" id="silverScore">12 POINTS</div>
              </div>
            </div>

            <!-- Card 1 (Center - Aman) -->
            <div class="cw-runner-col">
              <div class="cw-runner-card runner-gold" id="champHeroCard">
                <div class="runner-rank-tab gold-tab">
                  <svg viewBox="0 0 24 20" width="18" height="15" fill="#111827">
                    <path d="M2 5l4.5 4L12 2l5.5 7L22 5l-2.5 11H4.5L2 5z"></path>
                    <rect x="3.5" y="17.5" width="17" height="2.5" rx="1"></rect>
                  </svg>
                </div>
                <div class="runner-avatar-frame champ-avatar-frame" id="champAvatarWrap">
                  <img loading="lazy" decoding="async" id="champAvatarImg" src="avvtar/ayank.webp" alt="Champion" onerror="this.onerror=null;this.src='avvtar/ayank.webp'">
                </div>
                <div class="runner-nameplate champ-nameplate" id="champName">AYANK</div>
                <div class="runner-score-tag gold-score-tag" id="champScore">30 POINTS</div>
              </div>
            </div>

            <!-- Card 3 (Right - Aziz) -->
            <div class="cw-runner-col">
              <div class="cw-card-burst burst-right" aria-hidden="true">
                <svg viewBox="0 0 30 25" width="22" height="18" fill="none">
                  <line x1="8" y1="22" x2="22" y2="6" stroke="#111827" stroke-width="4" stroke-linecap="round"></line>
                  <line x1="2" y1="12" x2="14" y2="2" stroke="#111827" stroke-width="4" stroke-linecap="round"></line>
                </svg>
              </div>
              <div class="cw-runner-card runner-orange" id="bronzeCard">
                <div class="runner-rank-tab orange-tab">3</div>
                <div class="runner-avatar-frame" id="bronzeAvatarWrap">
                  <img loading="lazy" decoding="async" id="bronzeAvatarImg" src="avvtar/joel.webp" alt="3rd Place" onerror="this.onerror=null;this.src='avvtar/joel.webp'">
                </div>
                <div class="runner-nameplate" id="bronzeName">JOEL</div>
                <div class="runner-score-tag orange-score-tag" id="bronzeScore">16 POINTS</div>
              </div>
            </div>
          </div>
        </div>

        <!-- RIGHT COLUMN: SCOREBOARD -->
        <div class="cw-right-col">
          <div class="cw-scoreboard-card">
            <div class="cw-scoreboard-header">
              <span class="trophy-icon">🏆</span>
              <span>SCOREBOARD</span>
            </div>
            <div class="cw-sb-list" id="winnerScoreboardList">
              <div class="sb-row sb-champ">
                <div class="sb-left">
                  <span class="sb-rank">1</span>
                  <div class="sb-avatar-mini"><img loading="lazy" decoding="async" src="avvtar/ayank.webp" alt="Ayank"></div>
                  <span class="sb-name">AYANK</span>
                </div>
                <span class="sb-score">30 PTS</span>
              </div>
              <div class="sb-row">
                <div class="sb-left">
                  <span class="sb-rank">2</span>
                  <div class="sb-avatar-mini"><img loading="lazy" decoding="async" src="avvtar/ayush.webp" alt="Ayush"></div>
                  <span class="sb-name">AYUSH</span>
                </div>
                <span class="sb-score">12 PTS</span>
              </div>
              <div class="sb-row">
                <div class="sb-left">
                  <span class="sb-rank">3</span>
                  <div class="sb-avatar-mini"><img loading="lazy" decoding="async" src="avvtar/joel.webp" alt="Joel"></div>
                  <span class="sb-name">JOEL</span>
                </div>
                <span class="sb-score">16 PTS</span>
              </div>
              <div class="sb-row">
                <div class="sb-left">
                  <span class="sb-rank">4</span>
                  <div class="sb-avatar-mini"><img loading="lazy" decoding="async" src="avvtar/praggya.webp" alt="Praggya"></div>
                  <span class="sb-name">PRAGGYA</span>
                </div>
                <span class="sb-score">7 PTS</span>
              </div>
            </div>
          </div>
        </div>

      </div><!-- /.cw-center-stage-grid -->

      <!-- ── CREDITS PILL BAR JUST BELOW THE PLAYERS ── -->
      <div class="cw-credits-pill-bar">
        <div class="cw-credit-item">
          <span class="cw-credit-badge">FRAMES BY</span>
          <span class="cw-credit-names" id="creatorMsg">tanmay, Tanuj, Darshan, Akash, Anmol (timestamp guy) and members of smoc(whatsapp group)</span>
        </div>
        <div class="cw-credit-divider" aria-hidden="true">•</div>
        <div class="cw-credit-item">
          <span class="cw-credit-badge credit-badge-blue">WEBSITE BY</span>
          <span class="cw-credit-names">Asmit</span>
        </div>
      </div>

      <!-- ── BOTTOM BUTTONS DECK (3 BUTTONS) ── -->
      <div class="cw-buttons-deck">
        <button type="button" class="cw-btn btn-play-again" onclick="MultiplayerEngine.rematch()">
          <span class="cw-btn-icon">▶</span>
          <span class="cw-btn-text">PLAY AGAIN</span>
        </button>
        <button type="button" class="cw-btn btn-rematch" onclick="MultiplayerEngine.rematch()">
          <span class="cw-btn-icon">👥</span>
          <span class="cw-btn-text">REMATCH</span>
        </button>
        <button type="button" class="cw-btn btn-lobby" onclick="MultiplayerEngine.returnToLobby()">
          <span class="cw-btn-icon">🏠</span>
          <span class="cw-btn-text">RETURN TO LOBBY</span>
        </button>
      </div>

    </div><!-- /.comic-winner-card -->

<!-- Left QR Code box removed per user request -->

    <!-- ── NEOBRUTALIST QR POP-UP CARD (OUTSIDE THE BOX - RIGHT / INSTAGRAM) ── -->
    <div id="cwQrPopupRight" class="cw-qr-popup cw-qr-popup-right active" role="dialog" aria-label="Instagram Frames Submission QR Code">
      <div class="cw-qr-popup-inner">
        <div class="cw-qr-header cw-qr-header-insta">
          <div class="cw-qr-badge">
            <span class="cw-qr-icon">📸</span>
            <span class="cw-qr-title">SUBMIT FRAMES</span>
          </div>
          <button type="button" class="cw-qr-close-btn" onclick="WinnerScreen.closeQrPopup('right')" aria-label="Close QR pop-up" title="Close pop-up">✕</button>
        </div>
        
        <div class="cw-qr-body">
          <div class="cw-qr-canvas-wrap" title="Scan to open Instagram @tanny_irl2">
            <svg class="cw-qr-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 35 35" shape-rendering="crispEdges"><path fill="#FFFFFF" d="M0 0h35v35H0z"></path><path stroke="#111827" d="M1 1.5h7m4 0h1m2 0h1m2 0h2m2 0h2m1 0h1m1 0h7M1 2.5h1m5 0h1m5 0h7m1 0h2m2 0h1m1 0h1m5 0h1M1 3.5h1m1 0h3m1 0h1m1 0h1m3 0h1m1 0h1m4 0h1m1 0h4m1 0h1m1 0h3m1 0h1M1 4.5h1m1 0h3m1 0h1m1 0h1m1 0h1m2 0h2m1 0h1m2 0h3m1 0h2m1 0h1m1 0h3m1 0h1M1 5.5h1m1 0h3m1 0h1m2 0h5m4 0h4m1 0h2m1 0h1m1 0h3m1 0h1M1 6.5h1m5 0h1m5 0h2m2 0h3m3 0h3m1 0h1m5 0h1M1 7.5h7m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h7M10 8.5h2m3 0h1m3 0h2m2 0h3M4 9.5h2m1 0h2m1 0h3m1 0h1m2 0h1m1 0h1m5 0h1m4 0h2M1 10.5h1m1 0h3m2 0h1m2 0h3m1 0h3m1 0h2m1 0h3m1 0h1m1 0h3M3 11.5h2m1 0h3m1 0h3m3 0h1m1 0h1m1 0h1m2 0h6m1 0h1m1 0h2M2 12.5h2m2 0h1m5 0h1m2 0h1m1 0h1m4 0h3m3 0h2m1 0h2M1 13.5h1m1 0h2m1 0h3m2 0h5m1 0h4m1 0h1m1 0h1m2 0h1m2 0h1m1 0h1M1 14.5h2m1 0h1m3 0h1m1 0h5m1 0h1m1 0h2m1 0h2m1 0h1m1 0h1m1 0h1m3 0h1M2 15.5h1m1 0h1m2 0h1m1 0h1m1 0h5m1 0h1m3 0h1m5 0h1m1 0h3M3 16.5h4m3 0h1m2 0h2m2 0h1m1 0h2m3 0h1m1 0h2m2 0h2m1 0h1M1 17.5h4m1 0h3m7 0h1m1 0h1m5 0h1m2 0h3m1 0h1m1 0h1M1 18.5h1m1 0h3m2 0h3m3 0h1m2 0h2m4 0h1m1 0h1m1 0h4m1 0h2M1 19.5h4m1 0h5m1 0h4m2 0h1m1 0h5m1 0h2m2 0h2m1 0h1M2 20.5h1m1 0h2m4 0h2m1 0h1m1 0h2m2 0h1m1 0h1m1 0h4m1 0h5M1 21.5h1m4 0h2m1 0h1m5 0h1m1 0h1m1 0h3m8 0h1m2 0h1M1 22.5h1m1 0h2m1 0h1m3 0h1m2 0h2m1 0h1m1 0h2m1 0h5m2 0h3M1 23.5h1m2 0h2m1 0h3m1 0h2m2 0h1m1 0h1m1 0h2m2 0h3m1 0h1m1 0h2m2 0h1M1 24.5h1m2 0h2m3 0h1m3 0h1m1 0h1m1 0h2m1 0h2m1 0h2m4 0h1m1 0h2M1 25.5h2m1 0h2m1 0h1m1 0h2m3 0h1m1 0h1m4 0h1m3 0h5M9 26.5h3m2 0h2m2 0h1m5 0h2m3 0h1m1 0h2M1 27.5h7m1 0h5m2 0h4m1 0h5m1 0h1m1 0h2M1 28.5h1m5 0h1m2 0h1m2 0h4m2 0h2m3 0h2m3 0h4M1 29.5h1m1 0h3m1 0h1m1 0h1m1 0h2m2 0h8m1 0h7m1 0h1M1 30.5h1m1 0h3m1 0h1m1 0h5m2 0h1m2 0h2m5 0h1m1 0h1m4 0h1M1 31.5h1m1 0h3m1 0h1m2 0h1m2 0h1m4 0h1m3 0h1m6 0h1m2 0h2M1 32.5h1m5 0h1m2 0h1m1 0h1m1 0h5m1 0h1m2 0h1m2 0h2m2 0h4M1 33.5h7m2 0h1m1 0h1m5 0h1m1 0h1m1 0h4m3 0h1"></path></svg>
          </div>
          
          <a href="https://instagram.com/tanny_irl2" target="_blank" rel="noopener noreferrer" class="cw-qr-link-badge cw-qr-link-badge-insta" title="Open Instagram @tanny_irl2">
            <span>@tanny_irl2</span>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
          </a>

          <p class="cw-qr-desc">
            Agr kisiko frames bhejna ho to is scan karke contact kare Instagram <strong>tanny_irl2</strong>
          </p>
        </div>
      </div>
    </div>

<!-- Floating re-open trigger pills when pop-ups are closed -->
<!-- Left QR pill removed per user request -->

    <button id="cwQrPillTriggerRight" type="button" class="cw-qr-pill-trigger cw-qr-pill-trigger-right" onclick="WinnerScreen.openQrPopup('right')" aria-label="Open Instagram frame submission QR code">
      <span class="pill-dot" style="background:#EC4899;"></span>
      <span class="pill-icon">📸</span>
      <span class="pill-text">SEND FRAMES</span>
    </button>
  
  


  </div>
</template>

<style scoped>
.winner-meme {
  flex: 0 0 auto;
  width: clamp(380px, 34vw, 580px);
  overflow: hidden;
  background: #fffdf5;
  border: 3px solid #111827;
  border-radius: 18px;
  box-shadow: 6px 6px 0 #111827;
}

.winner-meme h2 {
  margin: 0;
  font-size: 15px;
}

.winner-meme video {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
}

#winnerScreen {
  gap: clamp(12px, 1.4vw, 22px) !important;
}

@media (min-width: 1100px) and (max-width: 2279px) {
  #winnerScreen.active {
    flex-direction: row !important;
    justify-content: center !important;
  }

  .comic-winner-card {
    min-width: 0;
    container-type: inline-size;
  }
}

@container (max-width: 960px) {
  .cw-center-stage-grid {
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    gap: 12px;
  }

  .cw-stage-section {
    gap: 10px;
  }

  .runner-blue,
  .runner-orange {
    width: clamp(82px, 14cqw, 144px);
  }

  .runner-gold {
    width: clamp(98px, 17cqw, 172px);
  }

  .runner-nameplate {
    max-width: 100%;
  }
}

@media (min-width: 2280px) {
  .winner-meme {
    position: absolute;
    right: calc(50% + 540px);
    top: 24px;
  }
}

@media (max-width: 1099px) {
  #winnerScreen.active {
    flex-direction: column !important;
    justify-content: flex-start !important;
    overflow-y: auto;
    padding-bottom: 28px;
  }

  .winner-meme {
    width: min(540px, 100%);
    align-self: flex-start;
  }

  .comic-winner-card {
    flex-shrink: 0;
  }
}
</style>
