<script setup>
import './fonts.css'
import './doomsday.css'
import HomeScreen from './HomeScreen.vue'
import PlayerLobbyScreen from './PlayerLobbyScreen.vue'
import MatchCountdown from './MatchCountdown.vue'
import GameScreen from './GameScreen.vue'
import WinnerScreen from './WinnerScreen.vue'

function submitJoin() {
  window.MultiplayerEngine.confirmJoinRoom()
}

function roomDialogKeys(event) {
  if (event.key === 'Escape') {
    window.MultiplayerEngine.closeModals()
    return
  }
  if (event.key !== 'Tab') return
  const controls = event.currentTarget.querySelectorAll('button:enabled, input:enabled')
  const first = controls[0]
  const last = controls[controls.length - 1]
  if (event.target === (event.shiftKey ? first : last)) {
    event.preventDefault()
    const next = event.shiftKey ? last : first
    next.focus()
  }
}

function animateAvatarSelection(event) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const portrait = event.target.closest('.mp-avatar-option')?.querySelector('img')
  if (!portrait) return
  for (const animation of portrait.getAnimations()) animation.cancel()
  portrait.animate(
    [{ scale: '1' }, { scale: '0.9' }, { scale: '1.08' }, { scale: '1' }],
    { duration: 260, easing: 'ease-out' },
  )
}
</script>

<template>

    <!-- HOME -->
    <HomeScreen />


    <!-- PLAYER LOBBY -->
        <!-- CREATE ROOM MODAL -->
    <div class="mp-modal-overlay" id="createRoomModal" role="dialog" aria-modal="true" aria-labelledby="createRoomModalTitle" @keydown="roomDialogKeys">
      <div class="mp-modal-box room-entry-dialog">
        <div class="mp-modal-header">
          <div class="mp-modal-title" id="createRoomModalTitle">⚡ Create Online Room</div>
          <button type="button" class="mp-modal-close" aria-label="Close create room" onclick="MultiplayerEngine.closeModals()">✕</button>
        </div>

        <div class="mp-form-group">
          <label class="mp-label">Select Your Animated Avatar</label>
          <div class="mp-avatar-grid" @click="animateAvatarSelection">
            <button type="button" class="mp-avatar-option selected" data-avatar="aman" onclick="MultiplayerEngine.selectAvatar(this)">
              <img decoding="async" fetchpriority="low" src="avvtar/aman-hero.svg" alt="">
              <span class="mp-avatar-name">Aman</span>
            </button>
            <button type="button" class="mp-avatar-option" data-avatar="aziz" onclick="MultiplayerEngine.selectAvatar(this)">
              <img decoding="async" fetchpriority="low" src="avvtar/aziz-hero.svg" alt="">
              <span class="mp-avatar-name">Aziz</span>
            </button>
            <button type="button" class="mp-avatar-option" data-avatar="vish" onclick="MultiplayerEngine.selectAvatar(this)">
              <img decoding="async" fetchpriority="low" src="avvtar/vish-hero.svg" alt="">
              <span class="mp-avatar-name">Vish</span>
            </button>
            <button type="button" class="mp-avatar-option" data-avatar="amish" onclick="MultiplayerEngine.selectAvatar(this)">
              <img decoding="async" fetchpriority="low" src="avvtar/amish-hero.svg" alt="">
              <span class="mp-avatar-name">Amish</span>
            </button>
          </div>
        </div>
        <button class="mp-btn-primary" onclick="MultiplayerEngine.confirmCreateRoom()">CREATE ROOM &amp; GET CODE →</button>
      </div>
    </div>

    <!-- JOIN ROOM MODAL -->
    <div class="mp-modal-overlay" id="joinRoomModal" role="dialog" aria-modal="true" aria-labelledby="joinRoomModalTitle" @keydown="roomDialogKeys">
      <div class="mp-modal-box room-entry-dialog">
        <div class="mp-modal-header">
          <div class="mp-modal-title" id="joinRoomModalTitle">🎮 Join Online Room</div>
          <button type="button" class="mp-modal-close" aria-label="Close join room" onclick="MultiplayerEngine.closeModals()">✕</button>
        </div>
        <div class="mp-form-group">
          <label class="mp-label" for="joinCodeInput">Room code</label>
          <input type="text" id="joinCodeInput" class="mp-input mp-code-input" placeholder="FILM" maxlength="6" autocomplete="off" spellcheck="false" autocapitalize="characters" @keydown.enter.prevent="submitJoin">
        </div>

        <div class="mp-form-group">
          <label class="mp-label">Select Your Animated Avatar</label>
          <div class="mp-avatar-grid" @click="animateAvatarSelection">
            <button type="button" class="mp-avatar-option selected" data-avatar="aman" onclick="MultiplayerEngine.selectAvatar(this)">
              <img decoding="async" fetchpriority="low" src="avvtar/aman-hero.svg" alt="">
              <span class="mp-avatar-name">Aman</span>
            </button>
            <button type="button" class="mp-avatar-option" data-avatar="aziz" onclick="MultiplayerEngine.selectAvatar(this)">
              <img decoding="async" fetchpriority="low" src="avvtar/aziz-hero.svg" alt="">
              <span class="mp-avatar-name">Aziz</span>
            </button>
            <button type="button" class="mp-avatar-option" data-avatar="vish" onclick="MultiplayerEngine.selectAvatar(this)">
              <img decoding="async" fetchpriority="low" src="avvtar/vish-hero.svg" alt="">
              <span class="mp-avatar-name">Vish</span>
            </button>
            <button type="button" class="mp-avatar-option" data-avatar="amish" onclick="MultiplayerEngine.selectAvatar(this)">
              <img decoding="async" fetchpriority="low" src="avvtar/amish-hero.svg" alt="">
              <span class="mp-avatar-name">Amish</span>
            </button>
          </div>
        </div>
        <button class="mp-btn-primary" @click="submitJoin">ENTER ROOM →</button>
      </div>
    </div>

        <!-- REJOIN ROOM MODAL -->
    <div class="mp-modal-overlay" id="rejoinRoomModal">
      <div class="mp-modal-box" style="text-align:center; max-width: 440px;">
        <div class="mp-modal-header" style="justify-content: center; position: relative;">
          <div class="mp-modal-title" style="font-size: 20px;">🔄 Active Match Found!</div>
          <button class="mp-modal-close" onclick="MultiplayerEngine.dismissRejoinAndStartNew()" style="position: absolute; right: 12px; top: 12px;">✕</button>
        </div>
        
        <p style="font-size: 13px; color: #4a4a4a; font-weight: 700; margin-bottom: 16px;">
          You were in an active cinema trivia match. Would you like to rejoin and sync back into the game?
        </p>

        <!-- Room Code & Character Summary Card -->
        <div style="background: #fafaf4; border: 3px solid #1a1a1a; border-radius: 12px; padding: 14px; margin-bottom: 16px; box-shadow: 4px 4px 0 #1a1a1a; display: flex; align-items: center; justify-content: space-between; gap: 12px;">
          <div style="display: flex; align-items: center; gap: 12px;">
            <div id="rejoinAvatarContainer" style="width: 52px; height: 52px; border-radius: 50%; border: 3px solid #1a1a1a; overflow: hidden; display: flex; align-items: center; justify-content: center; background: #FF6B9D;">
              <img loading="lazy" decoding="async" id="rejoinAvatarImg" src="avvtar/aman-hero.svg" style="width: 100%; height: 100%; object-fit: cover;" alt="Avatar">
            </div>
            <div style="text-align: left;">
              <div id="rejoinPlayerName" style="font-size: 16px; font-weight: 900; color: #1a1a1a; text-transform: uppercase;">AMAN</div>
              <div id="rejoinRoleTag" style="font-size: 11px; font-weight: 800; color: #666; text-transform: uppercase;">Player</div>
            </div>
          </div>

          <div style="background: #FACC15; border: 2px solid #1a1a1a; border-radius: 8px; padding: 6px 12px; text-align: center; box-shadow: 2px 2px 0 #1a1a1a;">
            <div style="font-size: 9px; font-weight: 800; text-transform: uppercase; color: #1a1a1a;">ROOM</div>
            <div id="rejoinRoomCodeText" style="font-size: 18px; font-weight: 900; color: #1a1a1a; letter-spacing: 1px;">6WDY</div>
          </div>
        </div>

        <!-- Action Buttons -->
        <div style="display: flex; flex-direction: column; gap: 10px;">
          <button type="button" class="mp-btn-primary" onclick="MultiplayerEngine.confirmRejoinRoom()" style="background: #2ecc71; font-size: 15px; padding: 13px 18px; width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer;">
            <span class="material-symbols-outlined">sync</span>
            REJOIN ACTIVE MATCH
          </button>
          
          <button type="button" class="mp-btn-secondary" onclick="MultiplayerEngine.dismissRejoinAndStartNew()" style="background: #ffffff; border: 2px solid #1a1a1a; font-size: 12px; padding: 10px; width: 100%; font-weight: 800; cursor: pointer; text-transform: uppercase; box-shadow: 2px 2px 0 #1a1a1a;">
            Start Fresh / New Game
          </button>
        </div>
      </div>
    </div>

    <!-- QR CODE MODAL -->
    <div class="mp-modal-overlay" id="qrModal" role="dialog" aria-modal="true" aria-labelledby="qrModalTitle" @keydown="roomDialogKeys">
      <div class="mp-modal-box" style="text-align:center;">
        <div class="mp-modal-header">
          <div class="mp-modal-title" id="qrModalTitle">📱 Scan to Join Room</div>
          <button class="mp-modal-close" aria-label="Close QR code" onclick="MultiplayerEngine.closeModals()">✕</button>
        </div>
        <div id="qrcodeCanvasContainer" style="display:flex; justify-content:center; padding:16px; background:#fff; border-radius:12px; border:2px solid #1a1a1a; margin-bottom:16px;"></div>
        <div style="font-size:16px; font-weight:800; color:#1a1a1a;">Room Code: <span id="qrRoomCodeText" style="font-size:22px; font-weight:900; background:#FFF9DB; padding:2px 8px; border-radius:6px; border:2px solid #1a1a1a;"></span></div>
        <button class="mp-btn-primary" onclick="MultiplayerEngine.copyRoomLink(this)" style="margin-top:14px;">📋 COPY INVITE LINK</button>
      </div>
    </div>

    <PlayerLobbyScreen />

    <!-- ════ MATCH COUNTDOWN ════ -->
    <MatchCountdown />

    <GameScreen /><!-- /#gameScreen -->

  <!-- ═══ UPGRADED NEOBRUTALIST WINNER SCREEN ═══ -->
    <!-- ══════════════════════════════════════════════════════════
       🏆 REDESIGNED CINEMA AWARDS GALA WINNER SCREEN
       ══════════════════════════════════════════════════════════ -->
    <!-- ══════════════════════════════════════════════════════════
       🎮 AAA GAME VICTORY & MATCH SUMMARY SCREEN
       ══════════════════════════════════════════════════════════ -->
    <!-- ══════════════════════════════════════════════════════════
       🏆 EXACT REPLICA: AAA COMIC VICTORY WINNER SCREEN
       ══════════════════════════════════════════════════════════ -->
    <!-- ══════════════════════════════════════════════════════════
       🏆 EXACT REPLICA: AAA COMIC VICTORY WINNER SCREEN
       ══════════════════════════════════════════════════════════ -->
          <WinnerScreen /><!-- /#winnerScreen -->

    <!-- ADMIN -->
    <div class="modal-overlay" id="adminModal" role="dialog" aria-modal="true" aria-labelledby="adminModalTitle">
      <div class="modal-content" style="position:relative;">
        <div class="modal-header">
          <h2 id="adminModalTitle"><svg class="svg-icon">
              <use href="#icon-settings"></use>
            </svg> Admin Panel</h2><button class="close-btn" onclick="AdminPanel.close()" aria-label="Close admin panel">×</button>
        </div>
        <div class="admin-tabs" role="tablist">
          <button class="admin-tab" role="tab" aria-selected="false" onclick="AdminPanel.tab('sections')"><svg class="svg-icon">
              <use href="#icon-folder"></use>
            </svg> Sections</button>
          <button class="admin-tab active" role="tab" aria-selected="true" onclick="AdminPanel.tab('players')"><svg class="svg-icon">
              <use href="#icon-users"></use>
            </svg> Players</button>
          <button class="admin-tab" role="tab" aria-selected="false" onclick="AdminPanel.tab('settings')"><svg class="svg-icon">
              <use href="#icon-settings"></use>
            </svg> Settings</button>
          <button class="admin-tab" role="tab" aria-selected="false" onclick="AdminPanel.tab('sounds')"><svg class="svg-icon">
              <use href="#icon-volume-2"></use>
            </svg> Sounds</button>
        </div>
        <div class="admin-tab-content" id="tab-sections">
          <div class="section-list" id="sectionList"></div><button class="add-section-btn" onclick="AdminPanel.addSection()"><svg class="svg-icon">
              <use href="#icon-plus"></use>
            </svg> Add New Section</button>
        </div>
        <div class="admin-tab-content active" id="tab-players">
          <div class="admin-grid">
            <div class="admin-section">
              <h3><svg class="svg-icon">
                  <use href="#icon-users"></use>
                </svg> Players</h3>
              <div class="player-list" id="playerList"></div>
              <button class="add-player-btn" onclick="AdminPanel.addPlayer()"><svg class="svg-icon">
                  <use href="#icon-plus"></use>
                </svg> Add Player</button>
              <div class="judge-info-panel">
                <h4><svg class="svg-icon">
                    <use href="#icon-user"></use>
                  </svg><svg class="svg-icon">
                    <use href="#icon-scale"></use>
                  </svg> Judge Rotation Preview</h4>
                <div class="judge-stats">
                  <div class="judge-stat">
                    <div class="label">Total Rounds</div>
                    <div class="value" id="prevTotalRounds">0</div>
                  </div>
                  <div class="judge-stat">
                    <div class="label">Rounds Per Judge</div>
                    <div class="value" id="prevRPJ">0</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="admin-tab-content" id="tab-settings">
          <div class="admin-grid">
            <div class="admin-section">
              <h3>⏱ Timer</h3>
              <div class="input-group"><label>Round Duration (s)</label><input type="number" id="cfgTimer" value="15" min="5" max="120"></div>
              <div class="input-group"><label>Judge Phase (s)</label><input type="number" id="cfgJudgeTimer" value="5" min="3" max="15"></div>
              <div class="input-group"><label>Answer Reveal (s)</label><input type="number" id="cfgReveal" value="2" min="1" max="10"></div>
            </div>
            <div class="admin-section">
              <h3><svg class="svg-icon">
                  <use href="#icon-target"></use>
                </svg> Points</h3>
              <div class="input-group"><label>Correct Answer</label><input type="number" id="cfgPts" value="10" min="1" max="100"></div>
              <div class="input-group"><label>Judge Bonus</label><input type="number" id="cfgJPts" value="20" min="1" max="100"></div>
            </div>
            <div class="admin-section full-width">
              <h3><svg class="svg-icon">
                  <use href="#icon-image"></use>
                </svg> Frames By</h3>
              <div class="input-group"><textarea id="cfgMsg" placeholder="Enter names...">tanmay, Tanuj, Darshan, Akash, Anmol (timestamp guy) and members of smoc(whatsapp group)</textarea>
              </div>
            </div>
            <div class="admin-section full-width">
              <h3><svg class="svg-icon">
                  <use href="#icon-volume-2"></use>
                </svg> Volume</h3>
              <div class="input-group"><label>Master Volume</label><input type="range" id="cfgVol" min="0" max="100" value="70" oninput="SoundManager.setVolume(this.value/100)"></div>
            </div>
            <div class="admin-section full-width">
              <h3><svg class="svg-icon">
                  <use href="#icon-trophy"></use>
                </svg> Preview</h3>
              <button class="preview-winner-btn" onclick="AdminPanel.previewWinner()"><svg class="svg-icon">
                  <use href="#icon-trophy"></use>
                </svg> Go to Winner Page</button>
            </div>

          </div>
        </div>
        <div class="admin-tab-content" id="tab-sounds">
          <div class="admin-grid">
            <div class="admin-section full-width">
              <h3><svg class="svg-icon">
                  <use href="#icon-volume-2"></use>
                </svg> Sound Customization</h3>
              <div class="snd-reset-bar">
                <button class="snd-reset-btn" onclick="AdminPanel.resetAllSounds()">↺ Reset All to Default</button>
              </div>
              <div id="soundsTabContent"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  
</template>

<style scoped>
.room-entry-dialog {
  max-width: 500px;
  padding: clamp(16px, 4vw, 26px);
  border: 2px solid #1a1a1a;
  border-radius: 16px;
  box-shadow: 5px 5px 0 #1a1a1a;
}

.room-entry-dialog .mp-modal-header {
  gap: 12px;
  margin-bottom: 20px;
}

.room-entry-dialog .mp-modal-title {
  font-size: clamp(18px, 5vw, 24px);
  line-height: 1.2;
}

.room-entry-dialog .mp-modal-close {
  flex: 0 0 36px;
  box-shadow: none;
}

.room-entry-dialog .mp-form-group {
  margin-bottom: 16px;
}

.room-entry-dialog .mp-label {
  margin-bottom: 6px;
}

.room-entry-dialog .mp-input {
  padding: 11px 14px;
  border-width: 2px;
  border-radius: 9px;
  box-shadow: none;
}

.room-entry-dialog .mp-input:focus {
  box-shadow: 0 0 0 2px #a06bd6;
}

.room-entry-dialog .mp-avatar-grid {
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: clamp(6px, 2vw, 12px);
}

.room-entry-dialog .mp-avatar-option {
  padding: 4px 0;
  border: 0;
  background: transparent;
  box-shadow: none;
  transform: none;
}

.room-entry-dialog .mp-avatar-option:hover img {
  border-color: #a82d68;
}

.room-entry-dialog .mp-avatar-option:focus-visible {
  outline: none;
}

.room-entry-dialog .mp-avatar-option:focus-visible img {
  outline: 2px solid #a82d68;
  outline-offset: 4px;
}

.room-entry-dialog .mp-avatar-name {
  display: block;
}

.room-entry-dialog .mp-avatar-option img {
  width: min(100%, 72px);
  height: auto;
  aspect-ratio: 1;
  border: 2px solid #1a1a1a;
  border-radius: 50%;
  margin-bottom: 5px;
}

.room-entry-dialog .mp-avatar-option.selected img {
  border-color: #a82d68;
  box-shadow: 0 0 0 2px #ff7eb6;
}

.room-entry-dialog .mp-btn-primary {
  margin-top: 2px;
  padding: 12px;
  border-width: 2px;
  border-radius: 9px;
  box-shadow: 3px 3px 0 #1a1a1a;
  font-size: 16px;
}
</style>
