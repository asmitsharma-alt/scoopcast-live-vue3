<script setup>
import { computed } from 'vue'
import { activeScreen, timerSeconds } from './state.js'

const isActive = computed(() => activeScreen.value === 'gameScreen')
</script>

<template>
<div id="gameScreen" class="screen" :class="{ active: isActive }">
      <!-- MAIN GAMEPLAY 2-COLUMN ROW -->
      <div class="game-main-row">
        <!-- LEFT: HERO GAME STAGE COLUMN -->
        <div class="game-stage-col">
          <!-- TOP GAME HEADER BAR -->
          <header class="game-header">
            <div class="header-logo-wrap" onclick="if(typeof MultiplayerEngine !== 'undefined' &amp;&amp; MultiplayerEngine.roomCode){ MultiplayerEngine.leaveRoom(); } else { goHome(); }" title="Guess The Frame — Return to Home">
              <span class="header-brand-badge">GUESS THE FRAME</span>
            </div>

            <!-- PROGRESS BADGES -->
            <div class="game-progress">
              <div class="sec-badge"><span id="curSecIcon"><svg class="svg-icon">
                    <use href="#icon-clapperboard"></use>
                  </svg></span><span id="curSecName">Guess the Frame</span></div>
              <div class="round-info" id="roundInfo">Round 1 / 10</div>
              <span class="compact-round-timer" :aria-label="`${timerSeconds} seconds remaining`">{{ timerSeconds }}s</span>
            </div>
          </header>

      <!-- HERO FRAME CINEMATIC AREA -->
      <div class="frame-area">
        <div class="state-ind" id="stateInd">IDLE</div>

        <!-- Frame display with smooth transitions -->
        <div class="frame-display" id="frameDisplay">
          <div class="frame-stage-loader" id="frameStageLoader" style="display:none;"><div class="fsl-bar"></div></div>
          <div class="frame-ambient-glow" id="frameAmbientGlow"></div>
          <div class="frame-placeholder" id="framePlaceholder">
            <span class="emoji"><svg class="svg-icon">
                <use href="#icon-clapperboard"></use>
              </svg></span>
            <h2>ScoopCast</h2>
          </div>
          <div class="frame-layer" id="frameLayer"></div>

          <!-- Dialogue display -->
          <div class="frame-dialogue" id="frameDialogue">
            <div class="dialogue-content">
              <div class="dialogue-quote" id="dialogueQuote"></div>
              <div class="dialogue-context" id="dialogueContext">Guess the Movie / Show</div>
            </div>
          </div>

          <!-- Image container with crossfade -->
          <div class="frame-image-container" id="imageContainer"></div>

          <!-- Answer Overlay -->
          <div class="answer-overlay" id="answerOverlay">
            <!-- Dedicated Memorial Tribute Display (100% Unoverlapped) -->
            <div class="tribute-display" id="tributeDisplay" style="display:none;">
              <div class="tribute-card">
                <div class="tribute-img-wrap">
                  <img id="tributeImg" src="" alt="Memorial Tribute" class="tribute-img">
                </div>
                <div class="tribute-caption" id="tributeText">May his soul rest in peace</div>
              </div>
            </div>

            <div class="ans-card">
              <div class="ans-content">
                <div class="ans-badge" id="ansBadge">Answer</div>
                <div class="ans-year" id="ansYear"></div>
                <div class="ans-divider"></div>
                <div class="ans-title" id="ansTitle"></div>
                <div class="ans-dialogue" id="ansDialogue"></div>
              </div>
              <div class="ans-action-bar" id="ansActionBar">
                <button type="button" class="ans-next-round-btn" id="ansNextRoundBtn" onclick="MultiplayerEngine.hostNextRound()">
                  NEXT ROUND ⏭ [Enter]
                </button>
                <div class="ans-waiting-host-pill" id="ansWaitingHostPill" style="display:none;">
                  ⌛ Waiting for host to start next round...
                </div>
              </div>
            </div>
          </div>
        </div>


        <!-- Scoring Overlay -->
        <div class="scoring-overlay" id="scoringOv">
          <div class="scoring-answer-badge" id="scoringAnswerBadge">
            <span class="sab-label"><svg class="svg-icon">
                <use href="#icon-check"></use>
              </svg> Correct Answer</span>
            <span class="sab-title" id="scoringAnswerTitle">—</span>
            <span class="sab-year" id="scoringAnswerYear"></span>
          </div>
          <div class="scoring-title"><svg class="svg-icon">
              <use href="#icon-target"></use>
            </svg> Who Got It Right?</div>
          <div class="scoring-sub" id="scoringSub">Click the player who answered correctly</div>
          <div class="scoring-grid" id="scoringGrid"></div>
          <div class="locked-ind" id="lockedInd"><svg class="svg-icon">
              <use href="#icon-check"></use>
            </svg> Points Awarded — Moving to Next Round...</div>
          <div class="skipped-ind" id="skippedInd">⏭ Skipped — No One Knew</div>
          <div class="waiting-host-ind" id="waitingHostInd" style="display:none; color: var(--gray); font-style: italic; margin-top: 15px; font-size: 14px;">⌛ Waiting
            for host to award points...</div>
        </div>
      </div>

    
      <!-- HOST CONTROLS (AT BOTTOM OF FRAMES) -->
      <p id="roundActionStatus" class="round-action-status" role="status"></p>
      <div class="host-floating-bar" id="hostFloatingBar" style="display:none;">
        <span class="hfb-label" id="hfbLabel">👑 HOST CONTROLS:</span>
        <div class="hfb-host-only" id="hfbHostOnly" style="display:inline-flex; align-items:center; gap:8px;">
          <button type="button" class="hfb-btn" id="hfbSkipBtn" onclick="MultiplayerEngine.hostSkipRound()">⏭ Skip Frame</button>
          <button type="button" class="hfb-btn" id="hfbNextBtn" onclick="MultiplayerEngine.hostNextRound()" style="display:none;">▶ Next Round</button>
          <button type="button" class="hfb-btn" id="hfbPauseBtn" onclick="MultiplayerEngine.hostTogglePause()">⏸ Pause</button>
          <button type="button" class="hfb-btn" onclick="MultiplayerEngine.hostEndGame()">🏁 End Match</button>
        </div>
        <button type="button" class="hfb-btn" id="hfbHintBtn" onclick="MultiplayerEngine.requestHint()">💡 Hint (-4 pts)</button>
        
        <!-- ACTIVE HINT DISPLAY ON SIDE OF CONTROLS -->
        <div class="hfb-active-hint-pill" id="hfbActiveHintPill" style="display:none;">
          <span class="hahp-badge">💡 HINT:</span>
          <span class="hahp-text" id="hfbActiveHintText"></span>
        </div>
      </div>

    </div><!-- /.game-stage-col -->

    <!-- RIGHT: SIDEBAR CONTROLS, LEADERBOARD & LIVE CHAT COLUMN -->
    <aside class="game-sidebar-col">
      
      <!-- TOP STRIP: ROUND CONTROLS & LEADERBOARD (CAN SIT SIDE-BY-SIDE ON SAME LINE) -->
      <div class="sidebar-top-strip" id="sidebarTopStrip">
        <!-- CARD 1: ROUND CONTROLS -->
        <div class="panel-sec panel-sec-controls">
          <h3><svg class="svg-icon">
              <use href="#icon-target"></use>
            </svg> Round Controls</h3>
          <div class="nonk-panel" id="nonkPanel">
            <button type="button" class="nonk-btn" id="nonkBtn" onclick="GameController.noOneKnows()"><svg class="svg-icon">
                <use href="#icon-circle-help"></use>
              </svg> No One Knows — Skip Round</button>
            <div class="skip-msg" id="skipMsgEl">Skipping to next round...</div>
          </div>
          <div class="timer-block">
            <div class="timer-circle" id="timerCircle">
              <svg viewBox="0 0 100 100">
                <circle class="tbg" cx="50" cy="50" r="42"></circle>
                <circle class="tpg" id="timerProg" cx="50" cy="50" r="42" stroke-dasharray="264" stroke-dashoffset="0"></circle>
              </svg>
              <span class="ttx" id="timerTxt">{{ timerSeconds }}</span>
            </div>
            <div class="timer-label" id="timerLbl">Time Remaining</div>
          </div>
        </div>

        <!-- CARD 2: LEADERBOARD -->
        <div class="panel-sec panel-sec-leaderboard">
          <h3><svg class="svg-icon">
              <use href="#icon-trophy"></use>
            </svg> Leaderboard</h3>
          <div class="leaderboard" id="leaderboard"></div>
          <div class="leaderboard-actions">
            <button type="button" class="skip-btn" id="skipBtn" onclick="MultiplayerEngine.hostSkipRound()">Skip</button>
          </div>
        </div>
      </div><!-- /.sidebar-top-strip -->

      <!-- CARD 3: LIVE CHAT & GUESS STREAM PANEL -->
      <div class="live-chat-panel" id="liveChatPanel">
        <div class="chat-header">
          <div class="chat-header-title">
            <span>💬 Live Chat &amp; Guesses</span>
          </div>
          <button type="button" class="chat-hint-btn" id="chatHintBtn" onclick="MultiplayerEngine.requestHint()" title="Get a masked letter hint for -4 points">💡 Hint (-4 pts)</button>
          <button type="button" class="chat-close-btn" onclick="ChatEngine.toggleMobileDrawer(false)">✕ Close</button>
        </div>
        <div class="chat-active-hint" id="chatActiveHint" style="display:none;">
          <div class="cah-label">💡 HINT (-4 PTS):</div>
          <div class="cah-text" id="chatActiveHintText"></div>
        </div>
        <div class="chat-stream" id="liveChatStream">
          <div class="chat-msg-round">🎬 Welcome to Live Guess Stream!</div>
        </div>
        <div class="chat-submit-status" id="chatSubmitStatus" role="status"></div>

        <form class="chat-input-form" id="chatInputForm" onsubmit="ChatEngine.handleFormSubmit(event)">
          <input type="text" id="chatTextInput" class="chat-input-box" aria-label="Guess or chat" placeholder="Type guess or chat..." autocomplete="off" maxlength="80">
          <button type="submit" class="chat-send-btn" id="chatSendBtn">Send</button>
        </form>
      </div>

    </aside><!-- /.game-sidebar-col -->

    <!-- Backdrop for mobile chat drawer -->
    <div id="mobileChatBackdrop" class="mobile-chat-backdrop" onclick="ChatEngine.toggleMobileDrawer(false)"></div>

    <!-- Mobile Sticky Bottom Guess & Chat Bar -->
    <div class="mobile-bottom-bar" id="mobileBottomBar">
      <div id="mobileHintBanner" class="mobile-hint-banner" style="display:none;">
        <span class="mhb-badge">💡 HINT:</span>
        <span class="mhb-text" id="mobileHintText"></span>
      </div>
      <div class="chat-submit-status" id="mobileGuessStatus" role="status"></div>
      <div class="mobile-bottom-bar-row">
        <form class="mobile-guess-form" id="mobileQuickForm" onsubmit="ChatEngine.handleMobileQuickGuess(event)">
          <input type="text" id="mobileQuickInput" class="mobile-quick-input" aria-label="Quick guess" placeholder="Type movie guess..." autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" maxlength="80">
          <button type="submit" class="mobile-quick-btn" id="mobileQuickBtn" title="Submit Guess">
            <span>GUESS</span>
          </button>
        </form>
        <button type="button" class="mobile-bar-hint-btn" id="mobileQuickHintBtn" onclick="MultiplayerEngine.requestHint()" title="Get Hint (-4 pts)">
          <span>💡</span>
        </button>
        <button type="button" class="mobile-bar-chat-btn" id="mobileChatToggleBtn" onclick="ChatEngine.toggleMobileDrawer(true)" title="Open Live Chat">
          <span style="font-size:18px;">💬</span>
          <span id="mobileChatBadge" class="mobile-chat-badge" style="display:none;">0</span>
        </button>
      </div>
    </div>
  </div>
</div>
</template>
