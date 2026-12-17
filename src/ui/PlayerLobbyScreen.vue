<script setup>
import { computed } from 'vue'
import { activeScreen, isRoomCodeVisible } from './state.js'

const isActive = computed(() => activeScreen.value === 'playerLobbyScreen')
</script>

<template>
<div id="playerLobbyScreen" class="screen flex flex-col font-sans text-on-surface p-4 md:p-6 h-screen max-h-screen overflow-hidden justify-center items-center bg-transparent" :class="{ active: isActive }">
      

      <main class="max-w-[1200px] mx-auto px-4 md:px-6 flex flex-col gap-6 w-full">
        <!-- Room Code Banner -->
        <section class="bg-surface border-4 border-on-surface shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] p-4 rounded-xl flex flex-col md:flex-row items-center justify-between gap-4 relative">
          <div class="flex items-center gap-6 flex-1 w-full md:w-auto">
            <div data-scene-room class="bg-neo-yellow border-4 border-on-surface p-4 flex flex-col items-center justify-center relative transform rotate-1 neo-shadow w-full md:w-auto min-w-[250px]">
              <span class="font-label-sm text-label-sm uppercase absolute top-2 left-2 font-bold">Room Code</span>
              <div class="flex items-center gap-2 mt-4">
                <h2 v-show="isRoomCodeVisible" class="font-headline-xl text-4xl font-black uppercase tracking-wider" id="displayRoomCode">----</h2>
                <span v-if="!isRoomCodeVisible" class="font-headline-xl text-4xl font-black tracking-wider" aria-hidden="true">••••</span>
                <button type="button" class="bg-surface border-2 border-on-surface px-2 py-1 text-label-sm font-bold uppercase neo-shadow-sm cursor-pointer"
                  :aria-expanded="isRoomCodeVisible" aria-controls="displayRoomCode"
                  :aria-label="isRoomCodeVisible ? 'Hide room code' : 'Show room code'"
                  @click="isRoomCodeVisible = !isRoomCodeVisible">
                  {{ isRoomCodeVisible ? 'Hide' : 'Show' }}
                </button>
              </div>
              <div class="absolute top-0 left-0 w-2 h-2 border-r-2 border-b-2 border-on-surface"></div>
              <div class="absolute top-0 right-0 w-2 h-2 border-l-2 border-b-2 border-on-surface"></div>
              <div class="absolute bottom-0 left-0 w-2 h-2 border-r-2 border-t-2 border-on-surface"></div>
              <div class="absolute bottom-0 right-0 w-2 h-2 border-l-2 border-t-2 border-on-surface"></div>
            </div>
            <span class="material-symbols-outlined text-4xl hidden md:block text-neo-yellow">bolt</span>
          </div>
          <div class="flex items-center gap-4 w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
            <button type="button" id="copyLinkBtn" class="bg-primary-container border-2 border-on-surface px-4 py-3 font-label-bold text-label-bold uppercase flex items-center gap-2 neo-shadow-sm hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] transition-all whitespace-nowrap cursor-pointer font-bold" onclick="MultiplayerEngine.copyRoomLink(this)">
              <span class="material-symbols-outlined">content_copy</span>
              Copy Link
            </button>
            <div class="h-8 border-r-2 border-dashed border-outline hidden md:block"></div>
            <div class="bg-neo-yellow border-2 border-on-surface px-4 py-2 flex items-center gap-2 font-label-bold text-label-bold uppercase whitespace-nowrap font-bold" id="lobbyConnectionStatus">
              <span class="material-symbols-outlined text-base">cloud</span>
              <div class="flex flex-col text-left">
                <span class="text-[10px] leading-tight">Cloud</span>
                <span class="text-[8px] leading-tight opacity-75 font-mono" data-connection-label>Connecting</span>
              </div>
            </div>
          </div>
        </section>

        <!-- Main 2-Column Grid Layout -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          <!-- Left Column (Span 2) -->
          <div class="md:col-span-2 flex flex-col gap-6 min-w-0 justify-between">
            <!-- Player Lobby Section -->
            <section class="bg-surface border-4 border-on-surface shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] flex flex-col rounded-xl overflow-hidden shrink-0">
              <div class="bg-neo-purple border-b-4 border-on-surface p-3 flex justify-between items-center">
                <h3 class="font-headline-sm text-headline-sm uppercase text-on-surface flex items-center gap-2 font-black">
                  <span class="material-symbols-outlined">group</span>
                  Player Lobby
                </h3>
                <span class="bg-neo-yellow border-2 border-on-surface px-3 py-1 font-label-bold text-label-bold uppercase shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] font-bold" id="lobbyCount">4 / 10 Players</span>
              </div>
              <div class="p-6">
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-4" id="lobbyPlayerList">
                  <!-- Dynamic Players Injected Here -->
                </div>
                <p id="lobbyFrameStatus" role="status" class="mt-3 text-sm font-bold" hidden></p>
                <button type="button" id="lobbyFrameRetry" class="mt-2 rounded-md border-2 border-on-surface bg-neo-yellow px-3 py-1 text-sm font-bold" onclick="MultiplayerEngine.retryFramePreload()" hidden>Retry loading frames</button>
              </div>
            </section>

            <!-- Hidden Asset Loading Fallback Anchor -->
            <div style="display:none;" aria-hidden="true">
              <div id="loadBar" style="width:100%"></div>
              <div id="loadPercent">100%</div>
              <div id="loadTitleText">Match Ready!</div>
              <div id="loadSubtitleText">All Assets Loaded &amp; Ready</div>
              <span id="prepStatusFrames"></span>
            </div>

            <!-- MATCH CONFIGURATION (Moved to Left Column) -->
            <section class="bg-surface border-4 border-on-surface shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] flex flex-col rounded-xl overflow-hidden shrink-0">
              <!-- Header -->
              <div class="match-config-header">
                <h3 class="match-config-title">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="21" x2="14" y1="4" y2="4"></line><line x1="10" x2="3" y1="4" y2="4"></line><line x1="21" x2="12" y1="12" y2="12"></line><line x1="8" x2="3" y1="12" y2="12"></line><line x1="21" x2="16" y1="20" y2="20"></line><line x1="12" x2="3" y1="20" y2="20"></line><line x1="14" x2="14" y1="2" y2="6"></line><line x1="8" x2="8" y1="10" y2="14"></line><line x1="16" x2="16" y1="18" y2="22"></line></svg>
                  Match Configuration
                </h3>
                <span class="match-config-badge" id="gameSettingsTotalBadge">40 Rounds</span>
              </div>

              <div class="p-3 sm:p-3.5 flex flex-col gap-2.5 sm:gap-3">
                
                <!-- Top Configuration Section: Two-Column Layout -->
                <div class="match-config-top-grid">
                  <!-- Left Panel: Mode Selection -->
                  <div class="match-mode-panel">
                    <div class="match-section-header mb-2">
                      <div class="match-section-title">
                        <svg width="13" height="13" class="text-neo-purple shrink-0" style="width:13px;height:13px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect width="7" height="7" x="3" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="14" rx="1"></rect><rect width="7" height="7" x="3" y="14" rx="1"></rect></svg>
                        <span>Mode Selection</span>
                      </div>
                      <span class="match-section-meta">Active Mode</span>
                    </div>
                    <div class="match-config-mode-btns" id="categoryModeBadges">
                      <!-- Frames Badge -->
                      <button type="button" id="modeBadge-frames" onclick="PlayerLobby.toggleMode('frames')" class="mode-badge match-mode-btn" style="background-color: #cae6ff;">
                        <svg width="13" height="13" class="shrink-0" style="width:13px;height:13px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"></rect><circle cx="9" cy="9" r="2"></circle><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"></path></svg>
                        <span class="truncate leading-none">Frames</span>
                      </button>
                      <!-- Eyes Badge -->
                      <button type="button" id="modeBadge-eyes" onclick="PlayerLobby.toggleMode('eyes')" class="mode-badge match-mode-btn" style="background-color: #86EFAC;">
                        <svg width="13" height="13" class="shrink-0" style="width:13px;height:13px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                        <span class="truncate leading-none">Eyes</span>
                      </button>
                      <!-- Plot Badge -->
                      <button type="button" id="modeBadge-plot" onclick="PlayerLobby.toggleMode('plot')" class="mode-badge match-mode-btn" style="background-color: #FEF08A;">
                        <svg width="13" height="13" class="shrink-0" style="width:13px;height:13px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path></svg>
                        <span class="truncate leading-none">Plot</span>
                      </button>
                    </div>
                  </div>

                  <!-- Right Panel: Round Timer -->
                  <div class="match-timer-panel">
                    <div class="flex flex-col justify-center min-w-0 pr-1 select-none">
                      <span class="font-label-bold text-[11px] sm:text-[11.5px] uppercase font-black text-on-surface flex items-center gap-1.5 whitespace-nowrap leading-none">
                        <svg width="13" height="13" class="text-neo-purple shrink-0" style="width:13px;height:13px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                        Round Timer
                      </span>
                      <span class="font-label-sm text-[9px] sm:text-[9.5px] text-outline uppercase font-bold tracking-tight whitespace-nowrap leading-none mt-1 sm:mt-1.5">
                        Per movie frame
                      </span>
                    </div>
                    <div class="match-timer-stepper">
                      <button type="button" onclick="if(!PlayerLobby._isRepeating){PlayerLobby.adjustTimer(-1);}else{PlayerLobby._isRepeating=false;}" onpointerdown="PlayerLobby.startRepeat('timer', -1)" class="match-timer-btn" aria-label="Decrease round timer">
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                      </button>
                      <div id="hostTimerBtn" class="match-timer-value">
                        <span id="hostTimerBtnText" class="match-timer-val-text">15</span>
                        <span class="match-timer-unit-text">sec</span>
                      </div>
                      <button type="button" onclick="if(!PlayerLobby._isRepeating){PlayerLobby.adjustTimer(1);}else{PlayerLobby._isRepeating=false;}" onpointerdown="PlayerLobby.startRepeat('timer', 1)" class="match-timer-btn" aria-label="Increase round timer">
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                      </button>
                    </div>
                  </div>
                </div>

                <!-- Bottom Section: Rounds by Mode -->
                <div class="shrink-0 flex flex-col gap-1.5">
                  <div class="match-section-header">
                    <div class="match-section-title">
                      <svg width="13" height="13" class="text-neo-purple shrink-0" style="width:13px;height:13px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m16 6 4 14"></path><path d="M12 6v14"></path><path d="M8 8v12"></path><path d="M4 4v16"></path></svg>
                      <span>Rounds by Mode</span>
                    </div>
                    <span class="match-section-meta">Per Active Mode</span>
                  </div>

                  <div class="match-config-cards-grid">
                    <!-- Frames Stepper Card -->
                    <div id="modeCard-frames" class="mode-round-card bg-surface border-2 border-on-surface rounded-xl p-1.5 sm:p-2.5 flex flex-col justify-between neo-shadow-sm transition-all relative overflow-hidden select-none" style="border-top: 4px solid #3b82f6;">
                      <div class="flex items-center justify-between pb-1.5 border-b border-on-surface/10 cursor-pointer h-6" onclick="PlayerLobby.toggleMode('frames')">
                        <span class="match-card-title text-on-surface truncate">
                          <svg width="13" height="13" class="shrink-0 text-[#3b82f6]" style="width:13px;height:13px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"></rect><circle cx="9" cy="9" r="2"></circle><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"></path></svg>
                          <span class="truncate">Frames</span>
                        </span>
                        <span class="mode-status-dot w-2.5 h-2.5 rounded-full bg-neo-green border border-on-surface shrink-0" id="modeStatusDot-frames"></span>
                      </div>
                      <div class="flex flex-col items-center justify-center py-2 sm:py-2.5 leading-none">
                        <span class="match-card-rounds-count text-on-surface" id="hostFramesRoundsBtn">20</span>
                        <span class="match-card-rounds-label">Rounds</span>
                      </div>
                      <div class="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-on-surface/10">
                        <button type="button" onclick="if(!PlayerLobby._isRepeating){PlayerLobby.adjustRounds('frames', -1);}else{PlayerLobby._isRepeating=false;}" onpointerdown="PlayerLobby.startRepeat('rounds', 'frames', -1)" class="match-card-btn bg-[#ffd8df] hover:bg-[#ffb6c1] active:bg-[#ff9fad] text-on-surface" title="Decrease Frame Rounds">
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                        </button>
                        <button type="button" onclick="if(!PlayerLobby._isRepeating){PlayerLobby.adjustRounds('frames', 1);}else{PlayerLobby._isRepeating=false;}" onpointerdown="PlayerLobby.startRepeat('rounds', 'frames', 1)" class="match-card-btn bg-[#cae6ff] hover:bg-[#a6d5ff] active:bg-[#8cc6ff] text-on-surface" title="Increase Frame Rounds">
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                        </button>
                      </div>
                    </div>

                    <!-- Eyes Stepper Card -->
                    <div id="modeCard-eyes" class="mode-round-card bg-surface border-2 border-on-surface rounded-xl p-1.5 sm:p-2.5 flex flex-col justify-between neo-shadow-sm transition-all relative overflow-hidden select-none" style="border-top: 4px solid #22c55e;">
                      <div class="flex items-center justify-between pb-1.5 border-b border-on-surface/10 cursor-pointer h-6" onclick="PlayerLobby.toggleMode('eyes')">
                        <span class="match-card-title text-on-surface truncate">
                          <svg width="13" height="13" class="shrink-0 text-[#22c55e]" style="width:13px;height:13px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                          <span class="truncate">Eyes</span>
                        </span>
                        <span class="mode-status-dot w-2.5 h-2.5 rounded-full bg-neo-green border border-on-surface shrink-0" id="modeStatusDot-eyes"></span>
                      </div>
                      <div class="flex flex-col items-center justify-center py-2 sm:py-2.5 leading-none">
                        <span class="match-card-rounds-count text-on-surface" id="hostEyesRoundsBtn">10</span>
                        <span class="match-card-rounds-label">Rounds</span>
                      </div>
                      <div class="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-on-surface/10">
                        <button type="button" onclick="if(!PlayerLobby._isRepeating){PlayerLobby.adjustRounds('eyes', -1);}else{PlayerLobby._isRepeating=false;}" onpointerdown="PlayerLobby.startRepeat('rounds', 'eyes', -1)" class="match-card-btn bg-[#ffd8df] hover:bg-[#ffb6c1] active:bg-[#ff9fad] text-on-surface" title="Decrease Eyes Rounds">
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                        </button>
                        <button type="button" onclick="if(!PlayerLobby._isRepeating){PlayerLobby.adjustRounds('eyes', 1);}else{PlayerLobby._isRepeating=false;}" onpointerdown="PlayerLobby.startRepeat('rounds', 'eyes', 1)" class="match-card-btn bg-[#cae6ff] hover:bg-[#a6d5ff] active:bg-[#8cc6ff] text-on-surface" title="Increase Eyes Rounds">
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                        </button>
                      </div>
                    </div>

                    <!-- Plot Stepper Card -->
                    <div id="modeCard-plot" class="mode-round-card bg-surface border-2 border-on-surface rounded-xl p-1.5 sm:p-2.5 flex flex-col justify-between neo-shadow-sm transition-all relative overflow-hidden select-none" style="border-top: 4px solid #eab308;">
                      <div class="flex items-center justify-between pb-1.5 border-b border-on-surface/10 cursor-pointer h-6" onclick="PlayerLobby.toggleMode('plot')">
                        <span class="match-card-title text-on-surface truncate">
                          <svg width="13" height="13" class="shrink-0 text-[#eab308]" style="width:13px;height:13px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path></svg>
                          <span class="truncate">Plot</span>
                        </span>
                        <span class="mode-status-dot w-2.5 h-2.5 rounded-full bg-neo-green border border-on-surface shrink-0" id="modeStatusDot-plot"></span>
                      </div>
                      <div class="flex flex-col items-center justify-center py-2 sm:py-2.5 leading-none">
                        <span class="match-card-rounds-count text-on-surface" id="hostPlotRoundsBtn">10</span>
                        <span class="match-card-rounds-label">Rounds</span>
                      </div>
                      <div class="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-on-surface/10">
                        <button type="button" onclick="if(!PlayerLobby._isRepeating){PlayerLobby.adjustRounds('plot', -1);}else{PlayerLobby._isRepeating=false;}" onpointerdown="PlayerLobby.startRepeat('rounds', 'plot', -1)" class="match-card-btn bg-[#ffd8df] hover:bg-[#ffb6c1] active:bg-[#ff9fad] text-on-surface" title="Decrease Plot Rounds">
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                        </button>
                        <button type="button" onclick="if(!PlayerLobby._isRepeating){PlayerLobby.adjustRounds('plot', 1);}else{PlayerLobby._isRepeating=false;}" onpointerdown="PlayerLobby.startRepeat('rounds', 'plot', 1)" class="match-card-btn bg-[#cae6ff] hover:bg-[#a6d5ff] active:bg-[#8cc6ff] text-on-surface" title="Increase Plot Rounds">
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                        </button>
                      </div>
                    </div>
                </div>

              </div>
            </div></section>
          </div>

          <!-- Right Column (Span 1) -->
          <div class="lobby-chat-col md:col-span-1 flex flex-col min-h-0 min-w-0">
            <!-- LOBBY CHAT BOX (EXACT SAME OUTER DIMENSIONS AND STYLING) -->
            <section class="lobby-chat-card bg-surface border-4 border-on-surface shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] flex flex-col justify-between rounded-xl overflow-hidden h-full flex-1">
              <!-- Header -->
              <div class="bg-neo-blue border-b-4 border-on-surface p-3.5 flex items-center justify-between shrink-0">
                <h3 class="font-headline-sm text-headline-sm uppercase text-on-surface flex items-center gap-2 font-black">
                  <span class="material-symbols-outlined font-black">chat</span>
                  Lobby Chat
                </h3>
                <span class="bg-surface border-2 border-on-surface px-2.5 py-1 font-label-bold text-xs uppercase shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] font-black flex items-center gap-1.5">
                  <span class="w-2 h-2 rounded-full bg-neo-green inline-block"></span> Live
                </span>
              </div>

              <!-- Live Lobby Chat Stream -->
              <div class="chat-stream flex-1" id="lobbyChatStream">
                <div class="chat-msg-round">💬 Lobby chat ready! Say hello! 👋</div>
              </div>
              <div class="chat-submit-status" id="lobbyChatStatus" role="status"></div>

              <!-- Lobby Chat Input Form -->
              <form class="chat-input-form shrink-0" id="lobbyChatForm" onsubmit="ChatEngine.handleLobbyFormSubmit(event)">
                <input type="text" id="lobbyChatInput" class="chat-input-box" aria-label="Lobby chat" placeholder="Chat with lobby..." autocomplete="off" maxlength="80">
                <button type="submit" class="chat-send-btn" id="lobbyChatSendBtn">Send</button>
              </form>
            </section>
          </div>
        </div>

        <!-- Desktop Action Buttons -->
        <div class="hidden md:flex gap-4 mt-6">
          <button type="button" id="lobbyStartBtn" onclick="PlayerLobby.start()" disabled class="w-1/2 bg-neo-green border-4 border-on-surface py-3.5 px-6 font-headline-lg text-headline-lg uppercase flex items-center justify-between shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] transition-all group cursor-pointer font-black">
            <span id="lobbyStartBtnText">Start Match</span>
            <span class="material-symbols-outlined text-3xl group-hover:translate-x-2 transition-transform">arrow_forward</span>
          </button>
          <button type="button" onclick="PlayerLobby.back()" class="w-1/2 bg-surface border-4 border-on-surface py-3.5 px-6 font-headline-sm text-headline-sm uppercase flex items-center justify-center gap-2 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] transition-all cursor-pointer font-bold">
            <span class="material-symbols-outlined">logout</span>
            Leave Lobby
          </button>
        </div>
      </main>

      <!-- Mobile Sticky Bottom Action Bar -->
      <div class="lobby-mobile-actions md:hidden fixed bottom-0 left-0 w-full p-4 bg-background border-t-4 border-on-surface z-20 flex flex-col gap-2">
        <button type="button" id="mobileLobbyStartBtn" onclick="PlayerLobby.start()" disabled class="w-full bg-neo-green border-4 border-on-surface py-3 px-6 font-headline-lg text-xl uppercase flex items-center justify-center gap-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] cursor-pointer font-black">
          <span id="mobileLobbyStartBtnText">Start Match</span>
          <span class="material-symbols-outlined text-2xl">arrow_forward</span>
        </button>
        <button type="button" onclick="PlayerLobby.back()" class="w-full bg-surface border-2 border-on-surface py-2 px-4 font-headline-sm text-xs uppercase flex items-center justify-center gap-1 cursor-pointer font-bold">
          <span class="material-symbols-outlined text-sm">logout</span>
          Leave Lobby
        </button>
      </div>

      <!-- Mobile Navigation Bar -->
      <nav class="md:hidden fixed bottom-0 left-0 w-full bg-surface border-t-4 border-on-surface flex justify-around p-2 z-30 font-label-bold text-[10px] uppercase">
        <button class="flex flex-col items-center justify-center bg-primary-container text-on-primary-container border-2 border-on-surface rounded-xl p-1.5 mx-1 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] w-1/4">
          <span class="material-symbols-outlined text-lg">sports_esports</span>
          Lobby
        </button>
        <button class="flex flex-col items-center justify-center text-on-surface-variant p-1.5 hover:bg-surface-variant transition-colors rounded-xl w-1/4">
          <span class="material-symbols-outlined text-lg">shopping_cart</span>
          Shop
        </button>
        <button class="flex flex-col items-center justify-center text-on-surface-variant p-1.5 hover:bg-surface-variant transition-colors rounded-xl w-1/4">
          <span class="material-symbols-outlined text-lg">bar_chart</span>
          Stats
        </button>
        <button class="flex flex-col items-center justify-center text-on-surface-variant p-1.5 hover:bg-surface-variant transition-colors rounded-xl w-1/4">
          <span class="material-symbols-outlined text-lg">person</span>
          Profile
        </button>
      </nav>
    </div>
</template>
