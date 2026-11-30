import { createRoomTransport } from './roomTransport.js'
import { createMatchIntro } from './matchIntro.js'
import { createFrameDisplay } from './frameDisplay.js'
import { createGameController } from './roundController.js'
import { GS as matchState } from './state.js'
import { activeScreen, timerSeconds } from '../ui/state.js'
import { createScreenTransition } from '../ui/screenTransition.js'
import { FuzzyMatcher as answerMatcher } from './answerMatching.js'
import { createScores } from './scoring.js'
import { createJudges } from './judges.js'
import { createTC } from './timer.js'
import { scoreRank, podiumLabel } from './rankings.js'


export function initGame() {
    const matchIntro = createMatchIntro(() => MultiplayerEngine.reportIntroReady());
    /* Global Error & Rejection Shield to prevent any runtime exceptions from halting the game */
    window.addEventListener('error', function(e) {
      console.warn('[Global Error Shield]:', e.error || e.message);
    });
    window.addEventListener('unhandledrejection', function(e) {
      console.warn('[Global Rejection Shield]:', e.reason);
    });

    /* ═══ NAV ═══ */
    function setTextIfChanged(element, text) {
      if (element.textContent !== text) element.textContent = text;
    }

    function goHome() { SoundManager.playClick(); PaletteManager.reset(); UI.showScreen('homeScreen'); }

            /* ═══ NETWORK SECURITY & CRYPTOGRAPHIC AUTHORIZATION ═══ */
    const SecurityUtil = {
      escapeHtml(str) {
        if (str == null) return '';
        return String(str)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#039;');
      }
    };



    /* ═══ PLAYER LOBBY ═══ */
    const AVATAR_MAP = {
      aman: {
        color: '#FF6B9D',
        bg: '#FF6B9D',
        img: 'avvtar/aman.svg',
        name: 'Aman'
      },
      aziz: {
        color: '#84CC16',
        bg: '#84CC16',
        img: 'avvtar/aziz.svg',
        name: 'Aziz'
      },
      vish: {
        color: '#3B82F6',
        bg: '#3B82F6',
        img: 'avvtar/vish.svg',
        name: 'Vish'
      },
      amish: {
        color: '#FACC15',
        bg: '#FACC15',
        img: 'avvtar/amish.svg',
        name: 'Amish'
      },
      // Aliases
      ayank: {
        color: '#FF6B9D',
        bg: '#FF6B9D',
        img: 'avvtar/aman.svg',
        name: 'Aman'
      },
      ayush: {
        color: '#3B82F6',
        bg: '#3B82F6',
        img: 'avvtar/vish.svg',
        name: 'Vish'
      },
      joel: {
        color: '#84CC16',
        bg: '#84CC16',
        img: 'avvtar/aziz.svg',
        name: 'Aziz'
      },
      praggya: {
        color: '#FACC15',
        bg: '#FACC15',
        img: 'avvtar/amish.svg',
        name: 'Amish'
      },
      ruhaan: {
        color: '#A855F7',
        bg: '#A855F7',
        img: 'avvtar/aman.svg',
        name: 'Aman'
      }
    };

    /* ════ HOW TO ANSWER GUIDE CONTROLLER ════ */
    const HowToAnswerGuide = {
      _timerId: null,
      _secondsLeft: 10,
      _isHost: false,
      _onLaunch: null,

      show(isHost = false, onLaunchCallback = null) {
        this.stop();
        this._isHost = !!isHost;
        this._onLaunch = onLaunchCallback;
        this._secondsLeft = 10;
        UI.showScreen('howToAnswerScreen');

        const startBtn = document.getElementById('htaHostStartBtn');
        const btnText = startBtn ? (startBtn.querySelector('.hta-btn-text') || startBtn) : null;
        const timerCount = document.getElementById('htaTimerCount');
        const timerBar = document.getElementById('htaTimerBar');
        const clientStatus = document.getElementById('htaClientStatus');

        if (this._isHost) {
          if (startBtn) {
            startBtn.style.display = 'inline-flex';
            startBtn.disabled = true;
            if (btnText) btnText.textContent = 'START GAME (10s)';
          }
          if (clientStatus) clientStatus.style.display = 'none';
        } else {
          if (startBtn) startBtn.style.display = 'none';
          if (clientStatus) clientStatus.style.display = 'flex';
        }

        if (timerCount) timerCount.textContent = '10s';
        if (timerBar) timerBar.style.width = '100%';

        this._timerId = setInterval(() => {
          this._secondsLeft--;
          if (this._secondsLeft <= 0) {
            this.stop();
            if (timerCount) timerCount.textContent = '0s';
            if (timerBar) timerBar.style.width = '0%';
            if (this._isHost && startBtn) {
              startBtn.disabled = false;
              if (btnText) btnText.textContent = 'START GAME';
            }
          } else {
            if (timerCount) timerCount.textContent = `${this._secondsLeft}s`;
            if (timerBar) timerBar.style.width = `${(this._secondsLeft / 10) * 100}%`;
            if (this._isHost && startBtn) {
              startBtn.disabled = true;
              if (btnText) btnText.textContent = `START GAME (${this._secondsLeft}s)`;
            }
          }
        }, 1000);
      },

      start(isHost = false, onLaunchCallback = null) {
        this.stop();
        this._isHost = !!isHost;
        this._onLaunch = onLaunchCallback;
        this._secondsLeft = 0;
        if (typeof onLaunchCallback === 'function') {
          onLaunchCallback();
        }
      },

      handleHostClick() {
        const cb = this._onLaunch;
        this.stop();
        if (typeof cb === 'function') {
          cb();
        } else if (typeof MultiplayerEngine !== 'undefined' && MultiplayerEngine.isHost && MultiplayerEngine.executeGameStart) {
          MultiplayerEngine.executeGameStart();
        } else {
          UI.showScreen('gameScreen');
        }
      },

      stop() {
        if (this._timerId) {
          clearInterval(this._timerId);
          this._timerId = null;
        }
      }
    };
    window.HowToAnswerGuide = HowToAnswerGuide;

    const PlayerLobby = {
      _originalPlayers: [],
      show() {
        SoundManager.playClick();
        this._originalPlayers = GS.players.map(p => ({ ...p }));
        this.render();
        UI.showScreen('playerLobbyScreen');
        if (GS.framesLoaded || GS.players.length === 1) {
          UI.updateLoadProgress(100, 'lobby');
        } else {
          UI.updateLoadProgress(0, 'lobby');
          FrameDisplay.preloadAll(p => UI.updateLoadProgress(p, 'lobby'));
        }
      },
      render() {
        this.renderPlayers();
        this.renderSettings();
      },

      renderPlayers() {
        const list = document.getElementById('lobbyPlayerList');
        const count = document.getElementById('lobbyCount');
        const codeDisplay = document.getElementById('displayRoomCode');

        if (codeDisplay) {
          codeDisplay.textContent = MultiplayerEngine.roomCode || '----';
        }

        const bgOrder = ['bg-primary-fixed', 'bg-secondary-fixed', 'bg-tertiary-fixed', 'bg-primary-container'];

        if (list) {
          const playersHtml = GS.players.map((p, i) => {
            const isH = !!p.isHost;
            const rawAv = (p.avatar || (p.name && p.name.toLowerCase()) || 'aman');
            const avKey = String(rawAv).toLowerCase().replace(/[^a-z0-9]/g, '');
            const avConfig = (typeof AVATAR_MAP !== 'undefined' && AVATAR_MAP[avKey]) ? AVATAR_MAP[avKey] : { bg: bgOrder[i % bgOrder.length], img: 'avvtar/aman.svg', color: '#FF6B9D' };
            const safeName = SecurityUtil.escapeHtml(p.name || `Player ${i+1}`);
            const isMe = (MultiplayerEngine.isHost ? (p.isHost || p.id === MultiplayerEngine.playerId || i === 0) : (p.id === MultiplayerEngine.playerId || p.name === MultiplayerEngine.playerName));
            const canRemove = MultiplayerEngine.isHost && GS.players.length > 1 && !p.isHost && p.id !== MultiplayerEngine.playerId;

            return `
              <div class="bg-surface border-4 border-on-surface p-4 flex flex-col items-center justify-center relative neo-shadow rounded-xl transform transition-transform hover:-translate-y-1">
                ${isH ? `
                  <div class="absolute -top-3 -left-3 bg-neo-yellow border-2 border-on-surface px-2 py-0.5 font-label-bold text-[10px] uppercase flex items-center gap-1 z-10 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] font-bold">
                    <span class="material-symbols-outlined text-xs">workspace_premium</span> Host
                  </div>
                ` : ''}
                ${canRemove ? `
                  <button type="button" onclick="PlayerLobby.remove(${i})" class="absolute -top-2.5 -right-2.5 bg-[#ff6b6b] text-white hover:bg-red-600 border-2 border-on-surface w-6 h-6 rounded-full flex items-center justify-center text-xs font-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-y-[1px] transition-all z-10 cursor-pointer" title="Remove Player">✕</button>
                ` : ''}
                <div data-scene-player="${scenePlayerKey(p, GS.players)}" class="w-20 h-20 sm:w-24 sm:h-24 rounded-full border-4 border-on-surface overflow-hidden mb-3 flex items-center justify-center shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]" style="background-color: ${avConfig.color};">
                  <img class="w-full h-full object-cover" src="${avConfig.img}" alt="${safeName}" onerror="this.onerror=null;this.src='avvtar/aman.svg'"/>
                </div>
                ${isMe ? `
                  <div class="relative w-full max-w-[140px] flex items-center group">
                    <input type="text"
                           class="w-full text-center font-black uppercase text-xs sm:text-sm px-2 py-1 border-2 border-on-surface rounded-lg shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] focus:outline-none focus:ring-2 focus:ring-black transition-all cursor-text font-sans"
                           style="background-color: ${avConfig.color}; color: #1a1a1a;"
                           value="${safeName}"
                           maxlength="14"
                           placeholder="Name..."
                           title="Click to change player name"
                           onfocus="this.select()"
                           onchange="PlayerLobby.renamePlayer(${i}, this.value)"
                           onblur="PlayerLobby.renamePlayer(${i}, this.value)"
                           onkeydown="if(event.key==='Enter') this.blur();"
                    />
                    <span class="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] pointer-events-none opacity-60 group-hover:opacity-100 transition-opacity">✏️</span>
                  </div>
                ` : `
                  <div class="border-2 border-on-surface px-3 py-1 rounded-lg font-headline-sm text-sm sm:text-base uppercase font-black tracking-wide text-on-surface truncate max-w-full text-center shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]" style="background-color: ${avConfig.color};">
                    ${safeName}
                  </div>
                `}
                <div data-player-load-status="${i}" class="mt-2.5 ${p.loaded ? 'bg-[#86EFAC] text-[#14532D]' : 'bg-[#FEF08A] text-[#854D0E]'} border-2 border-on-surface px-2.5 py-0.5 rounded-full font-label-bold text-[10px] uppercase font-black flex items-center gap-1 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                  ${p.loaded ? '<span>✅ READY</span>' : `<span>⏳ LOADING (${p.loadProgress || 0}%)...</span>`}
                </div>
              </div>
            `;
          }).join('');

          const emptySlotsCount = Math.max(0, 4 - GS.players.length);
          const emptySlotsHtml = Array.from({ length: emptySlotsCount }, (_, idx) => {
            const slotIdx = GS.players.length + idx;
            const hideOnMobile = slotIdx >= 2 ? 'hidden sm:flex' : '';
            return `
              <div class="border-4 border-dashed border-outline/40 rounded-xl p-4 flex flex-col items-center justify-center h-36 opacity-40 ${hideOnMobile}">
                <span class="material-symbols-outlined text-4xl text-outline">person_add</span>
                <span class="font-label-bold text-[9px] uppercase font-bold text-outline mt-1">Empty Slot</span>
              </div>
            `;
          }).join('');

          list.innerHTML = playersHtml + emptySlotsHtml;
        }

        if (count) {
          count.textContent = `${GS.players.length} / 10 Players`;
        }
      },

      renderSettings() {
        // Settings sync
        const settings = MultiplayerEngine.hostSettings || {
          category: 'all', categories: ['frames', 'eyes', 'plot'], roundsByMode: { frames: 20, eyes: 10, plot: 10 },
          rounds: 40,
          timer: 20
        };

        const activeCategories = (settings.categories || ['frames', 'eyes', 'plot']).map(c => c === 'dialogue' ? 'plot' : c);
        const counts = settings.roundsByMode || { frames: 20, eyes: 10, plot: 10 };
        if (counts.plot === undefined && counts.dialogue !== undefined) counts.plot = counts.dialogue;

        const modeColors = {
          frames: { active: '#cae6ff', inactive: '#f4f4ee' },
          eyes: { active: '#2ecc71', inactive: '#f4f4ee' },
          plot: { active: '#f1c40f', inactive: '#f4f4ee' },
          dialogue: { active: '#f1c40f', inactive: '#f4f4ee' }
        };

        ['frames', 'eyes', 'plot'].forEach(mode => {
          const badge = document.getElementById(`modeBadge-${mode}`);
          const card = document.getElementById(`modeCard-${mode}`);
          const dot = document.getElementById(`modeStatusDot-${mode}`);
          const isActive = activeCategories.includes(mode) && (Number(counts[mode]) > 0);

          if (badge) {
            if (isActive) {
              badge.style.backgroundColor = modeColors[mode].active;
              badge.style.opacity = '1';
              badge.classList.remove('opacity-50', 'border-dashed');
              badge.classList.add('neo-shadow-sm');
            } else {
              badge.style.backgroundColor = modeColors[mode].inactive;
              badge.style.opacity = '0.55';
              badge.classList.add('opacity-50', 'border-dashed');
              badge.classList.remove('neo-shadow-sm');
            }
          }

          if (card) {
            if (isActive) {
              card.classList.remove('opacity-60', 'bg-surface-variant/40');
              card.classList.add('bg-surface');
            } else {
              card.classList.add('opacity-60', 'bg-surface-variant/40');
              card.classList.remove('bg-surface');
            }
          }
          if (dot) {
            dot.className = isActive 
              ? 'w-2.5 h-2.5 rounded-full border border-on-surface bg-neo-green shrink-0' 
              : 'w-2.5 h-2.5 rounded-full border border-on-surface bg-outline/40 shrink-0';
          }
        });

        // Update Rounds Per Mode Number Display
        const rFrames = document.getElementById('hostFramesRoundsBtn');
        const rEyes = document.getElementById('hostEyesRoundsBtn');
        const rPlot = document.getElementById('hostPlotRoundsBtn') || document.getElementById('hostDialogueRoundsBtn');
        if (rFrames) rFrames.textContent = (counts.frames !== undefined) ? counts.frames : 20;
        if (rEyes) rEyes.textContent = (counts.eyes !== undefined) ? counts.eyes : 10;
        const plotVal = (counts.plot !== undefined) ? counts.plot : ((counts.dialogue !== undefined) ? counts.dialogue : 10);
        if (rPlot) rPlot.textContent = plotVal;

        // Update Total Rounds in Settings Header
        const totalR = (settings.roundsByMode ? Object.values(settings.roundsByMode).reduce((a, b) => a + b, 0) : settings.rounds) || 40;
        const totalBadge = document.getElementById('gameSettingsTotalBadge');
        if (totalBadge) totalBadge.textContent = `${totalR} Rounds`;


        // Update Timer button
        const timerBtnText = document.getElementById('hostTimerBtnText');
        if (timerBtnText) timerBtnText.textContent = `${settings.timer || 20}s`;

        // Update Match Info
        const infoMode = document.getElementById('matchInfoMode');
        const infoTotal = document.getElementById('matchInfoTotalRounds');
        const infoDuration = document.getElementById('matchInfoDuration');

        if (infoMode) {
          if (activeCategories.length >= 3 || settings.category === 'all') infoMode.textContent = 'Mixed Mode';
          else if (activeCategories.length === 1) {
            const map = { frames: 'Frame Mode', eyes: 'Eyes Mode', plot: 'Plot Mode', dialogue: 'Plot Mode' };
            infoMode.textContent = map[activeCategories[0]] || 'Custom Mode';
          } else {
            infoMode.textContent = activeCategories.map(c => c.charAt(0).toUpperCase() + c.slice(1)).join(' + ');
          }
        }
        if (infoTotal) infoTotal.textContent = totalR;
        if (infoDuration) {
          const estMins = Math.max(1, Math.ceil((totalR * ((settings.timer || 20) + 5)) / 60));
          infoDuration.textContent = `~ ${estMins} Min`;
        }
        this.renderReadiness();
      },

      renderReadiness() {
        const startBtn = document.getElementById('lobbyStartBtn');
        const mobileStartBtn = document.getElementById('mobileLobbyStartBtn');
        const startText = document.getElementById('lobbyStartBtnText');
        const mobileStartText = document.getElementById('mobileLobbyStartBtnText');

        const infoReady = document.getElementById('matchInfoPlayersReady');
        const readyCount = GS.players.filter(p => p.loaded === true || GS.framesLoaded).length;
        if (infoReady) setTextIfChanged(infoReady, `${readyCount} / ${GS.players.length || 1}`);

        // Update Start Buttons - ONLY enabled when EVERY player's assets are 100% loaded!
        const isHost = MultiplayerEngine.isHost;
        const allLoaded = GS.players.length >= 1 && (GS.framesLoaded || GS.players.every(p => p.loaded === true));
        const preparingIntro = Boolean(MultiplayerEngine._matchStart);
        const canStart = isHost && !preparingIntro && allLoaded && (!MultiplayerEngine.roomCode || MultiplayerEngine.isConnected);

        [startBtn, mobileStartBtn].forEach(btn => {
          if (!btn) return;
          btn.disabled = !canStart;
          btn.style.opacity = canStart ? '1' : '0.6';
          btn.style.cursor = canStart ? 'pointer' : 'not-allowed';
        });

        let label = 'Start Match';
        if (preparingIntro) {
          label = 'PREPARING INTRO…';
        } else if (!allLoaded) {
          label = `⏳ WAITING FOR ASSETS... (${readyCount}/${GS.players.length} READY)`;
        } else if (isHost && !MultiplayerEngine.isConnected) {
          label = 'CONNECTING TO ROOM...';
        } else if (!isHost) {
          label = '⌛ WAITING FOR HOST TO START...';
        } else {
          label = '🎮 START MATCH 🚀';
        }

        if (startText) setTextIfChanged(startText, label);
        if (mobileStartText) setTextIfChanged(mobileStartText, label);
      },

      _repeatTimer: null,
      _repeatInterval: null,
      _isRepeating: false,

      startRepeat(type, modeOrDelta, deltaOrEvent) {
        if (!MultiplayerEngine.isHost) return;
        this.stopRepeat();
        this._isRepeating = false;

        let action;
        if (type === 'timer') {
          const delta = modeOrDelta;
          action = () => this.adjustTimer(delta);
        } else if (type === 'rounds') {
          const mode = modeOrDelta;
          const delta = deltaOrEvent;
          action = () => this.adjustRounds(mode, delta);
        }

        this._repeatTimer = setTimeout(() => {
          this._isRepeating = true;
          if (action) action();
          this._repeatInterval = setInterval(() => {
            if (action) action();
          }, 80);
        }, 320);

        const stopHandler = () => {
          this.stopRepeat();
          window.removeEventListener('pointerup', stopHandler, true);
          window.removeEventListener('pointercancel', stopHandler, true);
        };
        window.addEventListener('pointerup', stopHandler, true);
        window.addEventListener('pointercancel', stopHandler, true);
      },

      stopRepeat() {
        if (this._repeatTimer) {
          clearTimeout(this._repeatTimer);
          this._repeatTimer = null;
        }
        if (this._repeatInterval) {
          clearInterval(this._repeatInterval);
          this._repeatInterval = null;
        }
      },

      applyPreset(preset) {
        if (!MultiplayerEngine.isHost) return;
        SoundManager.playClick();
        if (!MultiplayerEngine.hostSettings) {
          MultiplayerEngine.hostSettings = {
            category: 'all', categories: ['frames', 'eyes', 'plot'], roundsByMode: { frames: 20, eyes: 10, plot: 10 },
            rounds: 40,
            timer: 20
          };
        }
        const s = MultiplayerEngine.hostSettings;
        s.categories = ['frames', 'eyes', 'plot'];
        if (preset === 'quick') {
          s.roundsByMode = { frames: 5, eyes: 5, plot: 5 };
        } else if (preset === 'classic') {
          s.roundsByMode = { frames: 10, eyes: 5, plot: 5 };
        } else if (preset === 'long') {
          s.roundsByMode = { frames: 15, eyes: 8, plot: 8 };
        } else if (preset === 'max') {
          s.roundsByMode = { frames: 20, eyes: 10, plot: 10 };
        }
        s.rounds = Object.values(s.roundsByMode).reduce((a, b) => a + b, 0);
        MultiplayerEngine.sendEvent('UPDATE_HOST_SETTINGS', { settings: s });
        this.render();
      },

      toggleMode(mode) {
        if (!MultiplayerEngine.isHost) return;
        if (mode === 'dialogue') mode = 'plot';
        SoundManager.playClick();
        if (!MultiplayerEngine.hostSettings) {
          MultiplayerEngine.hostSettings = {
            category: 'all', categories: ['frames', 'eyes', 'plot'], roundsByMode: { frames: 20, eyes: 10, plot: 10 },
            rounds: 40,
            timer: 20
          };
        }
        const s = MultiplayerEngine.hostSettings;
        if (!s.categories) s.categories = ['frames', 'eyes', 'plot'];
        s.categories = s.categories.map(c => c === 'dialogue' ? 'plot' : c);
        if (!s.roundsByMode) s.roundsByMode = { frames: 20, eyes: 10, plot: 10 };
        if (s.roundsByMode.plot === undefined && s.roundsByMode.dialogue !== undefined) s.roundsByMode.plot = s.roundsByMode.dialogue;

        if (s.categories.includes(mode) && (s.roundsByMode[mode] > 0)) {
          // Disable mode
          if (s.categories.length > 1) {
            s.categories = s.categories.filter(c => c !== mode);
            s.roundsByMode[mode] = 0;
          }
        } else {
          // Enable mode
          if (!s.categories.includes(mode)) s.categories.push(mode);
          if (s.roundsByMode[mode] === 0) s.roundsByMode[mode] = (mode === 'frames' ? 20 : 10);
        }
        s.rounds = Object.values(s.roundsByMode).reduce((a, b) => a + b, 0);
        if (s.categories.length === 3) s.category = 'all';
        else if (s.categories.length === 1) s.category = s.categories[0];
        else s.category = 'mixed';

        MultiplayerEngine.sendEvent('UPDATE_HOST_SETTINGS', { settings: s });
        this.render();
      },

      adjustRounds(mode, delta) {
        if (!MultiplayerEngine.isHost) return;
        if (mode === 'dialogue') mode = 'plot';
        if (!MultiplayerEngine.hostSettings) {
          MultiplayerEngine.hostSettings = {
            category: 'all',
            categories: ['frames', 'eyes', 'plot'],
            roundsByMode: { frames: 20, eyes: 10, plot: 10 },
            rounds: 40,
            timer: 20
          };
        }
        const s = MultiplayerEngine.hostSettings;
        if (!s.roundsByMode) s.roundsByMode = { frames: 20, eyes: 10, plot: 10 };
        if (s.roundsByMode.plot === undefined && s.roundsByMode.dialogue !== undefined) s.roundsByMode.plot = s.roundsByMode.dialogue;
        if (!s.categories) s.categories = ['frames', 'eyes', 'plot'];
        s.categories = s.categories.map(c => c === 'dialogue' ? 'plot' : c);

        let current = Number(s.roundsByMode[mode]) || 0;
        const maxRounds = mode === 'frames' ? 20 : 10;
        const next = Math.max(0, Math.min(maxRounds, current + delta));
        if (next === current) return;
        SoundManager.playClick();
        current = next;
        s.roundsByMode[mode] = current;

        if (current > 0 && !s.categories.includes(mode)) {
          s.categories.push(mode);
        } else if (current === 0 && s.categories.includes(mode) && s.categories.length > 1) {
          s.categories = s.categories.filter(c => c !== mode);
        }

        s.rounds = Object.values(s.roundsByMode).reduce((a, b) => a + b, 0);
        if (s.categories.length === 3) s.category = 'all';
        else if (s.categories.length === 1) s.category = s.categories[0];
        else s.category = 'mixed';

        if (typeof MultiplayerEngine.syncHostSettingsDebounced === 'function') {
          MultiplayerEngine.syncHostSettingsDebounced();
        } else {
          MultiplayerEngine.sendEvent('UPDATE_HOST_SETTINGS', { settings: s });
          }
        this.renderSettings();
      },

      cycleRounds(mode) {
        this.adjustRounds(mode, 1);
      },

      adjustTimer(delta) {
        if (!MultiplayerEngine.isHost) return;
        if (!MultiplayerEngine.hostSettings) {
          MultiplayerEngine.hostSettings = {
            category: 'all', categories: ['frames', 'eyes', 'plot'], roundsByMode: { frames: 20, eyes: 10, plot: 10 },
            rounds: 40,
            timer: 20
          };
        }
        const current = Number(MultiplayerEngine.hostSettings.timer) || 20;
        const newTimer = Math.max(1, Math.min(180, current + delta));
        if (newTimer === current) return;
        SoundManager.playClick();
        MultiplayerEngine.hostSettings.timer = newTimer;
        if (typeof MultiplayerEngine.syncHostSettingsDebounced === 'function') {
          MultiplayerEngine.syncHostSettingsDebounced();
        } else {
          MultiplayerEngine.sendEvent('UPDATE_HOST_SETTINGS', { settings: MultiplayerEngine.hostSettings });
          }
        this.renderSettings();
      },

      cycleTimer() {
        this.adjustTimer(1);
      },

      remove(i) {
        if (!MultiplayerEngine.isHost || GS.players.length <= 1) {
          SoundManager.playSkip();
          return;
        }
        SoundManager.playClick();
        const player = GS.players[i];
        if (!player) return;
        const idx = GS.players.indexOf(player);
        if (idx !== -1) GS.players.splice(idx, 1);
        MultiplayerEngine.sendEvent('PLAYER_KICKED', { targetPlayerId: player.id });
        this.render();
        UI.renderLB();
      },

      renamePlayer(i, newName) {
        const clean = (newName || '').trim();
        if (!clean) return;
        if (GS.players[i]) {
          GS.players[i].name = clean;
          const isH = MultiplayerEngine.isHost && (GS.players[i].isHost || i === 0);
          if (isH) {
            MultiplayerEngine.playerName = clean;
            localStorage.setItem('gtf_player_name', clean);
            MultiplayerEngine.sendEvent('UPDATE_PLAYER_NAME', { name: clean });
          } else {
            MultiplayerEngine.playerName = clean;
            localStorage.setItem('gtf_player_name', clean);
            MultiplayerEngine.sendEvent('UPDATE_PLAYER_NAME', {
              playerId: MultiplayerEngine.playerId,
              name: clean
            });
          }
          this.render();
        }
      },

      start() {
        if (MultiplayerEngine.isHost) {
          MultiplayerEngine.startMatch();
        }
      },

      back() {
        SoundManager.playClick();
        HowToAnswerGuide.stop();
        MultiplayerEngine.leaveRoom();
      }
    };

    /* ═══ PREMIUM SOUND DESIGN ENGINE (Synthesized, Ear-Safe, 60fps) ═══ */
    const SoundManager = {
      /* Universal play dispatcher */
      play(name) {
        if (!name) return;
        switch(name.toLowerCase()) {
          case 'click': this.playClick(); break;
          case 'correct': case 'selplayer': this.playSelPlayer(); break;
          case 'wrong': case 'skip': this.playSkip(); break;
          case 'reveal': this.playReveal(); break;
          case 'scoring': this.playScoring(); break;
          case 'winner': case 'fanfare': this.playWinner(); break;
          case 'start': case 'gamestart': this.playGameStart(); break;
          case 'transition': this.playTransition(); break;
          case 'tick': this.playTick(); break;
          case 'tickwarn': this.playTickWarn(); break;
          default:
            const fn = 'play' + name.charAt(0).toUpperCase() + name.slice(1);
            if (typeof this[fn] === 'function') this[fn]();
            break;
        }
      },

      ctx: null,
      masterGain: null,
      limiter: null,
      vol: 0.25,
      muted: false,
      _lastClickTime: 0,
      soundConfig: {},

      /* ── Per-sound config ── */
      _defaultCfg: () => ({ enabled: true, pitch: 1, speed: 1, style: 'default' }),
      _sc(name) {
        if (!this.soundConfig) this.soundConfig = {};
        if (!this.soundConfig[name]) this.soundConfig[name] = SoundManager._defaultCfg();
        return this.soundConfig[name];
      },
      _ok(name) { return !this.muted && this._sc(name).enabled; },

      /* ── Audio Engine Initialization with Ear-Safe Master Bus ── */
      init(resume = true) {
        if (!this.ctx) {
          const AudioContextClass = window.AudioContext || window.webkitAudioContext;
          if (!AudioContextClass) return;
          this.ctx = new AudioContextClass();

          // Master Gain Stage
          this.masterGain = this.ctx.createGain();

          // Restore saved volume preference
          try {
            const savedVol = localStorage.getItem('gtf_sound_vol');
            if (savedVol !== null) this.vol = Math.max(0, Math.min(1, parseFloat(savedVol)));
            const savedMuted = localStorage.getItem('gtf_sound_muted');
            if (savedMuted !== null) this.muted = savedMuted === 'true';
          } catch(e){}

          this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.vol, this.ctx.currentTime);

          // Professional Dynamics Compressor (Prevents ear fatigue & distortion)
          this.limiter = this.ctx.createDynamicsCompressor();
          this.limiter.threshold.setValueAtTime(-6, this.ctx.currentTime);
          this.limiter.knee.setValueAtTime(10, this.ctx.currentTime);
          this.limiter.ratio.setValueAtTime(12, this.ctx.currentTime);
          this.limiter.attack.setValueAtTime(0.003, this.ctx.currentTime);
          this.limiter.release.setValueAtTime(0.15, this.ctx.currentTime);

          // Connect Chain: Source -> MasterGain -> Limiter -> Output
          this.masterGain.connect(this.limiter);
          this.limiter.connect(this.ctx.destination);
        }
        if (resume && this.ctx?.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      },
      _ensure() {
        if (!this.ctx || (this.ctx.state === 'suspended' && navigator.userActivation?.hasBeenActive)) this.init();
      },

      /* ── Clean Tone & Oscillator Synthesizer ── */
      tone({ f = 440, d = 0.15, type = 'sine', v = 0.8, a = 0.008, dec = 0.06, sus = 0.3, rel = 0.08 }) {
        if (this.muted) return; this._ensure();
        if (!this.ctx || !this.masterGain) return;
        const c = this.ctx, t = c.currentTime;
        const o = c.createOscillator(), g = c.createGain();
        o.type = type;
        o.frequency.setValueAtTime(Math.max(20, f), t);

        const A = Math.max(0.002, a);
        const dur = Math.max(d, A + dec + rel + 0.02);
        const susT = Math.max(A + dec, dur - rel);

        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(Math.max(0.0001, v), t + A);
        g.gain.linearRampToValueAtTime(Math.max(0.0001, v * sus), t + A + dec);
        g.gain.setValueAtTime(Math.max(0.0001, v * sus), t + susT);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

        o.connect(g);
        g.connect(this.masterGain);
        o.onended = () => { try { o.disconnect(); g.disconnect(); } catch(e){} };
        o.start(t);
        o.stop(t + dur + 0.03);
      },

      /* ── Soft Tactile Noise Generator (Crisp Physical Press Transient) ── */
      _noise(name, { vol = 0.2, hp = 2400, dur = 0.01 } = {}) {
        if (this.muted) return; this._ensure();
        if (!this.ctx || !this.masterGain) return;
        const c = this.ctx, cfg = this._sc(name), t = c.currentTime, D = Math.max(0.004, dur / cfg.speed);
        const buf = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * D)), c.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);

        const src = c.createBufferSource(); src.buffer = buf;
        const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = Math.max(100, hp * cfg.pitch);
        const g = c.createGain();
        g.gain.setValueAtTime(Math.max(0.0001, vol), t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + D);

        src.connect(f); f.connect(g); g.connect(this.masterGain);
        src.onended = () => { try { src.disconnect(); f.disconnect(); g.disconnect(); } catch(e){} };
        src.start(t);
      },

      /* ── Pitch Glide (Warm Resonant Body) ── */
      _glide(name, from, to, dur = 0.1, vol = 0.25, type = 'sine') {
        if (this.muted) return; this._ensure();
        if (!this.ctx || !this.masterGain) return;
        const c = this.ctx, cfg = this._sc(name), t = c.currentTime, D = Math.max(0.02, dur / cfg.speed);
        const o = c.createOscillator(), g = c.createGain();
        o.type = type;
        o.frequency.setValueAtTime(Math.max(20, from * cfg.pitch), t);
        o.frequency.exponentialRampToValueAtTime(Math.max(20, to * cfg.pitch), t + D);

        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(Math.max(0.0001, vol), t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + D);

        o.connect(g); g.connect(this.masterGain);
        o.onended = () => { try { o.disconnect(); g.disconnect(); } catch(e){} };
        o.start(t);
        o.stop(t + D + 0.02);
      },

      _thock(name, f = 190, vol = 0.28, dur = 0.09) { this._glide(name, f, f * 0.72, dur, vol, 'sine'); },
      _tap(name, f = 190, vol = 0.25, hp = 1800) { this._noise(name, { vol: vol * 0.75, hp }); this._thock(name, f, vol, 0.08); },

      /* ── Tactile Acoustic UI Sound Palette ── */
      playTick() {
        if (!this._ok('tick')) return;
        this._tap('tick', 320, 0.08, 2400);
      },

      playTickWarn() {
        if (!this._ok('tickWarn')) return;
        this._tap('tickWarn', 440, 0.12, 3200);
      },

      playClick() {
        if (!this._ok('click')) return;
        const now = performance.now();
        if (now - this._lastClickTime < 45) return; // Anti-spam debounce
        this._lastClickTime = now;
        this._noise('click', { vol: 0.18, hp: 2800, dur: 0.008 });
        this._glide('click', 220, 160, 0.07, 0.26, 'sine');
      },

      playHover() {
        if (!this._ok('hover')) return;
        this._noise('hover', { vol: 0.04, hp: 3600, dur: 0.006 });
      },

      playTap() {
        if (!this._ok('tap')) return;
        this._tap('tap', 210, 0.22, 2200);
      },

      playPop() {
        if (!this._ok('pop')) return;
        this._noise('pop', { vol: 0.1, hp: 3000, dur: 0.008 });
        this._thock('pop', 320, 0.22, 0.07);
      },

      playWhoosh() {
        if (!this._ok('whoosh')) return;
        this._noise('whoosh', { vol: 0.14, hp: 800, dur: 0.22 });
        this._glide('whoosh', 440, 140, 0.24, 0.15, 'sine');
      },

      playCountBeep(n) {
        if (!this._ok('countBeep')) return;
        const sm = this._sc('countBeep').speed;
        if (n > 0) {
          this._noise('countBeep', { vol: 0.14, hp: 2600, dur: 0.008 });
          this._thock('countBeep', 180 + (3 - n) * 35, 0.24, 0.12);
        } else {
          [0, 80, 160].forEach((dl, i) => setTimeout(() => {
            this._noise('countBeep', { vol: 0.12, hp: 3000, dur: 0.008 });
            this._thock('countBeep', 260 + i * 65, 0.26, 0.16);
          }, dl / sm));
        }
      },

      playGameStart() {
        if (!this._ok('gameStart')) return;
        const cfg = this._sc('gameStart');
        [160, 220, 294, 392].forEach((f, i) => setTimeout(() => {
          this._noise('gameStart', { vol: 0.14, hp: 2600, dur: 0.01 });
          this._thock('gameStart', f, 0.26, 0.14);
        }, i * 75 / cfg.speed));
        setTimeout(() => this._glide('gameStart', 330, 660, 0.28, 0.18, 'sine'), 320 / cfg.speed);
      },

      playSectionIntro() {
        if (!this._ok('sectionIntro')) return;
        const cfg = this._sc('sectionIntro');
        [180, 240, 320].forEach((f, i) => setTimeout(() => {
          this._noise('sectionIntro', { vol: 0.12, hp: 2400, dur: 0.01 });
          this._thock('sectionIntro', f, 0.25, 0.16);
        }, i * 90 / cfg.speed));
      },

      playRoundStart() {
        if (!this._ok('roundStart')) return;
        const cfg = this._sc('roundStart');
        this._tap('roundStart', 190, 0.26, 2000);
        setTimeout(() => this._thock('roundStart', 290, 0.28, 0.16), 110 / cfg.speed);
      },

      playFrameIn() {
        if (!this._ok('frameIn')) return;
        this._noise('frameIn', { vol: 0.08, hp: 2800, dur: 0.008 });
        this._glide('frameIn', 220, 440, 0.18, 0.18, 'sine');
      },

      playReveal() {
        if (!this._ok('reveal')) return;
        this._noise('reveal', { vol: 0.14, hp: 2200, dur: 0.012 });
        this._thock('reveal', 150, 0.26, 0.24);
        this.tone({ f: 330, d: 0.35, v: 0.2, type: 'triangle', a: 0.02, dec: 0.12, sus: 0.4, rel: 0.18 });
        setTimeout(() => this.tone({ f: 440, d: 0.45, v: 0.24, type: 'sine', a: 0.02, dec: 0.14, sus: 0.5, rel: 0.22 }), 60);
      },

      playScoring() {
        if (!this._ok('scoring')) return;
        const cfg = this._sc('scoring');
        this._thock('scoring', 220, 0.24, 0.12);
        setTimeout(() => this._thock('scoring', 294, 0.26, 0.14), 100 / cfg.speed);
      },

      playSelPlayer() {
        if (!this._ok('selPlayer')) return;
        const cfg = this._sc('selPlayer');
        [0, 70, 140].forEach((dl, i) => setTimeout(() => {
          this._noise('selPlayer', { vol: 0.14, hp: 2800, dur: 0.008 });
          this._thock('selPlayer', 180 + i * 60, 0.25, 0.12);
        }, dl / cfg.speed));
      },

      playSkip() {
        if (!this._ok('skip')) return;
        const cfg = this._sc('skip');
        this._noise('skip', { vol: 0.12, hp: 1600, dur: 0.01 });
        this._thock('skip', 190, 0.24, 0.14);
        setTimeout(() => this._thock('skip', 130, 0.22, 0.18), 70 / cfg.speed);
      },

      playTransition() {
        if (!this._ok('transition')) return;
        this._tap('transition', 240, 0.2, 2200);
      },

      playWinner() {
        if (!this._ok('winner')) return;
        const cfg = this._sc('winner');
        [220, 277, 330, 440, 554].forEach((f, i) => setTimeout(() => {
          this._noise('winner', { vol: 0.12, hp: 3000, dur: 0.01 });
          this.tone({ f, d: 0.35, v: 0.22, type: 'sine', a: 0.02, dec: 0.1, sus: 0.4, rel: 0.2 });
        }, i * 90 / cfg.speed));
      },

      /* ── Dialogue, UI & Transition Audio Synthesizers ── */
      playDialogueIn() {
        if (!this._ok('dialogueIn')) return;
        this._noise('dialogueIn', { vol: 0.1, hp: 2000, dur: 0.01 });
        this._glide('dialogueIn', 260, 390, 0.15, 0.2, 'sine');
      },

      playDivider() {
        if (!this._ok('divider')) return;
        this._tap('divider', 180, 0.15, 2400);
      },

      playFanfare() {
        if (!this._ok('fanfare')) return;
        this.playWinner();
      },

      playFlare() {
        if (!this._ok('flare')) return;
        this._noise('flare', { vol: 0.08, hp: 1200, dur: 0.15 });
        this._glide('flare', 300, 600, 0.2, 0.15, 'sine');
      },

      playHum() {
        if (!this._ok('hum')) return;
        this._glide('hum', 110, 110, 0.3, 0.08, 'triangle');
      },

      playSweepOut() {
        if (!this._ok('sweepOut')) return;
        this._noise('sweepOut', { vol: 0.12, hp: 1000, dur: 0.18 });
        this._glide('sweepOut', 520, 180, 0.2, 0.18, 'sine');
      },

      playTagline() {
        if (!this._ok('tagline')) return;
        this._tap('tagline', 240, 0.18, 2600);
      },

      playTyping() {
        if (!this._ok('typing')) return;
        this._noise('typing', { vol: 0.06, hp: 3200, dur: 0.005 });
        this._thock('typing', 240 + Math.random() * 80, 0.15, 0.04);
      },

      /* ── User Accessibility Controls & Settings ── */
      toggleMute() {
        this.muted = !this.muted;
        try { localStorage.setItem('gtf_sound_muted', String(this.muted)); } catch(e){}
        if (this.masterGain && this.ctx) {
          this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.vol, this.ctx.currentTime);
        }
        const b = document.getElementById('sndBtn');
        if (b) {
          b.innerHTML = this.muted ? '<svg class="svg-icon"><use href="#icon-volume-x" /></svg>' : '<svg class="svg-icon"><use href="#icon-volume-2" /></svg>';
          b.classList.toggle('muted', this.muted);
        }
        if (!this.muted) this.init();
      },

      setVolume(v) {
        this.vol = Math.max(0, Math.min(1, v));
        try { localStorage.setItem('gtf_sound_vol', String(this.vol)); } catch(e){}
        if (this.masterGain && this.ctx && !this.muted) {
          this.masterGain.gain.setValueAtTime(this.vol, this.ctx.currentTime);
        }
      },

      resetSounds() {
        this.soundConfig = {};
      }
    };

    // Prepare the graph after the initial paint. Start playback only on user input.
    const prepareAudio = () => {
      if (!SoundManager.ctx && activeScreen.value === 'homeScreen') {
        try { SoundManager.init(false); } catch (error) {
          console.warn('Audio preparation unavailable:', error.message);
        }
      }
    };
    if ('requestIdleCallback' in window) window.requestIdleCallback(prepareAudio, { timeout: 300 });
    else window.setTimeout(prepareAudio, 40);

    document.addEventListener('click', () => SoundManager.init(), { once: true });
    document.addEventListener('keydown', () => SoundManager.init(), { once: true });

    /* ═══ GAME STATE ═══ */
    const GS = matchState;

    const sectionIcons = ['<svg class="svg-icon"><use href="#icon-clapperboard" /></svg>', '<svg class="svg-icon"><use href="#icon-video" /></svg>', '<svg class="svg-icon"><use href="#icon-message-circle" /></svg>', '<svg class="svg-icon"><use href="#icon-tv" /></svg>', '<svg class="svg-icon"><use href="#icon-smile" /></svg>', '<svg class="svg-icon"><use href="#icon-tent" /></svg>', '<svg class="svg-icon"><use href="#icon-palette" /></svg>', '<svg class="svg-icon"><use href="#icon-gamepad-2" /></svg>', '<svg class="svg-icon"><use href="#icon-target" /></svg>', '<svg class="svg-icon"><use href="#icon-music" /></svg>', '<svg class="svg-icon"><use href="#icon-audio-lines" /></svg>'];
    const taglines = ['Get Ready!', 'Here We Go!', 'Eyes on Screen!', 'Think Fast!', 'Can You Guess?'];

    /* ═══ STATE MACHINE ═══ */
    /* ═══ AVATAR HELPER ═══ */
    function renderAvatar(p, type) {
      const safeName = SecurityUtil.escapeHtml(p && p.name || '');
      const rawAv = (p && (p.avatar || (p.name && p.name.toLowerCase())) || 'aman');
      const avKey = String(rawAv).toLowerCase().replace(/[^a-z0-9]/g, '');

      let avSrc = (p && p.avatarImg) || '';
      if (!avSrc && typeof AVATAR_MAP !== 'undefined' && AVATAR_MAP[avKey]) {
        avSrc = AVATAR_MAP[avKey].img;
      }
      if (!avSrc) {
        avSrc = 'avvtar/aman.svg';
      }

      return `<img src="${SecurityUtil.escapeHtml(avSrc)}" alt="${safeName}" class="av-img-elem" style="width:100%;height:100%;max-width:100%;max-height:100%;object-fit:cover;object-position:center;border-radius:50%;display:block;" onerror="this.onerror=null;this.src='avvtar/aman.svg';">`;
    }
    window.renderAvatar = renderAvatar;

    function playerKey(p) {
      return [p && p.id || '', p && p.name || '', p && p.avatar || '', p && p.avatarImg || ''].join('::');
    }

    function scenePlayerKey(player, players) {
      return SecurityUtil.escapeHtml(player.id || `local-${players.indexOf(player)}`);
    }

    const PaletteManager = {
      framePalettesEnabled: true,
      _palettes: new Map(),
      defaults: {
        '--bg-dark': '#e9e4ff',
        '--bg-light': '#ffe9f3',
        '--neon-pink': '#ff7eb6',
        '--neon-blue': '#57c3e0',
        '--neon-purple': '#a06bd6',
        '--gold': '#f0a828',
        '--teal': '#3fb9ad',
        /* clay-pastel frame-adaptive vars (default = clay theme) */
        '--frame-bg-1': '#e9e4ff',
        '--frame-bg-2': '#ffe9f3',
        '--frame-accent': '#ff9ecb',
        '--frame-accent-2': '#c3a9e6'
      },
      /* force hue from a colour, but clamp saturation/lightness to stay clay-soft */
      _pastel(rgb, s, l) {
        const hsl = this._rgbToHsl(rgb);
        return this._hslToRgb({ h: hsl.h, s, l });
      },
      apply(vars) {
        const root = document.documentElement;
        Object.entries(vars).forEach(([key, val]) => root.style.setProperty(key, val));
      },
      reset() {
        this.apply(this.defaults);
      },
      fromImage(img) {
        if (!this.framePalettesEnabled) return;
        const key = img.currentSrc || img.src;
        const cached = this._palettes.get(key);
        if (cached) { this.apply(cached); return; }
        try {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) return;

          const w = 48, h = 48;
          canvas.width = w;
          canvas.height = h;
          ctx.drawImage(img, 0, 0, w, h);

          const data = ctx.getImageData(0, 0, w, h).data;
          const buckets = new Map();
          let totalR = 0, totalG = 0, totalB = 0, totalWeight = 0;

          for (let i = 0; i < data.length; i += 16) {
            const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
            if (a < 180) continue;
            const max = Math.max(r, g, b), min = Math.min(r, g, b);
            if (max < 22 || min > 238) continue;

            const sat = max === 0 ? 0 : (max - min) / max;
            const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
            const weight = 0.45 + sat * 1.8 + (lum > 45 && lum < 215 ? 0.8 : 0);
            const key = `${Math.round(r / 32) * 32},${Math.round(g / 32) * 32},${Math.round(b / 32) * 32}`;
            const bucket = buckets.get(key) || { r: 0, g: 0, b: 0, w: 0, score: 0 };

            bucket.r += r * weight;
            bucket.g += g * weight;
            bucket.b += b * weight;
            bucket.w += weight;
            bucket.score += weight * (0.6 + sat);
            buckets.set(key, bucket);

            totalR += r * weight;
            totalG += g * weight;
            totalB += b * weight;
            totalWeight += weight;
          }

          if (!totalWeight || !buckets.size) return;

          const colors = [...buckets.values()]
            .map(c => this._boost({ r: c.r / c.w, g: c.g / c.w, b: c.b / c.w }, 1.18, 1.08, c.score))
            .sort((a, b) => b.score - a.score);

          const primary = colors[0];
          const secondary = this._pickDistinct(colors, primary, 44) || this._rotate(primary, 110);
          const tertiary = this._pickDistinct(colors, primary, 78, secondary) || this._rotate(primary, -95);
          const average = this._boost({ r: totalR / totalWeight, g: totalG / totalWeight, b: totalB / totalWeight }, 0.8, 0.58);
          const dark = this._shade(average, 0.18);
          const light = this._shade(average, 0.32);
          const goldish = this._warm(primary, secondary);

          const palette = {
            '--bg-dark': this._hex(dark),
            '--bg-light': this._hex(light),
            '--neon-pink': this._hex(primary),
            '--neon-blue': this._hex(secondary),
            '--neon-purple': this._hex(tertiary),
            '--gold': this._hex(goldish),
            '--teal': this._hex(this._rotate(secondary, 34)),
            /* clay-soft tints derived from the frame — hue follows the image,
               lightness stays high so the page keeps its pastel clay feel */
            '--frame-bg-1': this._hex(this._pastel(primary, 0.46, 0.89)),
            '--frame-bg-2': this._hex(this._pastel(secondary, 0.44, 0.82)),
            '--frame-accent': this._hex(this._pastel(primary, 0.74, 0.73)),
            '--frame-accent-2': this._hex(this._pastel(secondary, 0.64, 0.70))
          };
          if (key) this._palettes.set(key, palette);
          this.apply(palette);
        } catch (e) {
          console.warn('Could not extract frame palette:', e);
        }
      },
      _boost(color, satMul, lightMul, score = 0) {
        const hsl = this._rgbToHsl(color);
        hsl.s = Math.min(0.92, Math.max(0.42, hsl.s * satMul));
        hsl.l = Math.min(0.68, Math.max(0.42, hsl.l * lightMul));
        return { ...this._hslToRgb(hsl), score };
      },
      _shade(color, amount) {
        const hsl = this._rgbToHsl(color);
        hsl.s = Math.min(0.55, hsl.s * 0.9);
        hsl.l = amount;
        return this._hslToRgb(hsl);
      },
      _warm(a, b) {
        const ah = this._rgbToHsl(a), bh = this._rgbToHsl(b);
        const hue = ah.h >= 25 && ah.h <= 70 ? ah.h : (bh.h >= 25 && bh.h <= 70 ? bh.h : 43);
        return this._hslToRgb({ h: hue, s: 0.88, l: 0.58 });
      },
      _rotate(color, deg) {
        const hsl = this._rgbToHsl(color);
        hsl.h = (hsl.h + deg + 360) % 360;
        hsl.s = Math.min(0.9, Math.max(0.5, hsl.s));
        hsl.l = Math.min(0.65, Math.max(0.46, hsl.l));
        return this._hslToRgb(hsl);
      },
      _pickDistinct(colors, base, minHue, other) {
        const baseHue = this._rgbToHsl(base).h;
        const otherHue = other ? this._rgbToHsl(other).h : null;
        return colors.find(c => {
          const hue = this._rgbToHsl(c).h;
          const d1 = this._hueDist(hue, baseHue);
          const d2 = otherHue === null ? 999 : this._hueDist(hue, otherHue);
          return d1 >= minHue && d2 >= 28;
        });
      },
      _hueDist(a, b) {
        const d = Math.abs(a - b);
        return Math.min(d, 360 - d);
      },
      _hex({ r, g, b }) {
        return '#' + [r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
      },
      _rgbToHsl({ r, g, b }) {
        r /= 255; g /= 255; b /= 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        let h = 0, s = 0;
        const l = (max + min) / 2;
        if (max !== min) {
          const d = max - min;
          s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
          switch (max) {
            case r: h = (g - b) / d + (g < b ? 6 : 0); break;
            case g: h = (b - r) / d + 2; break;
            default: h = (r - g) / d + 4;
          }
          h *= 60;
        }
        return { h, s, l };
      },
      _hslToRgb({ h, s, l }) {
        const c = (1 - Math.abs(2 * l - 1)) * s;
        const x = c * (1 - Math.abs((h / 60) % 2 - 1));
        const m = l - c / 2;
        let r = 0, g = 0, b = 0;
        if (h < 60) { r = c; g = x; }
        else if (h < 120) { r = x; g = c; }
        else if (h < 180) { g = c; b = x; }
        else if (h < 240) { g = x; b = c; }
        else if (h < 300) { r = x; b = c; }
        else { r = c; b = x; }
        return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
      }
    };

    const SM = {
      get() { return GS.currentPhase; },
      set(p) {
        GS.currentPhase = p;
        const ind = document.getElementById('stateInd');
        if (ind) {
          const hideIndicator = p === GS.PHASES.ROUND_ACTIVE || p === GS.PHASES.JUDGE_PHASE;
          ind.textContent = hideIndicator ? '' : p.replace(/_/g, ' ');
          ind.className = 'state-ind ' + p.toLowerCase().replace(/_/g, '-');
          ind.style.display = hideIndicator ? 'none' : '';
        }
        const jb = document.getElementById('judgeBadge');
        if (jb) jb.classList.toggle('jp', p === GS.PHASES.JUDGE_PHASE);
        const tl = document.getElementById('timerLbl');
        if (tl) { tl.classList.toggle('jp', p === GS.PHASES.JUDGE_PHASE); tl.classList.toggle('sp', p === GS.PHASES.SCORING_PHASE); }
      },
      is(p) { return GS.currentPhase === p; }
    };

    /* ═══ TIMER ═══ */
    const TC = createTC({ get GS() { return GS }, get SoundManager() { return SoundManager }, timerSeconds });

    /* ═══ SCORES ═══ */
    const Scores = createScores({ get GS() { return GS }, get UI() { return UI }, get MultiplayerEngine() { return MultiplayerEngine }, get SoundManager() { return SoundManager } });

    /* ═══ JUDGES ═══ */
    const Judges = createJudges({ get GS() { return GS }, get UI() { return UI }, get SoundManager() { return SoundManager }, get renderAvatar() { return renderAvatar }, get SecurityUtil() { return SecurityUtil } });

    /* ═══ UI ═══ */

    /* ══════════════════════════════════════════════════════════════════
       SMART FUZZY MATCHER (Levenshtein Distance + Article/Year Normalization)
       ══════════════════════════════════════════════════════════════════ */
    const FuzzyMatcher = answerMatcher;

    /* ══════════════════════════════════════════════════════════════════
       CLOUD WEBSOCKET REALTIME MULTIPLAYER ENGINE (CROSS-DEVICE SYNC)
       ══════════════════════════════════════════════════════════════════ */

    /* ══════════════════════════════════════════════════════════════════
       CHAT ENGINE (LIVE CHAT & GUESS STREAM WITH SPOILER SHIELD)
       ══════════════════════════════════════════════════════════════════ */
    const ChatEngine = {
      unreadCount: 0,
      isMobileDrawerOpen: false,
      messages: new Map(),

      init() {
        // Chat engine ready
      },

      getCurrentRoundAnswer() {
        // For host, use authoritative playlist
        if (MultiplayerEngine.isHost && MultiplayerEngine.currentPlaylist && MultiplayerEngine.currentPlaylist[MultiplayerEngine.currentPlayIndex]) {
          const f = MultiplayerEngine.currentPlaylist[MultiplayerEngine.currentPlayIndex];
          if (f && f.answer) return f.answer;
        }
        // For clients (or fallback), prioritize the current frame broadcast by host
        if (MultiplayerEngine.currentClientFrame) {
          if (MultiplayerEngine.currentClientFrame.answer) return MultiplayerEngine.currentClientFrame.answer;
          const targetContent = MultiplayerEngine.currentClientFrame.content;
          const targetId = MultiplayerEngine.currentClientFrame.id;
          const targetDialogue = MultiplayerEngine.currentClientFrame.dialogue;
          const targetPlot = MultiplayerEngine.currentClientFrame.plot;
          if (Array.isArray(GS.sections)) {
            for (const sec of GS.sections) {
              if (!sec || !sec.frames) continue;
              const match = sec.frames.find(f => (targetId && f.id === targetId) || (targetContent && f.content === targetContent) || (targetDialogue && f.dialogue === targetDialogue) || (targetPlot && f.plot === targetPlot));
              if (match && match.answer) return match.answer;
            }
          }
        }
        // Host/local fallback
        if (MultiplayerEngine.currentPlaylist && MultiplayerEngine.currentPlaylist[MultiplayerEngine.currentPlayIndex]) {
          const f = MultiplayerEngine.currentPlaylist[MultiplayerEngine.currentPlayIndex];
          if (f && f.answer) return f.answer;
        }
        const ansTitle = document.getElementById('ansTitle');
        if (ansTitle && ansTitle.textContent.trim()) {
          return ansTitle.textContent.trim();
        }
        return null;
      },

      getCurrentRoundAliases() {
        // For host, use authoritative playlist
        if (MultiplayerEngine.isHost && MultiplayerEngine.currentPlaylist && MultiplayerEngine.currentPlaylist[MultiplayerEngine.currentPlayIndex]) {
          const f = MultiplayerEngine.currentPlaylist[MultiplayerEngine.currentPlayIndex];
          if (f && Array.isArray(f.aliases)) return f.aliases;
        }
        // For clients (or fallback), prioritize current frame broadcast by host
        if (MultiplayerEngine.currentClientFrame) {
          if (Array.isArray(MultiplayerEngine.currentClientFrame.aliases)) return MultiplayerEngine.currentClientFrame.aliases;
          const targetContent = MultiplayerEngine.currentClientFrame.content;
          const targetId = MultiplayerEngine.currentClientFrame.id;
          const targetDialogue = MultiplayerEngine.currentClientFrame.dialogue;
          const targetPlot = MultiplayerEngine.currentClientFrame.plot;
          if (Array.isArray(GS.sections)) {
            for (const sec of GS.sections) {
              if (!sec || !sec.frames) continue;
              const match = sec.frames.find(f => (targetId && f.id === targetId) || (targetContent && f.content === targetContent) || (targetDialogue && f.dialogue === targetDialogue) || (targetPlot && f.plot === targetPlot));
              if (match && Array.isArray(match.aliases)) return match.aliases;
            }
          }
        }
        // Host/local fallback
        if (MultiplayerEngine.currentPlaylist && MultiplayerEngine.currentPlaylist[MultiplayerEngine.currentPlayIndex]) {
          const f = MultiplayerEngine.currentPlaylist[MultiplayerEngine.currentPlayIndex];
          if (f && Array.isArray(f.aliases)) return f.aliases;
        }
        return [];
      },

      isRoundActive() {
        return !!(MultiplayerEngine.isMatchActive && !MultiplayerEngine.isRoundFinished);
      },

      isAnswerOrSpoiler(text, answer) {
        if (!text || !answer) return false;

        // 1. Direct Fuzzy Match
        if (FuzzyMatcher.isMatch(text, answer)) return true;

        // 2. Normalized contains checks for substantial answers
        const nText = FuzzyMatcher.normalize(text);
        const nAns = FuzzyMatcher.normalize(answer);
        if (!nText || !nAns) return false;

        if (nText === nAns) return true;

        const commonChatWords = new Set(['what', 'that', 'this', 'with', 'from', 'have', 'were', 'will', 'good', 'time', 'like', 'just', 'know', 'take', 'some', 'them', 'come', 'here', 'there', 'think', 'about', 'really', 'and', 'the', 'for', 'you', 'can', 'not']);

        if (nAns.length >= 3 && !commonChatWords.has(nAns)) {
          const ansBoundaryRegex = new RegExp('(?:^|\\s)' + nAns + '(?:$|\\s)', 'i');
          if (ansBoundaryRegex.test(nText)) return true;
        }

        if (nAns.length >= 5 && nText.includes(nAns)) return true;

        // 3. Significant distinct word check (words >= 4 chars not in common chat vocabulary)
        const ansWords = nAns.split(' ').filter(w => w.length >= 4 && !commonChatWords.has(w));
        for (const w of ansWords) {
          const wordRegex = new RegExp('(?:^|\\s)' + w + '(?:$|\\s)', 'i');
          if (wordRegex.test(nText)) {
            return true;
          }
        }

        return false;
      },

      renderSystemMessage(htmlOrText) {
        const stream = document.getElementById('liveChatStream');
        if (stream) {
          const msgEl = document.createElement('div');
          msgEl.className = 'chat-notice-subtle';
          msgEl.innerHTML = '<span class="cns-text">' + htmlOrText + '</span>';
          stream.appendChild(msgEl);
          stream.scrollTop = stream.scrollHeight;
        }
        const lobbyStream = document.getElementById('lobbyChatStream');
        if (lobbyStream) {
          const lobbyEl = document.createElement('div');
          lobbyEl.className = 'chat-notice-subtle';
          lobbyEl.innerHTML = '<span class="cns-text">' + htmlOrText + '</span>';
          lobbyStream.appendChild(lobbyEl);
          lobbyStream.scrollTop = lobbyStream.scrollHeight;
        }
      },

      renderPersonalHintMessage(hintText) {
        const stream = document.getElementById('liveChatStream');
        if (!stream) return;
        const msgEl = document.createElement('div');
        msgEl.className = 'chat-msg-hint';
        msgEl.innerHTML = '<div class="cmh-header">💡 YOUR PRIVATE HINT (-4 PTS)</div><div class="cmh-body">' + SecurityUtil.escapeHtml(hintText) + '</div>';
        stream.appendChild(msgEl);
        stream.scrollTop = stream.scrollHeight;
      },

      renderHintMessage(senderName, hintText) {
        this.renderPersonalHintMessage(hintText);
      },

      handleFormSubmit(event) {
        if (event) event.preventDefault();
        const input = document.getElementById('chatTextInput');
        const text = input ? input.value.trim() : '';
        if (!text) {
          const ansOv = document.getElementById('answerOverlay');
          const isAnsVisible = ansOv && (ansOv.classList.contains('visible') || ansOv.style.display === 'flex' || window.getComputedStyle(ansOv).display !== 'none');
          if (isAnsVisible && typeof MultiplayerEngine !== 'undefined' && MultiplayerEngine.isHost) {
            MultiplayerEngine.hostNextRound();
          }
          return;
        }
        this.clearInputs();
        this.processOutgoingMessage(text);
      },

      handleMobileQuickGuess(event) {
        if (event) event.preventDefault();
        const input = document.getElementById('mobileQuickInput');
        const text = input ? input.value.trim() : '';
        if (!text) {
          const ansOv = document.getElementById('answerOverlay');
          const isAnsVisible = ansOv && (ansOv.classList.contains('visible') || ansOv.style.display === 'flex' || window.getComputedStyle(ansOv).display !== 'none');
          if (isAnsVisible && typeof MultiplayerEngine !== 'undefined' && MultiplayerEngine.isHost) {
            MultiplayerEngine.hostNextRound();
          }
          return;
        }
        this.clearInputs();
        this.processOutgoingMessage(text);
      },

      handleLobbyFormSubmit(event) {
        if (event) event.preventDefault();
        const input = document.getElementById('lobbyChatInput');
        const text = input ? input.value.trim() : '';
        if (!text) return;
        this.clearInputs();
        this.processOutgoingMessage(text);
      },

      setPlaceholder(text) {
        const desktopInput = document.getElementById('chatTextInput');
        if (desktopInput) desktopInput.placeholder = text;
        const mobileInput = document.getElementById('mobileQuickInput');
        if (mobileInput) mobileInput.placeholder = text;
        const lobbyInput = document.getElementById('lobbyChatInput');
        if (lobbyInput) lobbyInput.placeholder = text;
      },

      clearInputs() {
        const desktopInput = document.getElementById('chatTextInput');
        if (desktopInput) desktopInput.value = '';
        const mobileInput = document.getElementById('mobileQuickInput');
        if (mobileInput) mobileInput.value = '';
        const lobbyInput = document.getElementById('lobbyChatInput');
        if (lobbyInput) lobbyInput.value = '';
      },

      processOutgoingMessage(text) {
        if (!text || !text.trim()) return;
        text = text.trim();

        const currentAns = this.getCurrentRoundAnswer();
        const currentAliases = this.getCurrentRoundAliases();
        const roundActive = this.isRoundActive();
        const alreadyWon = (MultiplayerEngine.currentRoundWinners || []).some(w => w.playerId === MultiplayerEngine.playerId);

        // Check if message matches the active round answer or aliases via strict whole-title FuzzyMatcher
        const isMatch = roundActive && ((currentAns && FuzzyMatcher.isMatch(text, currentAns)) || currentAliases.some(a => FuzzyMatcher.isMatch(text, a)));

        if (isMatch) {
          if (!alreadyWon) {
            // Legitimate correct guess: forward directly to host guess validation for scoring and winner banner
            MultiplayerEngine.submitGuessDirect(text);

            // Update local input placeholder to show user won this round
            this.setPlaceholder('You guessed it! Chat freely (no spoilers)...');

            // CRITICAL: Suppress chat rendering and network broadcast so answer stays completely hidden
            return;
          } else {
            // Already won: block spoiling in chat
            this.renderSystemMessage('⚠️ <strong>Shh!</strong> That\'s the answer! Don\'t spoil it in chat! 🤫');
            if (typeof SoundManager !== 'undefined' && SoundManager.playPop) {
              SoundManager.playPop();
            }
            return;
          }
        }

        // Spoiler shield for players who have ALREADY WON: prevent leaking answer words into chat
        if (roundActive && alreadyWon && ((currentAns && this.isAnswerOrSpoiler(text, currentAns)) || currentAliases.some(a => this.isAnswerOrSpoiler(text, a)))) {
          this.renderSystemMessage('⚠️ <strong>Shh!</strong> That\'s the answer! Don\'t spoil it in chat! 🤫');
          if (typeof SoundManager !== 'undefined' && SoundManager.playPop) {
            SoundManager.playPop();
          }
          return;
        }

        // For active players who haven't won yet: submit non-winning guess for host feedback / stats, but DO NOT drop or swallow the message from chat!
        if (roundActive && !alreadyWon) {
          MultiplayerEngine.submitGuessDirect(text);
        }

        // Regular chat message (rendered to screen and broadcast to peers)
        const msg = {
          id: 'msg_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
          senderId: MultiplayerEngine.playerId,
          senderName: MultiplayerEngine.playerName,
          senderAvatar: MultiplayerEngine.playerAvatar,
          text: text,
          isGuessed: alreadyWon,
          timestamp: Date.now(),
          likes: [],
          dislikes: []
        };

        if (MultiplayerEngine.transport) MultiplayerEngine.sendEvent('CHAT_MESSAGE', { msg })?.then(result => {
          if (result.hiddenSpoiler) this.renderSystemMessage('⚠️ That message contained the answer.');
        }).catch(() => {});
        else this.renderMessage(msg);
      },

      renderMessage(msg) {
        if (!msg) return;

        // Defense-in-depth: Never render the answer into live chat stream during an active round
        const currentAns = this.getCurrentRoundAnswer();
        const currentAliases = this.getCurrentRoundAliases();
        if (this.isRoundActive() && ((currentAns && this.isAnswerOrSpoiler(msg.text, currentAns)) || currentAliases.some(a => this.isAnswerOrSpoiler(msg.text, a)))) {
          return;
        }

        if (!msg.id) {
          msg.id = 'msg_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
        }

        const msgRecord = {
          ...msg,
          likes: new Set(msg.likes || []),
          dislikes: new Set(msg.dislikes || [])
        };
        this.messages.set(msg.id, msgRecord);

        const isMe = msg.senderId === MultiplayerEngine.playerId;
        const safeMsgId = String(msg.id).replace(/[^a-zA-Z0-9_-]/g, '');

        const resolveChatAvatar = (senderAvatar, senderId, senderName) => {
          let src = '';
          let bg = '#ff7eb6';

          // 1. Direct path check
          if (typeof senderAvatar === 'string' && senderAvatar.trim()) {
            const trimmed = senderAvatar.trim();
            if (trimmed.startsWith('avvtar/') || trimmed.startsWith('http') || trimmed.startsWith('data:')) {
              src = trimmed.replace(/\.png$/i, '.svg');
            }
          }

          // 2. Player match from active game state
          if (!src && typeof GS !== 'undefined' && Array.isArray(GS.players)) {
            const p = GS.players.find(pl => 
              (senderId && pl.id === senderId) || 
              (senderName && pl.name && pl.name.toLowerCase() === String(senderName).toLowerCase())
            );
            if (p) {
              if (p.avatarImg) src = p.avatarImg;
              else if (p.avatar) {
                const k = String(p.avatar).toLowerCase().replace(/[^a-z0-9]/g, '');
                if (typeof AVATAR_MAP !== 'undefined' && AVATAR_MAP[k]) {
                  src = AVATAR_MAP[k].img;
                  bg = AVATAR_MAP[k].bg || AVATAR_MAP[k].color || bg;
                }
              }
              if (p.color) bg = p.color;
            }
          }

          // 3. Fallback resolution via AVATAR_MAP or known direct mappings
          if (!src) {
            const rawKey = String(senderAvatar || senderName || 'aman').toLowerCase().replace(/[^a-z0-9]/g, '');
            if (typeof AVATAR_MAP !== 'undefined' && AVATAR_MAP[rawKey]) {
              src = AVATAR_MAP[rawKey].img;
              bg = AVATAR_MAP[rawKey].bg || AVATAR_MAP[rawKey].color || bg;
            } else {
              const directMap = {
                aman: { img: 'avvtar/aman.svg', bg: '#FF6B9D' },
                aziz: { img: 'avvtar/aziz.svg', bg: '#84CC16' },
                vish: { img: 'avvtar/vish.svg', bg: '#3B82F6' },
                amish: { img: 'avvtar/amish.svg', bg: '#FACC15' },
                ayank: { img: 'avvtar/aman.svg', bg: '#FF6B9D' },
                joel: { img: 'avvtar/aziz.svg', bg: '#84CC16' },
                ayush: { img: 'avvtar/vish.svg', bg: '#3B82F6' },
                praggya: { img: 'avvtar/amish.svg', bg: '#FACC15' },
                ruhaan: { img: 'avvtar/aman.svg', bg: '#A855F7' }
              };
              const mapped = directMap[rawKey] || directMap.aman;
              src = mapped.img;
              bg = mapped.bg;
            }
          }

          if (!src) src = 'avvtar/aman.svg';
          return { src, bg };
        };

        const resolvedChatAvatar = resolveChatAvatar(msg.senderAvatar, msg.senderId, msg.senderName);
        const safeAvatarSrc = resolvedChatAvatar.src;
        const safeAvatarBg = resolvedChatAvatar.bg;

        const reactionButtonsHtml = isMe ?
          ('<span class="chat-reaction-btn chat-self-disabled" title="You cannot vote on your own answer">' +
            '<span class="reaction-emoji">👍</span>' +
            '<span class="reaction-count" id="likeCount_' + safeMsgId + '"></span>' +
          '</span>' +
          '<span class="chat-reaction-btn chat-self-disabled" title="You cannot vote on your own answer">' +
            '<span class="reaction-emoji">👎</span>' +
            '<span class="reaction-count" id="dislikeCount_' + safeMsgId + '"></span>' +
          '</span>') :
          ('<button type="button" class="chat-reaction-btn chat-like-btn" id="likeBtn_' + safeMsgId + '" onclick="ChatEngine.toggleReaction(\'' + safeMsgId + '\', \'like\')" title="Like this answer">' +
            '<span class="reaction-emoji">👍</span>' +
            '<span class="reaction-count" id="likeCount_' + safeMsgId + '"></span>' +
          '</button>' +
          '<button type="button" class="chat-reaction-btn chat-dislike-btn" id="dislikeBtn_' + safeMsgId + '" onclick="ChatEngine.toggleReaction(\'' + safeMsgId + '\', \'dislike\')" title="Dislike this answer">' +
            '<span class="reaction-emoji">👎</span>' +
            '<span class="reaction-count" id="dislikeCount_' + safeMsgId + '"></span>' +
          '</button>');

        const stream = document.getElementById('liveChatStream');
        if (stream) {
          const msgEl = document.createElement('div');
          msgEl.className = 'chat-msg';
          msgEl.id = 'chatMsg_' + safeMsgId;
          msgEl.innerHTML = '<div class="chat-avatar" style="background-color:' + SecurityUtil.escapeHtml(safeAvatarBg) + ';">' +
            '<img src="' + SecurityUtil.escapeHtml(safeAvatarSrc) + '" alt="' + SecurityUtil.escapeHtml(msg.senderName) + '" onerror="this.onerror=null;this.src=\'avvtar/aman.svg\'" />' +
            '</div>' +
            '<div class="chat-msg-body">' +
            '<div class="chat-msg-header">' +
            '<span style="color:#1a1a1a;">' + SecurityUtil.escapeHtml(msg.senderName) + '</span>' +
            (msg.isGuessed ? '<span class="chat-badge-guessed">🏆 GUESSED</span>' : '') +
            (isMe ? '<span style="color:#3b82f6; font-size:10px;">(YOU)</span>' : '') +
            '</div>' +
            '<div class="chat-msg-text">' + SecurityUtil.escapeHtml(msg.text) + '</div>' +
            '<div class="chat-msg-reactions" data-msg-id="' + msg.id + '">' +
              reactionButtonsHtml +
            '</div>' +
            '</div>';

          stream.appendChild(msgEl);
          this.updateReactionUI(msg.id);
          stream.scrollTop = stream.scrollHeight;
        }

        const lobbyStream = document.getElementById('lobbyChatStream');
        if (lobbyStream) {
          const lobbyEl = document.createElement('div');
          lobbyEl.className = 'chat-msg';
          lobbyEl.innerHTML = '<div class="chat-avatar" style="background-color:' + SecurityUtil.escapeHtml(safeAvatarBg) + ';">' +
            '<img src="' + SecurityUtil.escapeHtml(safeAvatarSrc) + '" alt="' + SecurityUtil.escapeHtml(msg.senderName) + '" onerror="this.onerror=null;this.src=\'avvtar/aman.svg\'" />' +
            '</div>' +
            '<div class="chat-msg-body">' +
            '<div class="chat-msg-header">' +
            '<span style="color:#1a1a1a;">' + SecurityUtil.escapeHtml(msg.senderName) + '</span>' +
            (msg.isGuessed ? '<span class="chat-badge-guessed">🏆 GUESSED</span>' : '') +
            (isMe ? '<span style="color:#3b82f6; font-size:10px;">(YOU)</span>' : '') +
            '</div>' +
            '<div class="chat-msg-text">' + SecurityUtil.escapeHtml(msg.text) + '</div>' +
            '</div>';

          lobbyStream.appendChild(lobbyEl);
          lobbyStream.scrollTop = lobbyStream.scrollHeight;
        }

        if (!this.isMobileDrawerOpen) {
          this.unreadCount++;
          const badge = document.getElementById('mobileChatBadge');
          if (badge && this.unreadCount > 0) {
            badge.textContent = this.unreadCount;
            badge.style.display = 'inline-block';
          }
        }
      },

      toggleReaction(msgId, reactionType) {
        const m = this.messages.get(msgId);
        if (!m) return;
        const myId = MultiplayerEngine.playerId;
        const myName = MultiplayerEngine.playerName || 'Player';

        // Players cannot like or dislike their own answers
        if (m.senderId === myId) return;

        // Players CAN change their vote between like and dislike anytime
        if (reactionType === 'like') {
          if (m.likes.has(myId)) return; // Already in liked state
          m.likes.add(myId);
          m.dislikes.delete(myId);
        } else if (reactionType === 'dislike') {
          if (m.dislikes.has(myId)) return; // Already in disliked state
          m.dislikes.add(myId);
          m.likes.delete(myId);
        }

        if (typeof SoundManager !== 'undefined' && SoundManager.playPop) {
          SoundManager.playPop();
        }

        this.updateReactionUI(msgId);

        const notice = {
          voterId: myId,
          voterName: myName,
          targetSenderId: m.senderId,
          targetSenderName: m.senderName,
          reaction: reactionType
        };
        this.renderReactionNotice(notice);

        // Broadcast reaction update to room
        MultiplayerEngine.sendEvent('CHAT_REACTION_UPDATE', {
          msgId,
          likes: Array.from(m.likes),
          dislikes: Array.from(m.dislikes),
          notice
        });
      },

      handleReactionUpdate(payload) {
        if (!payload || !payload.msgId) return;
        const m = this.messages.get(payload.msgId);
        if (m) {
          m.likes = new Set(payload.likes || []);
          m.dislikes = new Set(payload.dislikes || []);
          this.updateReactionUI(payload.msgId);
        }
        if (payload.notice) {
          this.renderReactionNotice(payload.notice);
        }
      },

      renderReactionNotice(notice) {
        const stream = document.getElementById('liveChatStream');
        if (!stream || !notice) return;

        const myId = MultiplayerEngine.playerId;
        const isMyMsg = notice.targetSenderId === myId;
        const isMeVoting = notice.voterId === myId;
        const action = notice.reaction === 'like' ? 'liked' : 'disliked';

        let text = '';
        if (isMyMsg) {
          text = notice.voterName + ' ' + action + ' you';
        } else {
          if (isMeVoting) {
            text = 'You ' + action + ' ' + notice.targetSenderName;
          } else {
            text = notice.voterName + ' ' + action + ' ' + notice.targetSenderName;
          }
        }

        const noticeEl = document.createElement('div');
        noticeEl.className = 'chat-notice-subtle';
        noticeEl.innerHTML = '<span class="cns-icon">' + (notice.reaction === 'like' ? '👍' : '👎') + '</span>' +
          '<span class="cns-text">' + SecurityUtil.escapeHtml(text) + '</span>';

        stream.appendChild(noticeEl);
        stream.scrollTop = stream.scrollHeight;
      },

      updateReactionUI(msgId) {
        const m = this.messages.get(msgId);
        if (!m) return;
        const myId = MultiplayerEngine.playerId;
        const lBtn = document.getElementById('likeBtn_' + msgId);
        const dBtn = document.getElementById('dislikeBtn_' + msgId);
        const lCnt = document.getElementById('likeCount_' + msgId);
        const dCnt = document.getElementById('dislikeCount_' + msgId);

        const hasLiked = m.likes.has(myId);
        const hasDisliked = m.dislikes.has(myId);

        if (lBtn) {
          lBtn.classList.toggle('active', hasLiked);
        }
        if (dBtn) {
          dBtn.classList.toggle('active', hasDisliked);
        }
        if (lCnt) lCnt.textContent = m.likes.size > 0 ? m.likes.size : '';
        if (dCnt) dCnt.textContent = m.dislikes.size > 0 ? m.dislikes.size : '';
      },

      renderWinnerBanner(winRecord) {
        const stream = document.getElementById('liveChatStream');
        if (!stream) return;

        const banner = document.createElement('div');
        banner.className = 'chat-msg-winner';
        banner.innerHTML = '<div style="font-size:24px;">🎉</div>' +
          '<div class="chat-winner-text">' +
          '<strong>' + SecurityUtil.escapeHtml(winRecord.playerName) + '</strong> guessed the answer! ' +
          '<span style="color:#b45309; font-weight:900;">(+' + winRecord.points + ' pts - ' + (winRecord.position === 1 ? '🥇 1st' : winRecord.position === 2 ? '🥈 2nd' : '🥉 3rd') + ')</span>' +
          '</div>';

        stream.appendChild(banner);
        stream.scrollTop = stream.scrollHeight;
      },

      renderRoundSeparator(roundIndex) {
        const stream = document.getElementById('liveChatStream');
        if (!stream) return;

        const sep = document.createElement('div');
        sep.className = 'chat-msg-round';
        sep.textContent = '🎬 --- Round ' + (roundIndex + 1) + ' Started ---';
        stream.appendChild(sep);
        stream.scrollTop = stream.scrollHeight;
      },

      toggleMobileDrawer(open) {
        this.isMobileDrawerOpen = !!open;
        document.body.classList.toggle('mobile-chat-open', !!open);
        const panel = document.getElementById('liveChatPanel');
        const backdrop = document.getElementById('mobileChatBackdrop');
        if (panel) {
          if (open) {
            panel.classList.add('mobile-open');
            panel.classList.add('active');
            if (backdrop) backdrop.classList.add('active');
            this.unreadCount = 0;
            const badge = document.getElementById('mobileChatBadge');
            if (badge) badge.style.display = 'none';
            const input = document.getElementById('chatTextInput');
            if (input) setTimeout(() => input.focus(), 150);
          } else {
            panel.classList.remove('mobile-open');
            panel.classList.remove('active');
            if (backdrop) backdrop.classList.remove('active');
          }
        }
      },

      initVisualViewport() {
        const narrow = matchMedia('(max-width: 900px)');
        const viewport = window.visualViewport;
        const game = document.getElementById('gameScreen');
        const inputs = ['mobileQuickInput', 'chatTextInput'].map(id => document.getElementById(id));
        let frame = null;
        let lastHeight;

        const lockToTop = () => {
          if (window.scrollY !== 0) window.scrollTo(0, 0);
          if (game.scrollTop) game.scrollTop = 0;
          if (game.scrollLeft) game.scrollLeft = 0;
        };
        const syncViewport = () => {
          frame = null;
          const height = Math.floor(viewport?.height ?? window.innerHeight);
          if (height !== lastHeight) {
            lastHeight = height;
            document.documentElement.style.setProperty('--visual-vh', String(height));
          }
          const playing = narrow.matches && activeScreen.value === 'gameScreen';
          const typing = playing && inputs.includes(document.activeElement);
          const keyboard = playing && Boolean(viewport) && window.innerHeight - height > 60;
          document.body.classList.toggle('mobile-typing', typing);
          document.body.classList.toggle('keyboard-visible', keyboard);
          if (typing || keyboard) lockToTop();
        };
        const queueViewport = () => {
          if (frame === null) frame = requestAnimationFrame(syncViewport);
        };

        syncViewport();
        window.addEventListener('resize', queueViewport, { passive: true });
        viewport?.addEventListener('resize', queueViewport, { passive: true });
        viewport?.addEventListener('scroll', queueViewport, { passive: true });
        document.addEventListener('scroll', () => {
          if (narrow.matches && activeScreen.value === 'gameScreen') queueViewport();
        }, { passive: true });
        narrow.addEventListener('change', queueViewport);
        for (const input of inputs) {
          input?.addEventListener('focus', queueViewport);
          input?.addEventListener('blur', queueViewport);
        }
      }
    };

    const MultiplayerEngine = {
      transport: null,
      roomId: null,
      roomCode: null,
      playerId: null,
      playerName: 'Player',
      playerAvatar: 'aman',
      isHost: false,
      selectedAvatarForModal: 'aman',
      currentMaskedHint: null,
      currentRoundWinners: [],
      currentPlaylist: [],
      currentPlayIndex: 0,
      _roundAction: null,
      hostSettings: {
        category: 'all',
        categories: ['frames', 'eyes', 'plot'],
        roundsByMode: { frames: 20, eyes: 10, plot: 10 },
        rounds: 40,
        timer: 20
      },
      isPaused: false,
      joinRetryTimer: null,
      hasJoinedAck: false,
      isJoining: false,
      _joinTimeoutTimer: null,
      isConnected: false,
      _heartbeatInterval: null,
      _watchdogInterval: null,
      _hostAutoAdvanceTimer: null,
      _clientWaitTimer: null,
      lastHostHeartbeat: 0,
      sessionStats: {
        roundsWon: 0,
        totalGuesses: 0,
        correctGuesses: 0,
        fastestGuessSeconds: null,
        roundStartTime: 0
      },
      clientHeartbeatTimer: null,
      presenceWatchdogTimer: null,

      init() {
        const savedName = localStorage.getItem('gtf_player_name');
        const savedAvatar = localStorage.getItem('gtf_player_avatar');
        if (savedName) this.playerName = savedName;
        if (savedAvatar) {
          this.playerAvatar = savedAvatar;
          this.selectedAvatarForModal = savedAvatar;
        }
        const savedPlayerId = localStorage.getItem('gtf_player_id');
        if (savedPlayerId) {
          this.playerId = savedPlayerId;
        } else if (!this.playerId) {
          this.playerId = 'p_' + Math.random().toString(36).substr(2, 9);
          localStorage.setItem('gtf_player_id', this.playerId);
        }
        this.checkUrlParams();
        ChatEngine.initVisualViewport();
      },

      saveActiveSession() {
        try {
          const session = {
            roomId: this.roomId,
            roomCode: this.roomCode,
            playerId: this.playerId,
            playerName: this.playerName,
            playerAvatar: this.playerAvatar,
            isHost: this.isHost,
            isMatchActive: !!this.isMatchActive,
            isRoundFinished: !!this.isRoundFinished,
            gameState: this.isMatchActive ? (this.isRoundFinished ? 'round_end' : 'playing') : 'lobby',
            currentPlayIndex: this.currentPlayIndex || 0,
            currentPlaylist: (this.currentPlaylist && this.currentPlaylist.length > 0) ? this.currentPlaylist : [],
            hostSettings: this.hostSettings || null,
            players: (typeof GS !== 'undefined' && Array.isArray(GS.players)) ? GS.players : [],
            playerScoresArchive: this.playerScoresArchive || {},
            sessionStats: this.sessionStats || null,
            timestamp: Date.now()
          };
          localStorage.setItem('gtf_active_session', JSON.stringify(session));
        } catch(e) {}
      },

      clearActiveSession() {
        try {
          localStorage.removeItem('gtf_active_session');
        } catch(e) {}
      },

      checkUrlParams() {
        const urlParams = new URLSearchParams(window.location.search);
        const roomParam = urlParams.get('room');

        let savedSession = null;
        try {
          const raw = localStorage.getItem('gtf_active_session');
          if (raw) savedSession = JSON.parse(raw);
        } catch(e) {}

        const isRecent = savedSession && savedSession.roomCode && (Date.now() - (savedSession.timestamp || 0) < 15 * 60 * 1000);

        if (roomParam) {
          const upperCode = roomParam.trim().toUpperCase();
          if (isRecent && savedSession.roomCode === upperCode) {
            this.promptRejoinModal(savedSession);
            return;
          }
          const joinInput = document.getElementById('joinCodeInput');
          if (joinInput) joinInput.value = upperCode;
          this.openJoinModal();
        } else if (isRecent) {
          this.promptRejoinModal(savedSession);
        } else if (savedSession) {
          this.clearActiveSession();
        }
      },

      promptRejoinModal(session) {
        this.pendingRejoinSession = session;
        const modal = document.getElementById('rejoinRoomModal');
        const codeEl = document.getElementById('rejoinRoomCodeText');
        const nameEl = document.getElementById('rejoinPlayerName');
        const roleEl = document.getElementById('rejoinRoleTag');
        const avImg = document.getElementById('rejoinAvatarImg');
        const avContainer = document.getElementById('rejoinAvatarContainer');

        const av = (session.playerAvatar || 'aman').toLowerCase().replace(/[^a-z0-9]/g, '');
        const avConfig = (typeof AVATAR_MAP !== 'undefined' && AVATAR_MAP[av]) ? AVATAR_MAP[av] : { color: '#FF6B9D', img: `avvtar/${av}.svg` };

        if (codeEl) codeEl.textContent = session.roomCode;
        if (nameEl) nameEl.textContent = session.playerName || this.getAvatarDisplayName(av);
        if (roleEl) roleEl.textContent = session.isHost ? 'Host 👑' : 'Player';
        if (avImg) {
          avImg.src = avConfig.img || `avvtar/${av}.svg`;
          avImg.onerror = function() { this.onerror = null; this.src = 'avvtar/aman.svg'; };
        }
        if (avContainer) avContainer.style.backgroundColor = avConfig.color || avConfig.bg || '#FF6B9D';

        if (modal) modal.classList.add('active');
      },

      confirmRejoinRoom() {
        const session = this.pendingRejoinSession;
        if (!session) return;
        matchIntro.prepareAudio();
        this.closeModals();

        this.playerId = session.playerId;
        this.playerName = session.playerName;
        this.playerAvatar = session.playerAvatar;
        this.roomCode = session.roomCode;
        this.roomId = 'room_' + this.roomCode;
        this.hasJoinedAck = false;
        this.isRejoining = true;

        if (session.playerScoresArchive) {
          this.playerScoresArchive = session.playerScoresArchive;
        }
        if (session.sessionStats) {
          this.sessionStats = session.sessionStats;
        }

        if (session.hostSettings) {
          this.hostSettings = session.hostSettings;
        } else if (!this.hostSettings) {
          this.hostSettings = {
            category: 'all',
            categories: ['frames', 'eyes', 'plot'],
            roundsByMode: { frames: 20, eyes: 10, plot: 10 },
            rounds: 40,
            timer: 20
          };
        }

        if (session.players && Array.isArray(session.players) && session.players.length > 0) {
          GS.players = session.players;
        } else {
          GS.players = [{
            id: this.playerId,
            name: this.playerName,
            avatar: this.playerAvatar,
            score: 0,
            isHost: !!session.isHost,
            loaded: true,
            color: '#57c3e0'
          }];
        }

        if (session.currentPlaylist && session.currentPlaylist.length > 0) {
          this.currentPlaylist = session.currentPlaylist;
          this.currentPlayIndex = session.currentPlayIndex || 0;
        }

        this.isHost = false;
        GameController._onlineMode = true;
        GameController._isRemoteSession = true;

        const isMatch = !!(session.isMatchActive || session.gameState === 'playing' || session.gameState === 'round_end');
        if (isMatch) {
          this.isMatchActive = true;
          this.isRoundFinished = (session.gameState === 'round_end');
          GameController._isMatchActive = true;
          UI.showScreen('gameScreen');

          const gPanel = document.getElementById('onlineGuessPanel');
          if (gPanel) gPanel.classList.add('active');
          const hBar = document.getElementById('hostFloatingBar');
          if (hBar) hBar.style.display = 'flex';
          const hfbHostOnly = document.getElementById('hfbHostOnly');
          if (hfbHostOnly) hfbHostOnly.style.display = 'none';
          const hfbLabel = document.getElementById('hfbLabel');
          if (hfbLabel) hfbLabel.textContent = '🎮 CONTROLS:';

          if (this.currentPlaylist && this.currentPlaylist[this.currentPlayIndex]) {
            const curFrame = this.currentPlaylist[this.currentPlayIndex];
            FrameDisplay.showFrame(curFrame);
            const roundInfo = document.getElementById('roundInfo');
            if (roundInfo) roundInfo.textContent = `Round ${this.currentPlayIndex + 1} / ${this.currentPlaylist.length}`;
            const secName = document.getElementById('curSecName');
            if (secName) secName.textContent = curFrame.sectionName || 'Guess the Frame';
          }
          UI.renderLB();
        } else {
          UI.showScreen('playerLobbyScreen');
        }

        this.setupCloudTransport();
      },

      dismissRejoinAndStartNew() {
        this.clearActiveSession();
        this.pendingRejoinSession = null;
        this.closeModals();
        const urlParams = new URLSearchParams(window.location.search);
        const roomParam = urlParams.get('room');
        if (roomParam) {
          const joinInput = document.getElementById('joinCodeInput');
          if (joinInput) joinInput.value = roomParam.trim().toUpperCase();
          this.openJoinModal();
        }
      },

      getAvatarDisplayName(av) {
        const map = {
          aman: 'Aman',
          aziz: 'Aziz',
          vish: 'Vish',
          amish: 'Amish',
          ayank: 'Aman',
          ayush: 'Vish',
          joel: 'Aziz',
          praggya: 'Amish',
          ruhaan: 'Aman'
        };
        const key = (av || 'aman').toLowerCase().replace(/[^a-z0-9]/g, '');
        return map[key] || (key ? key.charAt(0).toUpperCase() + key.slice(1) : 'Aman');
      },

      openCreateModal() {
        this.playerAvatar = this.playerAvatar || 'aman';
        this.selectedAvatarForModal = this.playerAvatar;
        const savedName = localStorage.getItem('gtf_player_name');
        this.playerName = savedName || this.playerName || this.getAvatarDisplayName(this.playerAvatar);
        this.highlightSelectedAvatar('host', this.playerAvatar);
        const nameInput = document.getElementById('hostPlayerNameInput');
        if (nameInput) nameInput.value = this.playerName;
        document.getElementById('createRoomModal').classList.add('active');
        if (nameInput) setTimeout(() => nameInput.focus(), 150);
      },

      openJoinModal() {
        this.playerAvatar = this.playerAvatar || 'aman';
        this.selectedAvatarForModal = this.playerAvatar;
        const savedName = localStorage.getItem('gtf_player_name');
        this.playerName = savedName || this.playerName || this.getAvatarDisplayName(this.playerAvatar);
        this.highlightSelectedAvatar('join', this.playerAvatar);
        const nameInput = document.getElementById('joinPlayerNameInput');
        if (nameInput) nameInput.value = this.playerName;

        // FIX: Always reset join button state when modal opens
        this.isJoining = false;
        const joinBtn = document.querySelector('#joinRoomModal .mp-btn-primary');
        if (joinBtn) {
          joinBtn.disabled = false;
          joinBtn.innerHTML = 'ENTER ROOM →';
        }

        document.getElementById('joinRoomModal').classList.add('active');
        if (nameInput) setTimeout(() => nameInput.focus(), 150);
      },

      showQrCode() {
        const modal = document.getElementById('qrModal');
        const codeEl = document.getElementById('qrRoomCodeText');
        const qrContainer = document.getElementById('qrcodeCanvasContainer');
        if (codeEl) codeEl.textContent = this.roomCode || 'FILM';
        if (qrContainer) {
          qrContainer.innerHTML = '';
          const joinUrl = window.location.origin + window.location.pathname + '?room=' + (this.roomCode || 'FILM');
          const canvas = document.createElement('canvas');
          canvas.setAttribute('aria-label', 'Room QR code');
          qrContainer.appendChild(canvas);
          import('qrcode').then(({ default: qr }) => qr.toCanvas(canvas, joinUrl, { width: 180, errorCorrectionLevel: 'H' }))
            .catch(error => { if (canvas.isConnected) canvas.remove(); console.warn('Room QR code unavailable:', error.message); });
        }
        if (modal) modal.classList.add('active');
      },

      copyRoomLink(btn) {
        const joinUrl = window.location.origin + window.location.pathname + '?room=' + (this.roomCode || 'FILM');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(joinUrl).catch(() => {
            this._fallbackCopy(joinUrl);
          });
        } else {
          this._fallbackCopy(joinUrl);
        }

        if (typeof SoundManager !== 'undefined' && SoundManager.playClick) {
          SoundManager.playClick();
        }

        const buttonsToUpdate = [];
        if (btn && btn instanceof HTMLElement) {
          buttonsToUpdate.push(btn);
        }
        const lobbyCopyBtn = document.getElementById('copyLinkBtn');
        if (lobbyCopyBtn && !buttonsToUpdate.includes(lobbyCopyBtn)) {
          buttonsToUpdate.push(lobbyCopyBtn);
        }

        buttonsToUpdate.forEach(b => {
          if (b._copyTimeout) clearTimeout(b._copyTimeout);
          const origHtml = b.getAttribute('data-orig-html') || b.innerHTML;
          b.setAttribute('data-orig-html', origHtml);
          b.innerHTML = '<span class="material-symbols-outlined" style="color:#00e676;">check_circle</span> Copied!';
          b._copyTimeout = setTimeout(() => {
            b.innerHTML = origHtml;
          }, 2000);
        });
      },

      _fallbackCopy(text) {
        try {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.left = '-9999px';
          ta.style.top = '-9999px';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.focus();
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
        } catch(e) {}
      },

      closeModals() {
        document.querySelectorAll('.mp-modal-overlay').forEach(m => m.classList.remove('active'));
      },

      selectAvatar(element, modalType) {
        const parent = element.parentElement;
        parent.querySelectorAll('.mp-avatar-option').forEach(el => el.classList.remove('selected'));
        element.classList.add('selected');
        const av = element.getAttribute('data-avatar') || 'aman';
        this.selectedAvatarForModal = av;
        this.playerAvatar = av;
        const nameInput = modalType === 'host'
          ? document.getElementById('hostPlayerNameInput')
          : document.getElementById('joinPlayerNameInput');
        const currentVal = nameInput ? nameInput.value.trim() : '';
        const defaultNames = ['Player', 'player', 'Aman', 'Vish', 'Aziz', 'Amish', 'aman', 'vish', 'aziz', 'amish', 'Ayank', 'Ayush', 'Joel', 'Praggya', 'Ruhaan'];
        if (nameInput && (!currentVal || defaultNames.includes(currentVal))) {
          const defaultName = this.getAvatarDisplayName(av);
          nameInput.value = defaultName;
          this.playerName = defaultName;
        } else if (currentVal) {
          this.playerName = currentVal;
        } else {
          this.playerName = this.getAvatarDisplayName(av);
        }
      },

      highlightSelectedAvatar(modalType, avatarName) {
        const modal = modalType === 'host' ? document.getElementById('createRoomModal') : document.getElementById('joinRoomModal');
        if (!modal) return;
        modal.querySelectorAll('.mp-avatar-option').forEach(el => {
          if (el.getAttribute('data-avatar') === avatarName) {
            el.classList.add('selected');
          } else {
            el.classList.remove('selected');
          }
        });
      },

      confirmCreateRoom() {
        matchIntro.prepareAudio();
        const nameInput = document.getElementById('hostPlayerNameInput');
        const typedName = (nameInput ? nameInput.value : '').trim();
        this.playerAvatar = this.selectedAvatarForModal || this.playerAvatar || 'aman';
        this.playerName = typedName || this.getAvatarDisplayName(this.playerAvatar);
        this.isHost = true;
        this.roomCode = null;
        this.hostSettings = { category: 'all', categories: ['frames', 'eyes', 'plot'], roundsByMode: { frames: 20, eyes: 10, plot: 10 }, rounds: 40, timer: 20 };
        this.roomId = null;

        localStorage.setItem('gtf_player_name', this.playerName);
        localStorage.setItem('gtf_player_avatar', this.playerAvatar);

        this.saveActiveSession();
        this.closeModals();
        this.setupCloudTransport();

        GS.players = [{
          id: this.playerId,
          name: this.playerName,
          avatar: this.playerAvatar,
          score: 0,
          isHost: true,
          loaded: true,
          color: '#ff7eb6'
        }];

        GameController._onlineMode = true;
        GameController._isRemoteSession = false;

        UI.showScreen('playerLobbyScreen');
        this.renderLobbyUI();
      },

      confirmJoinRoom() {
        // FIX: In-flight guard prevents double-click race (Root Cause 3)
        if (this.isJoining) return;

        const input = document.getElementById('joinCodeInput');
        const urlParams = new URLSearchParams(window.location.search);
        let code = (input ? input.value : '') || urlParams.get('room') || '';
        code = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (!code || code.length < 3) {
          alert('Please enter a valid Room Code.');
          return;
        }
        matchIntro.prepareAudio();
        const nameInput = document.getElementById('joinPlayerNameInput');
        const typedName = (nameInput ? nameInput.value : '').trim();
        this.playerAvatar = this.selectedAvatarForModal || this.playerAvatar || 'aman';
        this.playerName = typedName || this.getAvatarDisplayName(this.playerAvatar);
        this.isHost = false;
        this.roomCode = code;
        this.roomId = 'room_' + this.roomCode;
        this.hasJoinedAck = false;
        this.isJoining = true;

        localStorage.setItem('gtf_player_name', this.playerName);
        localStorage.setItem('gtf_player_avatar', this.playerAvatar);

        // FIX: Show connecting feedback on the join button (Root Cause 1)
        const joinBtn = document.querySelector('#joinRoomModal .mp-btn-primary');
        const joinBtnOrigHtml = joinBtn ? joinBtn.innerHTML : '';
        if (joinBtn) {
          joinBtn.disabled = true;
          joinBtn.innerHTML = '⏳ Connecting to room...';
        }

        // FIX: Do NOT navigate to playerLobbyScreen yet (Root Cause 1)
        // Navigation will happen ONLY on SYNC_ROOM_STATE ACK from host

        GS.players = [{
          id: this.playerId,
          name: this.playerName,
          avatar: this.playerAvatar,
          score: 0,
          isHost: false,
          loaded: true,
          color: '#57c3e0'
        }];

        GameController._onlineMode = true;
        GameController._isRemoteSession = true;

        this.setupCloudTransport();

        this._joinBtnRef = joinBtn;
        this._joinBtnOrigHtml = joinBtnOrigHtml;
      },

      async setupCloudTransport() {
        this.closeTransport();
        const transport = createRoomTransport({
          roomCode: this.roomCode,
          name: this.playerName,
          avatar: this.playerAvatar,
          onEvent: event => this.handleIncomingEvent(event),
          onSnapshot: snapshot => this.applyRoomSnapshot(snapshot),
          onFailure: message => this.failRoomConnection(message),
          onStatus: online => {
            if (this.transport !== transport) return;
            this.isConnected = online;
            this.updateConnectionStatus(online);
            if (online) {
              this.reportIntroReady();
              this.startMatchWhenBuffered();
            }
            if (this.isHost && document.getElementById('playerLobbyScreen')?.classList.contains('active')) {
              PlayerLobby.renderReadiness();
            }
          }
        });
        this.transport = transport;
        try {
          await transport.connect(this.isHost && !this.isRejoining ? 'create' : 'join');
        } catch (error) {
          if (this.transport === transport) this.failRoomConnection(error.message);
        }
      },

      applyRoomSnapshot(snapshot) {
        this.playerId = snapshot.playerId;
        this.roomCode = snapshot.roomCode;
        this.roomId = 'room_' + snapshot.roomCode;
        this.hasJoinedAck = true;
        this.isJoining = false;
        this.isRejoining = false;
        this.pendingRejoinSession = null;
        this.closeModals();
        this.applyRoomRoster(snapshot);
        if (snapshot.phase === 'playing' && snapshot.round) {
          const round = snapshot.round;
          this.handleRemoteRoundStart(round);
          this.currentRoundWinners = round.winners;
          if (round.winners.some(winner => winner.playerId === this.playerId)) {
            for (const id of ['onlineGuessInput', 'onlineGuessSubmitBtn']) {
              const control = document.getElementById(id);
              if (control) control.disabled = true;
            }
          }
          if (round.hint) this.showPrivateHint(round.hint);
          if (round.finished) this.handleRemoteRoundFinish(round.reveal);
          else if (round.pausedAt !== null) this.handleRemotePause({ ...round, paused: true });
        } else if (snapshot.phase === 'results') {
          this.handleRemoteGameOver(snapshot);
        } else {
          this.handleRemoteReturnLobby();
        }
        for (const message of snapshot.chat) {
          if (!ChatEngine.messages.has(message.id)) ChatEngine.renderMessage(message);
        }
        this.saveActiveSession();
      },

      applyRoomRoster({ players, settings }) {
        GS.players = players;
        this.isHost = players.some(player => player.id === this.playerId && player.isHost);
        GameController._onlineMode = true;
        GameController._isRemoteSession = !this.isHost;
        if (settings) this.hostSettings = settings;
        const hostOnly = document.getElementById('hfbHostOnly');
        if (hostOnly) hostOnly.style.display = this.isHost ? 'inline-flex' : 'none';
        const label = document.getElementById('hfbLabel');
        if (label) label.textContent = this.isHost ? '👑 HOST CONTROLS:' : '🎮 CONTROLS:';
        if (this.isMatchActive && this.isRoundFinished) this.updateRevealControls();
        this.renderLobbyUI();
        this.startMatchWhenBuffered();
        UI.renderLB();
        this.saveActiveSession();
      },

      renderLobbyUI() { PlayerLobby.render(); },

      closeTransport() {
        this.transport?.close();
        this.transport = null;
        this.isConnected = false;
      },

      failRoomConnection(message) {
        const wasHosting = this.isHost;
        this.leaveRoom();
        clearInterval(this.joinRetryTimer);
        clearInterval(this.rejoinRetryTimer);
        const button = this._joinBtnRef;
        if (button) {
          button.disabled = false;
          button.innerHTML = this._joinBtnOrigHtml || 'ENTER ROOM →';
        }
        alert(message || 'Could not connect to the room.');
        if (wasHosting) this.openCreateModal();
        else this.openJoinModal();
      },

      updateConnectionStatus(online) {
        const bar = document.getElementById('onlineRoomBar');
        if (bar) {
          let dot = document.getElementById('cloudStatusDot');
          if (!dot) {
            dot = document.createElement('span');
            dot.id = 'cloudStatusDot';
            dot.style.marginLeft = '8px';
            dot.style.fontSize = '12px';
            dot.style.fontWeight = '800';
            bar.appendChild(dot);
          }
          dot.innerHTML = online 
            ? '<span style="color:#22c55e;">🟢 Cloud Live</span>' 
            : '<span style="color:#f59e0b;">🟡 Connecting...</span>';
        }
      },

      sendEvent(type, payload = {}) {
        const pending = this.transport?.send({ ...payload, type });
        pending?.catch(error => console.warn('[Scoopcast room]', type, error.message));
        return pending;
      },

      _hostSettingsSyncTimer: null,
      syncHostSettingsDebounced(delay = 120) {
        if (!this.isHost || (this.transport && !this.isConnected)) return;
        if (this._hostSettingsSyncTimer) clearTimeout(this._hostSettingsSyncTimer);
        this._hostSettingsSyncTimer = setTimeout(() => {
          this._hostSettingsSyncTimer = null;
          this.syncHostSettingsImmediate();
        }, delay);
      },

      syncHostSettingsImmediate() {
        if (!this.isHost) return;
        if (this._hostSettingsSyncTimer) {
          clearTimeout(this._hostSettingsSyncTimer);
          this._hostSettingsSyncTimer = null;
        }
        this.sendEvent('UPDATE_HOST_SETTINGS', { settings: this.hostSettings });
      },

      handleIncomingEvent(msg) {
        if (msg.roomCode !== this.roomCode) return;
        switch (msg.type) {
          case 'ROOM_ROSTER':
            this.applyRoomRoster(msg);
            break;
          case 'CHAT_MESSAGE':
            if (!ChatEngine.messages.has(msg.msg.id)) ChatEngine.renderMessage(msg.msg);
            break;
          case 'CHAT_REACTION_UPDATE':
            ChatEngine.handleReactionUpdate(msg);
            break;
          case 'UPDATE_HOST_SETTINGS':
            this.hostSettings = msg.settings;
            this.renderLobbyUI();
            break;
          case 'GAME_START_COUNTDOWN':
            this.handleRemoteGameStart(msg);
            break;
          case 'ROUND_START':
            this.handleRemoteRoundStart(msg);
            break;
          case 'GUESS_CORRECT_BROADCAST':
            this.handleRemoteCorrectGuess(msg);
            break;
          case 'ROUND_FINISH_BROADCAST':
            this.handleRemoteRoundFinish(msg);
            break;
          case 'PLAYER_USED_HINT':
            this.handleRemoteHint(msg);
            break;
          case 'HOST_PAUSE_BROADCAST':
            this.handleRemotePause(msg);
            break;
          case 'GAME_OVER_BROADCAST':
            this.handleRemoteGameOver(msg);
            break;
          case 'RETURN_LOBBY_BROADCAST':
            this.handleRemoteReturnLobby();
            break;
        }
      },

      reportIntroReady() {
        if (!this.isConnected || this.isMatchActive || this._introReadyRequest || !matchIntro.isBuffered()) return;
        if (GS.players.some(player => player.id === this.playerId && player.introReady)) return;
        const request = this.transport?.send({ type: 'INTRO_READY' });
        if (!request) return;
        this._introReadyRequest = request;
        request.catch(() => {}).finally(() => { this._introReadyRequest = null; });
      },

      startMatch() {
        if (!this.isHost || !this.isConnected || this.isMatchActive || this._matchStart) return;
        this._matchStart = { timer: setTimeout(() => this.sendMatchStart(), 45000) };
        PlayerLobby.renderReadiness();
        this.reportIntroReady();
        this.startMatchWhenBuffered();
      },

      startMatchWhenBuffered() {
        if (this._matchStart && this.isConnected && GS.players.every(player => !player.loaded || player.introReady)) {
          this.sendMatchStart();
        }
      },

      cancelMatchStart() {
        clearTimeout(this._matchStart?.timer);
        this._matchStart = null;
        PlayerLobby.renderReadiness();
      },

      sendMatchStart() {
        const start = this._matchStart;
        if (!start || start.sending) return;
        if (!this.isConnected || !this.isHost || this.isMatchActive) return this.cancelMatchStart();
        start.sending = true;
        clearTimeout(start.timer);
        clearTimeout(this._hostSettingsSyncTimer);
        this._hostSettingsSyncTimer = null;
        Promise.resolve(this.sendEvent('GAME_START_COUNTDOWN', { hostSettings: this.hostSettings }))
          .catch(error => alert(error.message))
          .finally(() => { if (this._matchStart === start) this.cancelMatchStart(); });
      },

      executeGameStart() { this.startMatch(); },

      handleRemoteGameStart(msg) {
        HowToAnswerGuide.stop();
        this.isMatchActive = true;
        this.isRoundFinished = false;
        this.totalMatchRounds = msg.totalRounds;
        this.hostSettings = msg.hostSettings;
        this.currentPlaylist = [];
        GS.players = msg.players;
        this.sessionStats = { roundsWon: 0, totalGuesses: 0, correctGuesses: 0, fastestGuessSeconds: null };
        this.playerScoresArchive = {};
        UI.showScreen('gameScreen');
      },

      leaveRoom() {
        matchIntro.stop();
        this.cancelMatchStart();
        if (typeof HowToAnswerGuide !== 'undefined') HowToAnswerGuide.stop();
        let leaving;
        if (this.roomCode) {
          try {
            leaving = this.sendEvent('PLAYER_LEAVE', {
              playerId: this.playerId,
              name: this.playerName,
              isHost: this.isHost
            });
          } catch(e) {}
        }
        if (this._hostAutoAdvanceTimer) clearInterval(this._hostAutoAdvanceTimer);
        if (this._clientWaitTimer) clearInterval(this._clientWaitTimer);
        if (this._joinTimeoutTimer) clearTimeout(this._joinTimeoutTimer);
        this._joinTimeoutTimer = null;
        if (this._hostSettingsSyncTimer) {
          clearTimeout(this._hostSettingsSyncTimer);
          this._hostSettingsSyncTimer = null;
        }
        if (typeof PlayerLobby !== 'undefined' && PlayerLobby.stopRepeat) {
          PlayerLobby.stopRepeat();
        }
        this.isJoining = false;
        this.clearActiveSession();
        const transport = this.transport;
        this.transport = null;
        this.isConnected = false;
        clearTimeout(this._rejoinHostCheckTimer);
        clearInterval(this.joinRetryTimer);
        clearInterval(this.rejoinRetryTimer);
        if (transport) Promise.resolve(leaving).finally(() => transport.close()).catch(() => {});
        this.isHost = false;
        this.roomCode = null;
        this.roomId = null;
        UI.showScreen('homeScreen');
      },

            playRoundIntroAnimation(roundNum, totalRounds, callback) {
        const ov = document.getElementById('roundIntroOv');
        const rioNum = document.getElementById('rioNum');
        const rioTag = document.getElementById('rioTag');
        const rioBadge = ov ? ov.querySelector('.rio-badge') : null;
        if (rioBadge) rioBadge.textContent = 'ROUND';
        if (rioNum) rioNum.textContent = roundNum || '1';
        if (rioTag) rioTag.textContent = totalRounds ? `ROUND ${roundNum} OF ${totalRounds} • GET READY!` : 'GET READY!';

        const dots = ['rd1', 'rd2', 'rd3'].map(id => document.getElementById(id));
        dots.forEach(d => { if (d) d.classList.remove('on'); });

        if (ov) {
          ov.classList.add('on');
          try { SoundManager.play('countdown'); } catch(e) {}

          let step = 0;
          const intervalId = setInterval(() => {
            if (dots[step]) dots[step].classList.add('on');
            step++;
            if (step >= 3) {
              clearInterval(intervalId);
              setTimeout(() => {
                ov.classList.remove('on');
                dots.forEach(d => { if (d) d.classList.remove('on'); });
                if (typeof callback === 'function') callback();
              }, 80);
            }
          }, 110);
        } else {
          if (typeof callback === 'function') callback();
        }
      },


      setHostSkipButtonState(state) {
        const isLast = (this.currentPlayIndex + 1 >= this.currentPlaylist.length);
        const hfbSkip = document.getElementById('hfbSkipBtn');
        if (hfbSkip) {
          if (state === 'next') {
            hfbSkip.textContent = isLast ? '🏁 Finish Match' : '▶ Next Round';
            hfbSkip.classList.add('next-round-state');
            hfbSkip.onclick = () => MultiplayerEngine.hostNextRound();
          } else {
            hfbSkip.textContent = '⏭ Skip Frame';
            hfbSkip.classList.remove('next-round-state');
            hfbSkip.onclick = () => MultiplayerEngine.hostSkipRound();
          }
        }

        if (typeof UI !== 'undefined' && UI.updateSkipButtonVisibility) {
          UI.updateSkipButtonVisibility();
        }
        const skipBtn = document.getElementById('skipBtn');
        if (skipBtn) {
          if (!this.isHost) {
            skipBtn.style.display = 'none';
          } else {
            skipBtn.style.display = '';
            if (state === 'next') {
              skipBtn.textContent = isLast ? 'Finish Match' : 'Next Round';
              skipBtn.classList.add('next-round-state');
              skipBtn.onclick = () => MultiplayerEngine.hostNextRound();
            } else {
              skipBtn.textContent = 'Skip';
              skipBtn.classList.remove('next-round-state');
              skipBtn.onclick = () => MultiplayerEngine.hostSkipRound();
            }
          }
        }
      },

      handleRemoteRoundStart(msg) {
        if (this._roundAction && msg.roundIndex > this._roundAction.roundIndex) this.clearRoundAction();
        this.isMatchActive = true;
        this.isRoundFinished = false;
        this.currentPlayIndex = msg.roundIndex;
        this.totalMatchRounds = msg.totalRounds;
        this.currentPlaylist = Array.from({ length: msg.totalRounds }, (_, index) => index === msg.roundIndex ? msg.frame : null);
        this.setHostSkipButtonState('skip');
        this.currentRoundWinners = [];
        this._roundGuessedCorrectIds = new Set();
        this.hasUsedHintThisRound = false;
        this.currentMaskedHint = msg.maskedHint || '';
        this.currentClientFrame = msg.frame || null;
        const now = () => this.transport?.now() ?? Date.now();
        this.currentRoundStartTime = Date.now() + msg.startAt - now();
        this.artworkWarmupStartsAt = msg.intro ? msg.startAt : 0;

        const chatPrompt = (msg.frame && (msg.frame.sectionId === 3 || msg.frame.type === 'eye')) ? 'Type celebrity guess or chat...' : 'Type movie guess or chat...';
        ChatEngine.setPlaceholder(chatPrompt);
        ChatEngine.clearInputs();

        UI.showScreen('gameScreen');
        UI.renderLB();
        const ogp = document.getElementById('onlineGuessPanel'); if (ogp) ogp.classList.add('active');

        // Show bottom controls bar with player controls
        const hBar = document.getElementById('hostFloatingBar');
        if (hBar) hBar.style.display = 'flex';
        const hfbHostOnly = document.getElementById('hfbHostOnly');
        if (hfbHostOnly) hfbHostOnly.style.display = this.isHost ? 'inline-flex' : 'none';
        const hfbLabel = document.getElementById('hfbLabel');
        if (hfbLabel) hfbLabel.textContent = this.isHost ? '👑 HOST CONTROLS:' : '🎮 CONTROLS:';

        // Reset Hint UI for new round
        const hintBtns = document.querySelectorAll('#chatHintBtn, #hfbHintBtn, #mobileQuickHintBtn');
        hintBtns.forEach(b => {
          b.disabled = false;
          b.style.opacity = '1';
          b.textContent = b.id === 'mobileQuickHintBtn' ? '💡' : '💡 Hint (-4 pts)';
        });
        const cah = document.getElementById('chatActiveHint');
        if (cah) cah.style.display = 'none';
        const hfbHintPill = document.getElementById('hfbActiveHintPill');
        if (hfbHintPill) hfbHintPill.style.display = 'none';
        const mbHintBanner = document.getElementById('mobileHintBanner');
        if (mbHintBanner) mbHintBanner.style.display = 'none';

        const input = document.getElementById('onlineGuessInput');
        const submitBtn = document.getElementById('onlineGuessSubmitBtn');
        const pill = document.getElementById('guessFeedbackPill');
        if (input) {
          input.value = '';
          input.disabled = false;
          input.placeholder = (msg.frame && (msg.frame.sectionId === 3 || msg.frame.type === 'eye')) ? 'Enter celebrity name...' : 'Enter movie name...';
          input.focus();
        }
        if (submitBtn) submitBtn.disabled = false;
        if (pill) { pill.style.display = 'none'; pill.textContent = ''; }

        if (!matchMedia('(max-width: 900px)').matches) {
          setTimeout(() => {
            const chatInput = document.getElementById('chatTextInput');
            if (this.currentClientFrame === msg.frame && !this.isRoundFinished && chatInput && !chatInput.disabled) {
              chatInput.focus();
            }
          }, 50);
        }

        const roundInfo = document.getElementById('roundInfo');
        const totalR = msg.totalRounds || this.totalMatchRounds || 10;
        if (roundInfo) roundInfo.textContent = `Round ${msg.roundIndex + 1} / ${totalR}`;
        const secName = document.getElementById('curSecName');
        if (secName) secName.textContent = msg.frame.sectionName || 'Guess the Frame';

        FrameDisplay.showFrame(msg.frame);
        ChatEngine.renderRoundSeparator(msg.roundIndex);
        const ansOvElRemote = document.getElementById('answerOverlay');
        if (ansOvElRemote) {
          ansOvElRemote.classList.remove('visible', 'active', 'eye-answer', 'tribute-answer');
          const td = document.getElementById('tributeDisplay'); if (td) td.style.display = 'none';
        }
        document.getElementById('scoringOv').classList.remove('active');

        if (msg.intro) {
          matchIntro.start(msg.intro, msg.startAt, now);
        } else {
          matchIntro.stop();
          this.playRoundIntroAnimation(msg.roundIndex + 1, totalR);
        }
        this.startSyncedTimer(msg);
        this.saveActiveSession();
      },

      startSyncedTimer({ startAt, endAt, roundIndex, intro }) {
        this.roundStartsAt = startAt;
        this.isPaused = false;
        clearTimeout(this._roundStartTimer);
        const now = () => this.transport?.now() ?? Date.now();
        this._roundStartTimer = setTimeout(() => {
          if (!this.isMatchActive || this.isRoundFinished || this.currentPlayIndex !== roundIndex) return;
          if (intro) {
            matchIntro.stop();
            this.artworkWarmupStartsAt = 0;
            FrameDisplay.preloadUpcoming();
          }
          TC.startWithDuration(Math.max(0.001, (endAt - now()) / 1000));
        }, Math.max(0, startAt - now()));
      },

      submitGuess(event) {
        if (event) event.preventDefault();
        const input = document.getElementById('onlineGuessInput');
        if (!input || !input.value.trim()) return;
        const guess = input.value.trim();
        input.value = '';
        this.submitGuessDirect(guess);
      },

      submitGuessDirect(guess) {
        if (!this.isMatchActive || this.isRoundFinished || this.isPaused) return;
        if (!this.transport || this.transport.now() < this.roundStartsAt) {
          this.showGuessFeedback(null, 'Get ready. The round is about to start.');
          return;
        }
        if (!guess || !guess.trim()) return;
        guess = guess.trim();
        if ((this.currentRoundWinners || []).some(w => w.playerId === this.playerId)) return;

        if (!this.sessionStats) {
          this.sessionStats = { roundsWon: 0, totalGuesses: 0, correctGuesses: 0, fastestGuessSeconds: null, roundStartTime: 0 };
        }
        this.sessionStats.totalGuesses = (this.sessionStats.totalGuesses || 0) + 1;

        const roundIndex = this.currentPlayIndex;
        this.showGuessFeedback(null, '⏳ Checking guess...');
        this.sendEvent('SUBMIT_GUESS', { guess, roundIndex })?.then(result => {
          if (roundIndex !== this.currentPlayIndex || !result || result.alreadyScored) return;
          if (result.correct && !result.points) {
            this.sessionStats.correctGuesses++;
            this.showGuessFeedback(true, '🎉 Correct! (+0 Pts - Podium full)');
            const input = document.getElementById('onlineGuessInput');
            if (input) input.disabled = true;
          } else if (!result.correct) {
            SoundManager.play('wrong');
            this.showGuessFeedback(false, '❌ Not quite, try again!');
          }
        }).catch(error => {
          if (roundIndex === this.currentPlayIndex) this.showGuessFeedback(false, error.message);
        });
      },

      showGuessFeedback(isCorrect, text) {
        const pill = document.getElementById('guessFeedbackPill');
        if (!pill) return;
        pill.textContent = text;
        pill.className = 'guess-feedback-pill ' + (isCorrect ? 'guess-feedback-correct' : 'guess-feedback-wrong');
        pill.style.display = 'inline-flex';
      },

      handleRemoteCorrectGuess(msg) {
        if (msg.roundIndex !== undefined && msg.roundIndex !== this.currentPlayIndex) return;
        const credited = GS.players.find(player => player.id === msg.winRecord?.playerId);
        if (credited && Number.isFinite(msg.score)) {
          credited.score = msg.score;
          (this.playerScoresArchive ||= {})[credited.id] = credited.score;
          UI.renderLB();
        }
        const winRecord = msg.winRecord;
        if (winRecord && !this.currentRoundWinners.some(w => w.playerId === winRecord.playerId)) {
          ChatEngine.renderWinnerBanner(winRecord);
          this.currentRoundWinners.push(winRecord);
        }
        if (msg.updatedPlayers) {
          GS.players = msg.updatedPlayers;
          if (!this.playerScoresArchive) this.playerScoresArchive = {};
          for (const p of msg.updatedPlayers) {
            if (p && p.id && typeof p.score === 'number') {
              this.playerScoresArchive[p.id] = p.score;
            }
          }
        }
        UI.renderLB();
        this.saveActiveSession();

        if (winRecord && winRecord.playerId === this.playerId) {
          SoundManager.play('correct');
          this.showGuessFeedback(true, '🎉 Correct! +' + winRecord.points + ' Pts (' + (winRecord.position === 1 ? '1st' : winRecord.position === 2 ? '2nd' : '3rd') + ' Place!)');
          const input = document.getElementById('onlineGuessInput');
          if (input) input.disabled = true;
          const ogb = document.getElementById('onlineGuessSubmitBtn');
          if (ogb) ogb.disabled = true;
          ChatEngine.setPlaceholder('You guessed it! Chat freely (no spoilers)...');

          if (!this.sessionStats) {
            this.sessionStats = { roundsWon: 0, totalGuesses: 0, correctGuesses: 0, fastestGuessSeconds: null, roundStartTime: 0 };
          }
          this.sessionStats.correctGuesses = (this.sessionStats.correctGuesses || 0) + 1;
          this.sessionStats.roundsWon = (this.sessionStats.roundsWon || 0) + 1;
          if (this.currentRoundStartTime) {
            const sec = Math.max(0.5, Math.round(((Date.now() - this.currentRoundStartTime) / 1000) * 10) / 10);
            if (this.sessionStats.fastestGuessSeconds === null || sec < this.sessionStats.fastestGuessSeconds) {
              this.sessionStats.fastestGuessSeconds = sec;
            }
          }
        }

      },

      setRoundActionStatus(message, busy = false) {
        const status = document.getElementById('roundActionStatus');
        if (status) status.textContent = message;
        document.querySelectorAll('#hfbSkipBtn, #hfbNextBtn, #skipBtn, #ansNextRoundBtn').forEach(button => {
          if (busy) button.setAttribute('aria-busy', 'true');
          else button.removeAttribute('aria-busy');
        });
      },

      clearRoundAction(message = '') {
        this._roundAction = null;
        this.setRoundActionStatus(message);
      },

      async requestRoundAction(next) {
        if (!this.isHost || !this.isMatchActive || this.isRoundFinished !== next || this._roundAction) return;
        const roundIndex = this.currentPlayIndex;
        const action = this.transport?.send({
          type: next ? 'ROUND_START' : 'ROUND_FINISH_BROADCAST',
          roundIndex: next ? roundIndex + 1 : roundIndex,
        }, { queueWhileReconnecting: true });
        if (!action) {
          this.setRoundActionStatus('Room connection unavailable. Try again when connected.');
          return;
        }

        const request = this._roundAction = { next, roundIndex };
        this.setRoundActionStatus(next ? 'Moving on…' : 'Revealing answer…', true);
        try {
          await action;
          if (this._roundAction === request) this.clearRoundAction();
        } catch (error) {
          if (this._roundAction === request) this.clearRoundAction(error.message);
        }
      },

      handleRemoteRoundFinish(msg) {
        matchIntro.stop();
        if (this._roundAction?.next === false) this.clearRoundAction();
        clearTimeout(this._roundStartTimer);
        TC.stop();
        this.isRoundFinished = true;
        if (matchMedia('(max-width: 900px)').matches &&
            document.activeElement?.matches('#mobileQuickInput, #chatTextInput')) {
          document.activeElement.blur();
        }
        this.currentRoundWinners = msg.currentRoundWinners || [];
        const currentFrame = (this.currentPlaylist && this.currentPlaylist[this.currentPlayIndex]) || this.currentClientFrame;

        const img = document.querySelector('#imageContainer img');
        if (img) img.style.filter = 'blur(0px)';

        const ansTitle = document.getElementById('ansTitle');
        const ansYear = document.getElementById('ansYear');
        const ansBadge = document.getElementById('ansBadge');
        const ansOverlay = document.getElementById('answerOverlay');

        const revealedAns = msg.revealedAnswer || (currentFrame && (currentFrame.displayAnswer || currentFrame.answer)) || '';
        const revealedYr = msg.revealedYear || (currentFrame && currentFrame.year) || '';
        if (ansBadge) ansBadge.textContent = (currentFrame && currentFrame.type === 'eye') ? 'CELEBRITY REVEAL' : 'ANSWER';
        if (ansTitle) FrameDisplay.setAnsTitle(ansTitle, revealedAns);
        if (ansYear) ansYear.textContent = revealedYr ? '(' + revealedYr + ')' : '';

        // Tribute memorial reveal (e.g. Nana Patekar memorial in Welcome)
        const tributeDisplay = document.getElementById('tributeDisplay');
        const hasTribute = (currentFrame && currentFrame.tributeText && currentFrame.revealContent) || (msg && msg.tributeText && msg.revealContent);
        if (hasTribute) {
          if (tributeDisplay) {
            tributeDisplay.style.display = 'flex';
            const tImg = document.getElementById('tributeImg');
            if (tImg) {
              tImg.src = (currentFrame && currentFrame.revealContent) || msg.revealContent;
              tImg.alt = revealedAns || 'Memorial Tribute';
            }
            const tTxt = document.getElementById('tributeText');
            if (tTxt) tTxt.textContent = (currentFrame && currentFrame.tributeText) || msg.tributeText;
          }
          if (ansOverlay) {
            ansOverlay.classList.remove('eye-answer');
            ansOverlay.classList.add('tribute-answer');
          }
        } else {
          if (tributeDisplay) tributeDisplay.style.display = 'none';
          if (ansOverlay) ansOverlay.classList.remove('tribute-answer');

          // Eye full-reveal for Section 3
          if (currentFrame?.type === 'eye' && (msg.revealContent || currentFrame.revealContent)) {
            const imageContainer = document.getElementById('imageContainer');
            if (imageContainer) {
              const loadedImg = imageContainer.querySelector('.frame-image.loaded:not(.eye-full-reveal)');
              const fullImg = document.createElement('img');
              fullImg.className = 'frame-image eye-full-reveal';
              fullImg.alt = revealedAns || 'Full reveal photo';
              fullImg.fetchPriority = 'high';
              const showFull = () => {
                if (this.currentClientFrame !== currentFrame || fullImg.parentNode) return;
                if (loadedImg) loadedImg.style.display = 'none';
                imageContainer.appendChild(fullImg);
                requestAnimationFrame(() => fullImg.classList.add('visible', 'loaded'));
                if (typeof PaletteManager !== 'undefined') PaletteManager.fromImage(fullImg);
                const ambGlow = document.getElementById('frameAmbientGlow');
                if (ambGlow && fullImg && fullImg.src) {
                  ambGlow.style.backgroundImage = `url("${fullImg.src}")`;
                  ambGlow.classList.add('active');
                }
              };
              fullImg.onload = showFull;
              fullImg.src = msg.revealContent || currentFrame.revealContent;
              if (fullImg.complete && fullImg.naturalWidth > 0) {
                showFull();
              }
            }
            if (ansOverlay) ansOverlay.classList.add('eye-answer');
          } else {
            if (ansOverlay) ansOverlay.classList.remove('eye-answer');
          }
        }

        let spotlightHtml = '';
        if (currentFrame && (currentFrame.type === 'dialogue' || currentFrame.type === 'plot') && (currentFrame.dialogue || currentFrame.plot)) {
          spotlightHtml += `<div class="ans-dialogue-quote" style="margin-bottom:12px; font-style:italic; font-weight:700; color:var(--text-secondary,#666); font-size:1.05rem;">"${SecurityUtil.escapeHtml(currentFrame.plot || currentFrame.dialogue)}"</div>`;
        }
        if (this.currentRoundWinners.length > 0) {
          spotlightHtml += '<div class="winners-spotlight">' + this.currentRoundWinners.map(w => {
            const badgeClass = w.position === 1 ? 'winner-pill-1' : (w.position === 2 ? 'winner-pill-2' : 'winner-pill-3');
            return `<div class="winner-pill ${badgeClass}"><span>${w.position === 1 ? '🥇' : w.position === 2 ? '🥈' : '🥉'} ${SecurityUtil.escapeHtml(w.playerName)}</span><span>+${Number(w.points) || 0} pts</span></div>`;
          }).join('') + '</div>';
        } else {
          spotlightHtml += '<div style="margin-top:10px; font-weight:800; color:#ff6b6b;">⏭ No one got it in time!</div>';
        }

        const ansDialogue = document.getElementById('ansDialogue');
        if (ansDialogue) ansDialogue.innerHTML = spotlightHtml;

        if (ansOverlay) ansOverlay.classList.add('visible', 'active');
        SoundManager.play('reveal');

        this.updateRevealControls();

        if (this._clientWaitTimer) {
          clearInterval(this._clientWaitTimer);
          this._clientWaitTimer = null;
        }
        this.saveActiveSession();
      },

      updateRevealControls() {
        const nextBtn = document.getElementById('ansNextRoundBtn');
        const waitPill = document.getElementById('ansWaitingHostPill');
        if (nextBtn) {
          nextBtn.style.display = this.isHost ? 'inline-flex' : 'none';
          nextBtn.textContent = this.currentPlayIndex + 1 >= this.totalMatchRounds
            ? 'FINISH MATCH 🏁 [Enter]' : 'NEXT ROUND ⏭ [Enter]';
        }
        if (waitPill) waitPill.style.display = this.isHost ? 'none' : 'inline-flex';
        this.setHostSkipButtonState('next');
      },

      hostNextRound() {
        if (!this.isHost) return;
        if (this.transport) this.requestRoundAction(true);
        else if (this.currentPlayIndex + 1 >= this.currentPlaylist.length) this.handleRemoteGameOver({ players: GS.players });
      },

      async requestHint() {
        if (this.hasUsedHintThisRound) {
          ChatEngine.renderSystemMessage('⚠️ You already unlocked the hint for this round!');
          return;
        }
        const roundIndex = this.currentPlayIndex;
        let result;
        try { result = await this.sendEvent('PLAYER_USED_HINT', { roundIndex }); }
        catch (error) { this.showGuessFeedback(false, error.message); return; }
        const masked = result?.hint;
        if (!masked || roundIndex !== this.currentPlayIndex) return;
        this.showPrivateHint(masked);
      },

      showPrivateHint(masked) {
        this.hasUsedHintThisRound = true;

        // Disable hint buttons for this round on this local machine
        const hintBtns = document.querySelectorAll('#chatHintBtn, #hfbHintBtn, #mobileQuickHintBtn');
        hintBtns.forEach(b => {
          b.disabled = true;
          b.style.opacity = '0.6';
          b.textContent = b.id === 'mobileQuickHintBtn' ? '💡✓' : '💡 Hint Used';
        });

        // Show persistent banner in chat panel (visible only to this player)
        const cah = document.getElementById('chatActiveHint');
        const caht = document.getElementById('chatActiveHintText');
        if (cah && caht) {
          caht.textContent = masked;
          cah.style.display = 'flex';
        }
        // Show persistent pill on controls bar (visible only to this player)
        const hfbHintPill = document.getElementById('hfbActiveHintPill');
        const hfbHintText = document.getElementById('hfbActiveHintText');
        if (hfbHintPill && hfbHintText) {
          hfbHintText.textContent = masked;
          hfbHintPill.style.display = 'inline-flex';
        }
        // Show persistent banner in mobile bar (visible only to this player)
        const mbHintBanner = document.getElementById('mobileHintBanner');
        const mbHintText = document.getElementById('mobileHintText');
        if (mbHintBanner && mbHintText) {
          mbHintText.textContent = masked;
          mbHintBanner.style.display = 'flex';
        }

        // Add private hint card in stream ONLY for this player
        ChatEngine.renderPersonalHintMessage(masked);
        SoundManager.play('wrong');

      },

      handleRemoteHint(msg) {
        const player = GS.players.find(p => p.id === msg.playerId);
        if (player && Number.isFinite(msg.score)) {
          player.score = msg.score;
          (this.playerScoresArchive ||= {})[player.id] = player.score;
          UI.renderLB();
          this.saveActiveSession();
        }
        // NOTE: Hints are strictly individual! Remote hint text is NEVER displayed here.
        if (msg.playerId !== this.playerId && msg.playerName !== this.playerName) {
          ChatEngine.renderSystemMessage(`💡 <strong>${SecurityUtil.escapeHtml(msg.playerName)}</strong> unlocked a hint! (-4 pts)`);
        }
      },


      finishGame() {
        if (this.isHost) this.sendEvent('GAME_OVER_BROADCAST');
      },

      handleRemoteGameOver(msg) {
        matchIntro.stop();
        this.clearRoundAction();
        clearTimeout(this._roundStartTimer);
        TC.stop();
        this.isMatchActive = false;
        this.reportIntroReady();
        this.isRoundFinished = true;
        this.clearActiveSession();
        const ogp = document.getElementById('onlineGuessPanel'); if (ogp) ogp.classList.remove('active');
        document.getElementById('hostFloatingBar').style.display = 'none';
        if (msg.players) GS.players = msg.players;
        WinnerScreen.show(GS.players);
      },

      hostSkipRound() {
        this.requestRoundAction(false);
      },

      hostTogglePause() {
        if (!this.isHost || this.isRoundFinished || this._pausePending) return;
        this._pausePending = true;
        Promise.resolve(this.sendEvent('HOST_PAUSE_BROADCAST', { paused: !this.isPaused, roundIndex: this.currentPlayIndex }))
          .catch(() => {}).finally(() => { this._pausePending = false; });
      },

      handleRemotePause({ paused, startAt, endAt, pausedAt }) {
        this.isPaused = !!paused;
        const btn = document.getElementById('hfbPauseBtn');
        if (btn) btn.textContent = this.isPaused ? '▶ Resume' : '⏸ Pause';
        if (paused) {
          clearTimeout(this._roundStartTimer);
          if (pausedAt) TC.startWithDuration(Math.max(0.001, (endAt - pausedAt) / 1000));
          TC.pause();
        } else {
          this.startSyncedTimer({ startAt, endAt, roundIndex: this.currentPlayIndex });
        }
      },

      hostEndGame() {
        if (!this.isHost) return;
        if (confirm('Are you sure you want to end the match early?')) {
          this.finishGame();
        }
      },

      rematch() {
        if (this.isHost) {
          this.startMatch();
        } else {
          alert('Waiting for the host to restart the match!');
        }
      },

      handleRemoteRematch() {
        alert('👑 Host has initiated a rematch! Get ready!');
      },

      returnToLobby() {
        if (this.isHost) this.sendEvent('RETURN_LOBBY_BROADCAST');
        else this.leaveRoom();
      },

      handleRemoteReturnLobby() {
        matchIntro.stop();
        matchIntro.preload();
        clearTimeout(this._roundStartTimer);
        TC.stop();
        if (typeof HowToAnswerGuide !== 'undefined') HowToAnswerGuide.stop();
        this.isMatchActive = false;
        this.reportIntroReady();
        this.isRoundFinished = false;
        this.currentPlaylist = [];
        this.currentPlayIndex = 0;
        this.currentRoundWinners = [];
        if (Array.isArray(GS.players)) {
          GS.players.forEach(p => { p.score = 0; });
        }
        this.sessionStats = {
          roundsWon: 0,
          totalGuesses: 0,
          correctGuesses: 0,
          fastestGuessSeconds: null,
          roundStartTime: 0
        };
        UI.showScreen('playerLobbyScreen');
        this.renderLobbyUI();
      }
    };


    /* ═══ UNIFIED WINNER SCREEN CONTROLLER ═══ */


    /* ═══ EXACT REPLICA: AAA COMIC VICTORY WINNER CONTROLLER ═══ */
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const compactMotion = matchMedia('(max-width: 767px)');

    const WinnerScreen = {
      show(players) {
        if (typeof MultiplayerEngine !== 'undefined' && MultiplayerEngine.clearActiveSession) {
          MultiplayerEngine.clearActiveSession();
        }
        UI.showScreen('winnerScreen');
        if (typeof SoundManager !== 'undefined' && SoundManager.playWinner) {
          SoundManager.playWinner();
        }

        const playerList = players || GS.players || [];
        this.renderStage(playerList);
        this.renderScoreboard(playerList);
        this.renderMatchSummary(playerList);
        this.fireComicConfetti();
        this.openQrPopup();

        // Auto trigger celebratory party poppers
        setTimeout(() => { if (activeScreen.value === 'winnerScreen') this.triggerPopper('left'); }, 350);
        setTimeout(() => { if (activeScreen.value === 'winnerScreen') this.triggerPopper('right'); }, 600);
      },

      openQrPopup(side = 'all') {
        const hasSpaceForRightPopup = window.innerWidth >= 2280;
        if (side === 'left' || side === 'all') {
          const popup = document.getElementById('cwQrPopup');
          const trigger = document.getElementById('cwQrPillTrigger');
          if (popup) popup.classList.add('active');
          if (trigger) trigger.classList.remove('active');
        }
        if (side === 'right' || (side === 'all' && hasSpaceForRightPopup)) {
          const popupRight = document.getElementById('cwQrPopupRight');
          const triggerRight = document.getElementById('cwQrPillTriggerRight');
          if (popupRight) popupRight.classList.add('active');
          if (triggerRight) triggerRight.classList.remove('active');
        } else if (side === 'all') {
          const popupRight = document.getElementById('cwQrPopupRight');
          const triggerRight = document.getElementById('cwQrPillTriggerRight');
          if (popupRight) popupRight.classList.remove('active');
          if (triggerRight) triggerRight.classList.add('active');
        }
      },

      closeQrPopup(side = 'left') {
        if (side === 'left' || side === 'all') {
          const popup = document.getElementById('cwQrPopup');
          const trigger = document.getElementById('cwQrPillTrigger');
          if (popup) popup.classList.remove('active');
          if (trigger) trigger.classList.add('active');
        }
        if (side === 'right' || side === 'all') {
          const popupRight = document.getElementById('cwQrPopupRight');
          const triggerRight = document.getElementById('cwQrPillTriggerRight');
          if (popupRight) popupRight.classList.remove('active');
          if (triggerRight) triggerRight.classList.add('active');
        }
      },

      openMeme(side = 'all') {},

      closeMeme(side = 'left') {},

      _popperStops: new WeakMap(),
      triggerPopper(side) {
        const popperEl = document.getElementById(side === 'left' ? 'popperLeft' : 'popperRight');
        const box = document.getElementById('confettiBox') || document.body;
        const rect = popperEl?.getBoundingClientRect();
        const cardRect = rect?.width && rect.height ? null : document.querySelector('.comic-winner-card')?.getBoundingClientRect();

        if (popperEl) {
          clearTimeout(this._popperStops.get(popperEl));
          if (popperEl.classList.contains('popping')) {
            const recoil = popperEl.getAnimations().find(animation => animation.animationName === 'popperRecoil');
            if (recoil) { recoil.currentTime = 0; recoil.play(); }
          } else {
            popperEl.classList.add('popping');
          }
          this._popperStops.set(popperEl, setTimeout(() => popperEl.classList.remove('popping'), 450));
        }
        try { SoundManager.playCorrect(); } catch (error) {
          console.warn('Popper sound unavailable:', error.message);
        }

        if (reducedMotion.matches) return;
        let originX, originY;
        if (rect && rect.width > 0 && rect.height > 0) {
          originX = rect.left + rect.width / 2;
          originY = rect.top;
        } else if (cardRect && cardRect.width > 0) {
          originX = side === 'left' ? (cardRect.left + 50) : (cardRect.right - 50);
          originY = cardRect.bottom - 40;
        } else {
          originX = side === 'left' ? window.innerWidth * 0.15 : window.innerWidth * 0.85;
          originY = window.innerHeight - 80;
        }

        const colors = ['#EF4444', '#3B82F6', '#10B981', '#FACC15', '#EC4899', '#8B5CF6', '#FB923C', '#06B6D4'];
        const shapes = ['circle', 'rect', 'star'];
        const count = reducedMotion.matches ? 0 : compactMotion.matches ? 14 : 24;
        const burst = document.createDocumentFragment();
        const particles = [];

        for (let i = 0; i < count; i++) {
          const p = document.createElement('div');
          p.className = 'comic-confetti-burst';
          const shape = shapes[Math.floor(Math.random() * shapes.length)];
          const color = colors[Math.floor(Math.random() * colors.length)];
          const size = 7 + Math.random() * 8;

          let angle;
          if (side === 'left') {
            // Diagonal right & upward: -80deg to -15deg
            angle = (-80 + Math.random() * 65) * (Math.PI / 180);
          } else {
            // Diagonal left & upward: -165deg to -100deg
            angle = (-165 + Math.random() * 65) * (Math.PI / 180);
          }

          const velocity = 280 + Math.random() * 360;
          const endX = Math.cos(angle) * velocity;
          const endY = Math.sin(angle) * velocity;
          const rot = (Math.random() - 0.5) * 720;

          p.style.left = originX + 'px';
          p.style.top = originY + 'px';
          p.style.width = size + 'px';
          p.style.height = (shape === 'rect' ? size * 2.2 : size) + 'px';
          p.style.backgroundColor = color;
          p.style.borderRadius = shape === 'circle' ? '50%' : (shape === 'rect' ? '2px' : '0');
          p.style.setProperty('--tx', `${endX}px`);
          p.style.setProperty('--ty', `${endY}px`);
          p.style.setProperty('--rot', `${rot}deg`);
          p.style.animationDuration = `${0.9 + Math.random() * 0.5}s`;

          burst.appendChild(p);
          particles.push(p);
        }
        box.appendChild(burst);
        setTimeout(() => particles.forEach(p => p.remove()), 1600);
      },

      resolveAvatar(p, fallbackKey = 'aman') {
        if (p && p.avatarImg && (p.avatarImg.endsWith('.svg') || p.avatarImg.endsWith('.webp') || p.avatarImg.endsWith('.png'))) {
          return p.avatarImg;
        }
        const rawAv = (p && (p.avatar || (p.name && p.name.toLowerCase()))) || fallbackKey;
        const avKey = String(rawAv).toLowerCase().replace(/[^a-z0-9]/g, '');
        if (typeof AVATAR_MAP !== 'undefined' && AVATAR_MAP[avKey]) {
          return AVATAR_MAP[avKey].img;
        }
        const fbKey = String(fallbackKey).toLowerCase().replace(/[^a-z0-9]/g, '');
        if (typeof AVATAR_MAP !== 'undefined' && AVATAR_MAP[fbKey]) {
          return AVATAR_MAP[fbKey].img;
        }
        return 'avvtar/aman.svg';
      },

      renderScoreboard(players) {
        const c = document.getElementById('winnerScoreboardList');
        if (!c) return;
        const sorted = [...(players || [])].sort((a, b) => (b.score || 0) - (a.score || 0));
        if (sorted.length === 0) {
          c.innerHTML = '<div style="font-size:11px;font-weight:700;color:#64748B;text-align:center;padding:8px 0;">No scores recorded</div>';
          return;
        }
        c.innerHTML = sorted.map((p, i) => {
          const rank = scoreRank(sorted, p);
          const isChamp = rank === 1 && (p.score || 0) > 0;
          const defaultKey = i === 0 ? 'ayank' : i === 1 ? 'ayush' : i === 2 ? 'joel' : i === 3 ? 'praggya' : 'ruhaan';
          const avSrc = this.resolveAvatar(p, defaultKey);
          const escapeFn = (typeof SecurityUtil !== 'undefined' && SecurityUtil.escapeHtml) ? SecurityUtil.escapeHtml : (s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'));
          const safeName = escapeFn(p.name || ('Player ' + rank));
          const score = p.score != null ? p.score : 0;
          return `
            <div class="sb-row ${isChamp ? 'sb-champ' : ''}">
              <div class="sb-left">
                <span class="sb-rank">${rank}</span>
                <div class="sb-avatar-mini" data-scene-player="${scenePlayerKey(p, players)}"><img src="${SecurityUtil.escapeHtml(avSrc)}" alt="${safeName}" onerror="this.onerror=null;this.src='avvtar/${defaultKey}.webp'" /></div>
                <span class="sb-name">${safeName.toUpperCase()}</span>
              </div>
              <span class="sb-score">${score} PTS</span>
            </div>
          `;
        }).join('');
      },

      renderStage(players) {
        const sorted = [...(players || [])].sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0));
        if (sorted.length === 0) return;

        // 1st Place (Champion)
        const p1 = sorted[0];
        const p1Score = p1 ? (Number(p1.score) || 0) : 0;

        const champNameEl = document.getElementById('champName');
        const champScoreEl = document.getElementById('champScore');
        const champAvatarImg = document.getElementById('champAvatarImg');

        if (champNameEl) champNameEl.textContent = podiumLabel(sorted, p1, 'PLAYER 1');
        if (champScoreEl) champScoreEl.textContent = p1Score + ' POINTS';
        if (champAvatarImg) {
          champAvatarImg.onerror = function() { this.onerror = null; this.src = 'avvtar/ayank.webp'; };
          champAvatarImg.src = this.resolveAvatar(p1, 'ayank');
          champAvatarImg.alt = p1 ? (p1.name || 'Champion') : 'Champion';
        }

        // 2nd Place (Silver)
        const p2 = sorted.find(p => scoreRank(sorted, p) === 2);
        const p2Score = p2 ? (Number(p2.score) || 0) : 0;
        const silverCard = document.getElementById('silverCard');
        const silverName = document.getElementById('silverName');
        const silverScore = document.getElementById('silverScore');
        const silverImg = document.getElementById('silverAvatarImg');

        if (silverCard) {
          if (p2) {
            silverCard.style.opacity = '1';
            silverCard.style.visibility = 'visible';
            if (silverName) silverName.textContent = podiumLabel(sorted, p2, 'PLAYER 2');
            if (silverScore) silverScore.textContent = p2Score + ' POINTS';
            if (silverImg) {
              silverImg.onerror = function() { this.onerror = null; this.src = 'avvtar/ayush.webp'; };
              silverImg.src = this.resolveAvatar(p2, 'ayush');
              silverImg.alt = p2.name || '2nd Place';
            }
          } else {
            silverCard.style.opacity = '0.35';
            if (silverName) silverName.textContent = '---';
            if (silverScore) silverScore.textContent = '0 POINTS';
          }
        }

        // 3rd Place (Bronze)
        const p3 = sorted.find(p => scoreRank(sorted, p) === 3);
        const p3Score = p3 ? (Number(p3.score) || 0) : 0;
        const bronzeCard = document.getElementById('bronzeCard');
        const bronzeName = document.getElementById('bronzeName');
        const bronzeScore = document.getElementById('bronzeScore');
        const bronzeImg = document.getElementById('bronzeAvatarImg');

        if (bronzeCard) {
          if (p3) {
            bronzeCard.style.opacity = '1';
            bronzeCard.style.visibility = 'visible';
            if (bronzeName) bronzeName.textContent = podiumLabel(sorted, p3, 'PLAYER 3');
            if (bronzeScore) bronzeScore.textContent = p3Score + ' POINTS';
            if (bronzeImg) {
              bronzeImg.onerror = function() { this.onerror = null; this.src = 'avvtar/joel.webp'; };
              bronzeImg.src = this.resolveAvatar(p3, 'joel');
              bronzeImg.alt = p3.name || '3rd Place';
            }
          } else {
            bronzeCard.style.opacity = '0.35';
            if (bronzeName) bronzeName.textContent = '---';
            if (bronzeScore) bronzeScore.textContent = '0 POINTS';
          }
        }
      },

      renderMatchSummary(players) {
        const sorted = [...(players || [])].sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0));
        const p1 = sorted[0];

        const roundsWonEl = document.getElementById('summaryRoundsWon');
        const accuracyEl = document.getElementById('summaryAccuracy');
        const fastestEl = document.getElementById('summaryFastest');
        const pointsEl = document.getElementById('summaryPoints');

        const totalRounds = (MultiplayerEngine.currentPlaylist && MultiplayerEngine.currentPlaylist.length) || 20;
        const stats = MultiplayerEngine.sessionStats || { roundsWon: 0, totalGuesses: 0, correctGuesses: 0, fastestGuessSeconds: null };
        const p1Score = p1 ? (Number(p1.score) || 0) : 0;

        if (roundsWonEl) roundsWonEl.textContent = `${stats.roundsWon} / ${totalRounds}`;
        if (accuracyEl) {
          const acc = stats.totalGuesses > 0 ? Math.round((stats.correctGuesses / stats.totalGuesses) * 100) : 0;
          accuracyEl.textContent = `${acc}%`;
        }
        if (fastestEl) fastestEl.textContent = stats.fastestGuessSeconds ? `${stats.fastestGuessSeconds}s` : '—';
        if (pointsEl) pointsEl.textContent = p1Score;
      },

      fireComicConfetti() {
        const box = document.getElementById('confettiBox');
        if (!box) return;
        box.innerHTML = '';
        const colors = ['#EF4444', '#3B82F6', '#10B981', '#FACC15', '#EC4899', '#8B5CF6'];
        const count = reducedMotion.matches ? 0 : compactMotion.matches ? 20 : 36;
        const fragment = document.createDocumentFragment();
        const pieces = [];
        for (let i = 0; i < count; i++) {
          const el = document.createElement('div');
          el.className = 'comic-confetti-piece';
          const size = 6 + Math.random() * 8;
          const isRibbon = Math.random() > 0.5;
          el.style.cssText = 'left:' + (Math.random() * 100) + '%;' +
            'background:' + colors[Math.floor(Math.random() * colors.length)] + ';' +
            'width:' + size + 'px; height:' + (size * (isRibbon ? 2.5 : 1)) + 'px;' +
            'border-radius:' + (isRibbon ? '1px' : '50%') + ';' +
            'animation-duration:' + (2 + Math.random() * 2.5) + 's;' +
            'animation-delay:' + (Math.random() * 1.5) + 's;' +
            'opacity:' + (0.7 + Math.random() * 0.3) + ';';
          fragment.appendChild(el);
          pieces.push(el);
        }
        box.appendChild(fragment);
        setTimeout(() => pieces.forEach(piece => piece.remove()), 6500);
      }
    };

    const transitionScreen = createScreenTransition();

    const UI = {
      showScreen(id) {
        // Legacy effects query visibility synchronously in the same call stack.
        const previous = document.getElementById(activeScreen.value);
        const incoming = document.getElementById(id);
        if (previous?.id !== id) {
          let roomCard;
          if (previous?.id === 'homeScreen' && id === 'playerLobbyScreen' &&
              !new URLSearchParams(location.search).has('room')) {
            const selector = MultiplayerEngine.isHost ? '.h-card-create' : '.h-card-join';
            roomCard = previous.querySelector(selector);
          }
          transitionScreen(previous, incoming, roomCard);
        }
        if (previous && previous.id !== id) {
          previous.classList.remove('active');
          previous.removeAttribute('data-scene-managed');
        }
        activeScreen.value = id;
        incoming?.classList.add('active');
        if (previous?.id === 'gameScreen' && id !== 'gameScreen') {
          TC.clear();
          FrameDisplay.stopArtworkWarmup();
          MultiplayerEngine.clearRoundAction();
        }
        document.body.classList.toggle('in-game-screen', id === 'gameScreen');
        if (id !== 'gameScreen') document.body.classList.remove('mobile-chat-open', 'mobile-typing', 'keyboard-visible');
        if (id === 'winnerScreen') {
          document.body.style.overflow = 'hidden';
          document.documentElement.style.overflow = 'hidden';
        } else {
          document.body.style.overflow = '';
          document.documentElement.style.overflow = '';
        }
        this.updateSkipButtonVisibility();
      },
      updateSkipButtonVisibility() {
        const isOnline = typeof GameController !== 'undefined' && !!GameController._onlineMode;
        let isHost = true;
        if (isOnline) {
          if (typeof MultiplayerEngine !== 'undefined' && MultiplayerEngine.roomCode) {
            isHost = !!MultiplayerEngine.isHost;
          } else if (typeof RoomLobby !== 'undefined' && RoomLobby.isHost !== undefined) {
            isHost = !!RoomLobby.isHost;
          } else {
            isHost = false;
          }
        }
        const shouldShow = !isOnline || isHost;
        const skipBtn = document.getElementById('skipBtn');
        if (skipBtn) {
          if (shouldShow) {
            skipBtn.style.removeProperty('display');
          } else {
            skipBtn.style.setProperty('display', 'none', 'important');
          }
        }
        const lbActions = document.querySelector('.leaderboard-actions');
        if (lbActions) {
          if (shouldShow) {
            lbActions.style.removeProperty('display');
          } else {
            lbActions.style.setProperty('display', 'none', 'important');
          }
        }
        if (document.body) {
          document.body.classList.toggle('is-host-player', shouldShow);
          document.body.classList.toggle('is-client-player', !shouldShow);
        }
      },
      updateLoadProgress(progress, type) {
        const isOnline = type === 'online';
        const barId = isOnline ? 'onlineLoadBar' : 'loadBar';
        const txtId = isOnline ? 'onlineLoadPercent' : 'loadPercent';
        const contId = isOnline ? 'onlineLobbyLoading' : 'lobbyLoading';
        const titleId = isOnline ? 'onlineLoadTitleText' : 'loadTitleText';

        const bar = document.getElementById(barId);
        const txt = document.getElementById(txtId);
        const cont = document.getElementById(contId);
        const title = document.getElementById(titleId);

        const normalized = typeof progress === 'number'
          ? { loaded: 0, total: 0, percent: progress }
          : (progress || { loaded: 0, total: 0, percent: 0 });
        const percent = Math.max(0, Math.min(100, normalized.percent ?? 0));

        GS.framesLoaded = percent >= 100;

        if (cont) cont.style.display = 'block';
        if (bar) {
          bar.style.width = `${percent}%`;
          if (percent >= 100) {
            bar.style.background = 'var(--nb-green, #84CC16)';
            bar.style.animation = 'none';
          } else {
            bar.style.background = 'linear-gradient(135deg, var(--nb-green, #84CC16) 25%, #a3e635 25%, #a3e635 50%, var(--nb-green, #84CC16) 50%, var(--nb-green, #84CC16) 75%, #a3e635 75%, #a3e635 100%)';
            bar.style.animation = 'nbBarberPole 0.8s linear infinite';
          }
        }
        if (txt) {
          txt.textContent = `${Math.round(percent)}%`;
          txt.style.background = percent >= 100 ? 'var(--nb-green, #84CC16)' : 'var(--nb-yellow, #FACC15)';
        }
        if (title) {
          title.textContent = percent >= 100 ? 'All Frames Loaded & Ready!' : 'Preloading Game Frames...';
        }

        if (isOnline) {
          if (typeof RoomLobby !== 'undefined' && RoomLobby.channel) RoomLobby.updatePlayerLoadProgress(normalized);
        } else {
          if (percent >= 100) {
            GS.framesLoaded = true;
            if (Array.isArray(GS.players)) {
              GS.players.forEach(p => {
                p.loaded = true;
                p.loadProgress = 100;
              });
            }
          } else if (Array.isArray(GS.players)) {
            GS.players.forEach(p => {
              p.loaded = false;
              p.loadProgress = Math.round(percent);
            });
          }
          if (activeScreen.value === 'playerLobbyScreen') {
            const loaded = percent >= 100;
            for (const badge of document.querySelectorAll('[data-player-load-status]')) {
              badge.classList.toggle('bg-[#86EFAC]', loaded);
              badge.classList.toggle('text-[#14532D]', loaded);
              badge.classList.toggle('bg-[#FEF08A]', !loaded);
              badge.classList.toggle('text-[#854D0E]', !loaded);
              const label = badge.firstElementChild;
              if (label) label.textContent = loaded ? '✅ READY' : '⏳ LOADING (' + Math.round(percent) + '%)...';
            }
            PlayerLobby.renderReadiness();
          }
          const startBtn = document.getElementById('lobbyStartBtn');
          const canStart = GS.players.length === 1 || (GS.players.length > 1 && GS.framesLoaded);
          if (startBtn) startBtn.disabled = !canStart;
        }
      },
      renderLB() {
        const c = document.getElementById('leaderboard'); if (!c) return;
        const sorted = [...GS.players].sort((a, b) => b.score - a.score);
        const cj = GS.judge.currentJudge, isJP = SM.is(GS.PHASES.JUDGE_PHASE);
        const colors = ['var(--nb-yellow, #FACC15)', 'var(--nb-blue, #3B82F6)', 'var(--nb-pink, #FF6B9D)', 'var(--nb-green, #84CC16)', 'var(--nb-orange, #FB923C)'];
        let rank = 1;
        c.innerHTML = sorted.map((p, i) => {
          if (i > 0 && p.score < sorted[i - 1].score) rank = i + 1;
          const isJ = p.name === cj, ja = isJ && isJP;
          const color = colors[i % colors.length];
          const av = renderAvatar(p, 'lb');
          const rankDisplay = (i === 0 && p.score > 0) ? '👑' : `${rank}`;
          const realIdx = GS.players.findIndex(x => x.name === p.name && (x.avatar === p.avatar || x.avatarImg === p.avatarImg));
          const safeName = SecurityUtil.escapeHtml(p.name);
          return `<div class="lb-item ${i === 0 && p.score > 0 ? 'top' : ''} ${isJ ? 'is-j' : ''} ${ja ? 'j-act' : ''}">
            <span class="lb-rank">${rankDisplay}</span>
            <div class="lb-av-wrap" data-scene-player="${scenePlayerKey(p, GS.players)}" style="background:${color};">${av}</div>
            <div class="lb-name-group" title="${safeName}">
              <span class="lb-name">${safeName}</span>
              ${isJ ? '<span class="lb-judge-badge">JUDGE</span>' : ''}
            </div>
            <div class="lb-score-cluster">
              <span class="lb-score">${p.score}</span>
            </div>
          </div>`;
        }).join('');
      },
      renderScoring() {
        const c = document.getElementById('scoringGrid'); if (!c) return;
        const cj = GS.judge.currentJudge;
        const isOnline = GameController._onlineMode;
        const isHost = (typeof MultiplayerEngine !== 'undefined' && MultiplayerEngine.isHost) || (typeof RoomLobby !== 'undefined' && RoomLobby.isHost);
        const disableAll = isOnline && !isHost;

        const colors = ['var(--nb-pink, #FF6B9D)', 'var(--nb-blue, #3B82F6)', 'var(--nb-yellow, #FACC15)', 'var(--nb-green, #84CC16)', 'var(--nb-orange, #FB923C)'];
        c.innerHTML = GS.players.map((p, i) => {
          const isJ = p.name === cj;
          const pts = isJ ? GS.settings.judgePoints : GS.settings.pointsPerAnswer;
          const av = renderAvatar(p, 'sp');
          const color = colors[i % colors.length];
          const keyBadge = i < 8 ? `<span class="sp-key" aria-hidden="true">${i + 1}</span>` : '';
          const safeName = SecurityUtil.escapeHtml(p.name);
          return `<div class="sp-wrap ${isJ ? 'is-j' : ''}">
            <div class="sp-btn-anchor">
              <button class="spbtn" style="background: ${color} !important;" onclick="GameController.scoringClick(${i})" data-pi="${i}" aria-label="Award point to ${safeName}" ${disableAll ? 'disabled' : ''}>${av}</button>
              ${keyBadge}
            </div>
            <span class="sp-name">${safeName}${isJ ? ' <span class="sp-judge-tag">JUDGE</span>' : ''}</span>
          </div>`;
        }).join('');

        const sub = document.getElementById('scoringSub');
        const wait = document.getElementById('waitingHostInd');
        if (isOnline && !isHost) {
          if (sub) sub.style.display = 'none';
          if (wait) wait.style.display = 'block';
        } else {
          if (sub) sub.style.display = 'block';
          if (wait) wait.style.display = 'none';
          if (sub) sub.textContent = 'Click the player who answered correctly';
        }
      },
      disableScoring() { document.querySelectorAll('.spbtn').forEach(b => b.disabled = true); },
      markSelected(idx) { const b = document.querySelector(`.spbtn[data-pi="${idx}"]`); if (b) { b.classList.add('sel'); b.disabled = true; } },
      showScoringOv(v) { const o = document.getElementById('scoringOv'); if (!o) return; o.classList.toggle('on', v); if (v) { this.renderScoring(); const locked = document.getElementById('lockedInd'); const skipped = document.getElementById('skippedInd'); if (locked) locked.classList.remove('on'); if (skipped) skipped.classList.remove('on'); } },
      showNonk(v) {
        const p = document.getElementById('nonkPanel'); if (!p) return;
        p.classList.toggle('on', v);
        if (v) {
          const btn = document.getElementById('nonkBtn');
          const isOnline = GameController._onlineMode;
          const isHost = typeof RoomLobby !== 'undefined' && RoomLobby.isHost;
          if (btn) btn.disabled = isOnline && !isHost;
          const skipMsg = document.getElementById('skipMsgEl'); if (skipMsg) skipMsg.classList.remove('on');
        }
      },
      setSkipControlsDisabled(disabled) {
        ['skipBtn', 'superSkipBtn'].forEach(id => {
          const btn = document.getElementById(id);
          if (btn) btn.disabled = disabled;
        });
      },
      showLocked() { const e = document.getElementById('lockedInd'); if (e) e.classList.add('on'); },
      showSkipped() { const e = document.getElementById('skippedInd'); if (e) e.classList.add('on'); },
      renderFinalLB() {
        const c = document.getElementById('finalLB'); if (!c) return;
        const sorted = [...GS.players].sort((a, b) => b.score - a.score);
        let rank = 1;
        c.innerHTML = sorted.map((p, i) => {
          if (i > 0 && p.score < sorted[i - 1].score) rank = i + 1;
          const av = p.avatarImg
            ? `<img src="${p.avatarImg}" alt="${p.name}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center;">`
            : `<span style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:18px;">${p.avatar ? `<svg class="svg-icon" style="width:1.5em;height:1.5em"><use href="#icon-${p.avatar}" /></svg>` : ''}</span>`;
          const safeName = SecurityUtil.escapeHtml(p.name);
          return `<div class="lb-item ${i === 0 ? 'top' : ''}">
            <span class="lb-rank">${rank}</span>
            <div class="lb-av-wrap">${av}</div>
            <span class="lb-name">${safeName}</span>
            <span class="lb-score">${Number(p.score) || 0}</span>
          </div>`;
        }).join('');
      }
    };

    /* ═══ FRAME DISPLAY with smooth transitions ═══ */
    const FrameDisplay = createFrameDisplay({
  get GS() { return GS },
  get MultiplayerEngine() { return MultiplayerEngine },
  get PaletteManager() { return PaletteManager },
  get SoundManager() { return SoundManager },
});
    window.MultiplayerEngine = MultiplayerEngine;

    // Safety auto-formatter for answer overlay title
    try {
      const _atEl = document.getElementById('ansTitle');
      if (_atEl) {
        const _atObs = new MutationObserver(() => {
          const l = (_atEl.textContent || '').trim().length;
          _atEl.classList.toggle('ans-title-long', l > 35 && l <= 60);
          _atEl.classList.toggle('ans-title-xlong', l > 60);
        });
        _atObs.observe(_atEl, { childList: true, characterData: true, subtree: true });
      }
    } catch (_) {}

    /* ═══ GAME CONTROLLER ═══ */
    const GameController = createGameController({
  get GS() { return GS },
  get Scores() { return Scores },
  get ConnectionStatus() { return ConnectionStatus },
  get Judges() { return Judges },
  get UI() { return UI },
  get SoundManager() { return SoundManager },
  get TC() { return TC },
  get SM() { return SM },
  get FrameDisplay() { return FrameDisplay },
  get activeScreen() { return activeScreen },
  get taglines() { return taglines },
  get RoomLobby() { return RoomLobby },
  get ChatEngine() { return ChatEngine },
  get MultiplayerEngine() { return MultiplayerEngine },
  get WinnerScreen() { return WinnerScreen },
  get Spectator() { return Spectator },
  get PaletteManager() { return PaletteManager },
});


    /* ═══ ADMIN ═══ */
    const AdminPanel = {
      open() { SoundManager.playClick(); const modal = document.getElementById('adminModal'); if (modal) modal.classList.add('active'); this.renderSections(); this.renderPlayers(); this.updatePreview(); this.loadCfg(); this.tab('players'); },
      close() { SoundManager.playClick(); this.saveCfg(); const modal = document.getElementById('adminModal'); if (modal) modal.classList.remove('active'); UI.renderLB(); },
      previewWinner() {
        SoundManager.playClick(); this.saveCfg();
        const modal = document.getElementById('adminModal'); if (modal) modal.classList.remove('active');
        // give players a demo spread so the podium/standings look populated
        // (any real game start/replay resets every score to 0)
        const n = GS.players.length;
        GS.players.forEach((p, i) => { p.score = Math.max(0, (n - i) * 50 - (i % 2) * 10); });
        GameController._showEndGameUI(false); // preview must not wipe a saved in-progress game
      },
      tab(name) {
        SoundManager.playClick();
        document.querySelectorAll('.admin-tab').forEach(t => { t.classList.remove('active'); t.setAttribute('aria-selected', 'false'); });
        document.querySelectorAll('.admin-tab-content').forEach(c => c.classList.remove('active'));
        const activeTab = document.querySelector(`[onclick="AdminPanel.tab('${name}')"]`);
        const tabContent = document.getElementById(`tab-${name}`);
        if (activeTab) { activeTab.classList.add('active'); activeTab.setAttribute('aria-selected', 'true'); }
        if (tabContent) tabContent.classList.add('active');
        if (name === 'players') this.updatePreview();
        if (name === 'sounds') this.renderSounds();
      },
      loadCfg() {
        const cfgTimer = document.getElementById('cfgTimer');
        const cfgJudgeTimer = document.getElementById('cfgJudgeTimer');
        const cfgReveal = document.getElementById('cfgReveal');
        const cfgPts = document.getElementById('cfgPts');
        const cfgJPts = document.getElementById('cfgJPts');
        const cfgMsg = document.getElementById('cfgMsg');
        const cfgVol = document.getElementById('cfgVol');
        if (cfgTimer) cfgTimer.value = GS.settings.timerDuration;
        if (cfgJudgeTimer) cfgJudgeTimer.value = GS.settings.judgePhaseDuration;
        if (cfgReveal) cfgReveal.value = GS.settings.answerRevealDuration;
        if (cfgPts) cfgPts.value = GS.settings.pointsPerAnswer;
        if (cfgJPts) cfgJPts.value = GS.settings.judgePoints;
        if (cfgMsg) cfgMsg.value = GS.settings.creatorMessage;
        if (cfgVol) cfgVol.value = SoundManager.vol * 100;
      },
      saveCfg() {
        const cfgTimer = document.getElementById('cfgTimer');
        const cfgJudgeTimer = document.getElementById('cfgJudgeTimer');
        const cfgReveal = document.getElementById('cfgReveal');
        const cfgPts = document.getElementById('cfgPts');
        const cfgJPts = document.getElementById('cfgJPts');
        const cfgMsg = document.getElementById('cfgMsg');
        const cfgVol = document.getElementById('cfgVol');
        GS.settings.timerDuration = parseInt(cfgTimer && cfgTimer.value) || 20;
        GS.settings.judgePhaseDuration = parseInt(cfgJudgeTimer && cfgJudgeTimer.value) || 5;
        GS.settings.answerRevealDuration = parseInt(cfgReveal && cfgReveal.value) || 2;
        GS.settings.pointsPerAnswer = parseInt(cfgPts && cfgPts.value) || 10;
        GS.settings.judgePoints = parseInt(cfgJPts && cfgJPts.value) || 20;
        GS.settings.creatorMessage = (cfgMsg && cfgMsg.value) || 'tanmay, Tanuj, Darshan, Akash, Anmol (timestamp guy) and members of smoc(whatsapp group)';
        { const volVal = cfgVol ? parseFloat(cfgVol.value) : NaN; SoundManager.setVolume(Number.isFinite(volVal) ? volVal / 100 : 0.25); }
      },

      /* ── Sounds tab ── */
      _soundDefs: [
        {
          category: 'UI', sounds: [
            { key: 'click', label: 'Button Click', play: () => SoundManager.playClick() },
            { key: 'hover', label: 'Button Hover', play: () => SoundManager.playHover() },
            { key: 'skip', label: 'Skip / Error', play: () => SoundManager.playSkip() },
          ]
        },
        {
          category: '⏳ Countdown', sounds: [
            { key: 'countBeep', label: 'Count Beep (3/2/1)', play: () => SoundManager.playCountBeep(2) },
            { key: 'fanfare', label: 'GO! Fanfare', play: () => SoundManager.playCountBeep(0) },
          ]
        },
        {
          category: '<svg class="svg-icon"><use href="#icon-clapperboard" /></svg> Cinematic Intro', sounds: [
            { key: 'hum', label: 'Ambient Hum', play: () => SoundManager.playHum() },
            { key: 'whoosh', label: 'Whoosh', play: () => SoundManager.playWhoosh() },
            { key: 'flare', label: 'Flare Burst', play: () => SoundManager.playFlare() },
            { key: 'typing', label: 'Typing Effect', play: () => { SoundManager.playTyping(); SoundManager.playTyping(); SoundManager.playTyping(); } },
            { key: 'divider', label: 'Divider Expand', play: () => SoundManager.playDivider() },
            { key: 'tagline', label: 'Tagline Appear', play: () => SoundManager.playTagline() },
            { key: 'sweepOut', label: 'Sweep Out', play: () => SoundManager.playSweepOut() },
          ]
        },
        {
          category: '<svg class="svg-icon"><use href="#icon-gamepad-2" /></svg> Game Flow', sounds: [
            { key: 'gameStart', label: 'Game Start', play: () => SoundManager.playGameStart() },
            { key: 'sectionIntro', label: 'Section Intro', play: () => SoundManager.playSectionIntro() },
            { key: 'roundStart', label: 'Round Start', play: () => SoundManager.playRoundStart() },
            { key: 'transition', label: 'Round Transition', play: () => SoundManager.playTransition() },
          ]
        },
        {
          category: '<svg class="svg-icon"><use href="#icon-image" /></svg> Frame', sounds: [
            { key: 'frameIn', label: 'Frame Reveal', play: () => SoundManager.playFrameIn() },
            { key: 'dialogueIn', label: 'Dialogue Typing', play: () => SoundManager.playDialogueIn() },
          ]
        },
        {
          category: 'Timer', sounds: [
            { key: 'tick', label: 'Timer Tick', play: () => SoundManager.playTick() },
            { key: 'tickWarn', label: 'Timer Warning', play: () => SoundManager.playTickWarn() },
          ]
        },
        {
          category: '<svg class="svg-icon"><use href="#icon-target" /></svg> Scoring', sounds: [
            { key: 'reveal', label: 'Answer Reveal', play: () => SoundManager.playReveal() },
            { key: 'scoring', label: 'Scoring Phase', play: () => SoundManager.playScoring() },
            { key: 'selPlayer', label: 'Player Selected', play: () => SoundManager.playSelPlayer() },
          ]
        },
        {
          category: '<svg class="svg-icon"><use href="#icon-trophy" /></svg> End', sounds: [
            { key: 'winner', label: 'Winner Fanfare', play: () => SoundManager.playWinner() },
            { key: 'pop', label: 'Confetti Pop', play: () => SoundManager.playPop() },
          ]
        },
      ],
      renderSounds() {
        const container = document.getElementById('soundsTabContent');
        if (!container) return;
        let html = '';
        this._soundDefs.forEach(cat => {
          html += `<div class="snd-category"><div class="snd-category-title">${cat.category}</div>`;
          cat.sounds.forEach(snd => {
            const cfg = SoundManager._sc(snd.key);
            html += `<div class="snd-row ${cfg.enabled ? '' : 'disabled'}" id="srow-${snd.key}">
              <label class="snd-toggle">
                <input type="checkbox" ${cfg.enabled ? 'checked' : ''} onchange="AdminPanel.setSoundEnabled('${snd.key}',this.checked)">
                <span class="snd-slider-bg"></span>
              </label>
              <span class="snd-name">${snd.label}</span>
              <div class="snd-range-wrap">
                <span class="snd-range-lbl">Pitch ${Math.round(cfg.pitch * 100)}%</span>
                <input type="range" min="0.25" max="3" step="0.05" value="${cfg.pitch}"
                  oninput="AdminPanel.setSoundPitch('${snd.key}',parseFloat(this.value));this.previousElementSibling.textContent='Pitch '+Math.round(this.value*100)+'%'">
              </div>
              <div class="snd-range-wrap">
                <span class="snd-range-lbl">Speed ${Math.round(cfg.speed * 100)}%</span>
                <input type="range" min="0.25" max="3" step="0.05" value="${cfg.speed}"
                  oninput="AdminPanel.setSoundSpeed('${snd.key}',parseFloat(this.value));this.previousElementSibling.textContent='Speed '+Math.round(this.value*100)+'%'">
              </div>
              <select class="snd-style-sel" onchange="AdminPanel.setSoundStyle('${snd.key}',this.value)">
                <option value="default" ${cfg.style === 'default' ? 'selected' : ''}>Default</option>
                <option value="retro"   ${cfg.style === 'retro' ? 'selected' : ''}>Retro</option>
                <option value="soft"    ${cfg.style === 'soft' ? 'selected' : ''}>Soft</option>
                <option value="arcade"  ${cfg.style === 'arcade' ? 'selected' : ''}>Arcade</option>
              </select>
              <button class="snd-play-btn" onclick="AdminPanel.previewSound('${snd.key}')" title="Preview">▶</button>
            </div>`;
          });
          html += '</div>';
        });
        container.innerHTML = html;
      },
      setSoundEnabled(key, val) {
        SoundManager._sc(key).enabled = val;
        const row = document.getElementById('srow-' + key);
        if (row) row.classList.toggle('disabled', !val);
      },
      setSoundPitch(key, val) { SoundManager._sc(key).pitch = val; },
      setSoundSpeed(key, val) { SoundManager._sc(key).speed = val; },
      setSoundStyle(key, val) { SoundManager._sc(key).style = val; },
      previewSound(key) {
        SoundManager.init();
        const def = this._soundDefs.flatMap(c => c.sounds).find(s => s.key === key);
        if (def) def.play();
      },
      resetAllSounds() {
        SoundManager.resetSounds();
        this.renderSounds();
        SoundManager.playClick();
      },
      updatePreview() {
        const t = Judges.calcTotal(), n = GS.players.length, p = n > 0 ? Math.max(1, Math.floor(t / n)) : 0;
        const prevTotal = document.getElementById('prevTotalRounds');
        const prevRPJ = document.getElementById('prevRPJ');
        if (prevTotal) prevTotal.textContent = t;
        if (prevRPJ) prevRPJ.textContent = p;
      },
      renderSections() {
        const c = document.getElementById('sectionList');
        if (!c) return;
        if (!GS.sections.length) { c.innerHTML = '<div style="text-align:center;color:#888;padding:36px;">No sections yet</div>'; return; }
        c.innerHTML = GS.sections.map((sec, si) => `
      <div class="section-card ${sec.collapsed ? 'collapsed' : ''}" data-s="${si}">
        <div class="section-card-header" onclick="AdminPanel.toggleSec(${si})">
          <select class="section-icon-select" onclick="event.stopPropagation()" onchange="AdminPanel.setSecIcon(${si},this.value)">${sectionIcons.map((ic, ii) => { const m = ic.match(/#icon-([a-z0-9-]+)/); return `<option value="${ii}" ${sec.icon === ic ? 'selected' : ''}>${m ? m[1].replace(/-/g, ' ') : 'icon'}</option>`; }).join('')}</select>
          <input type="text" value="${sec.name}" placeholder="Section Name" onclick="event.stopPropagation()" onchange="AdminPanel.setSecName(${si},this.value)">
          <div class="section-meta"><span class="rc">${sec.frames.filter(f => (f.content && f.answer) || ((f.type === 'dialogue' || f.type === 'plot') && (f.dialogue || f.plot) && f.answer)).length} rounds</span><button onclick="event.stopPropagation();AdminPanel.delSec(${si})"><svg class="svg-icon"><use href="#icon-trash-2" /></svg></button></div>
        </div>
        <div class="section-content">
          <div class="frame-list">${sec.frames.map((fr, fi) => `
            <div class="frame-item">
              <div class="frame-item-hdr"><span class="fn">Round #${fi + 1}</span><button onclick="AdminPanel.delFrame(${si},${fi})">×</button></div>
              <div class="frame-item-row"><label>Type:</label><select onchange="AdminPanel.setFrType(${si},${fi},this.value)"><option value="emoji" ${fr.type === 'emoji' ? 'selected' : ''}><svg class="svg-icon"><use href="#icon-smile" /></svg> Emoji</option><option value="image" ${fr.type === 'image' ? 'selected' : ''}><svg class="svg-icon"><use href="#icon-image" /></svg> Image URL</option><option value="eye" ${fr.type === 'eye' ? 'selected' : ''}><svg class="svg-icon"><use href="#icon-eye" /></svg> Eye Reveal</option><option value="dialogue" ${fr.type === 'dialogue' ? 'selected' : ''}><svg class="svg-icon"><use href="#icon-message-circle" /></svg> Dialogue</option></select></div>
              ${fr.type === 'dialogue' ? `
                <div class="frame-item-row"><label>Dialogue:</label><input type="text" value="${fr.dialogue || ''}" placeholder="Enter the famous dialogue..." onchange="AdminPanel.setFrDialogue(${si},${fi},this.value)"></div>
                <div class="frame-item-row"><label>Context:</label><input type="text" value="${fr.context || ''}" placeholder="Optional hint/context..." onchange="AdminPanel.setFrContext(${si},${fi},this.value)"></div>
              `: fr.type === 'eye' ? `
                <div class="frame-item-row"><label>Eye Image:</label><input type="text" value="${fr.content || ''}" placeholder="guesstheeye/name-eye.jpg" onchange="AdminPanel.setFrContent(${si},${fi},this.value)"></div>
                <div class="frame-item-row"><label>Full Photo:</label><input type="text" value="${fr.revealContent || ''}" placeholder="guesstheeye/name-full.jpg" onchange="AdminPanel.setFrRevealContent(${si},${fi},this.value)"></div>
              `: `
                <div class="frame-item-row"><label>${fr.type === 'emoji' ? 'Emoji:' : 'URL:'}</label><input type="text" value="${fr.content || ''}" placeholder="${fr.type === 'emoji' ? 'Enter emoji...' : 'Enter image URL...'}" onchange="AdminPanel.setFrContent(${si},${fi},this.value)"></div>
              `}
              <div class="frame-item-row"><label>Answer:</label><input type="text" value="${fr.answer || ''}" placeholder="Movie/Show name..." onchange="AdminPanel.setFrAnswer(${si},${fi},this.value)"></div>
              <div class="frame-item-row"><label>Year:</label><input type="text" value="${fr.year || ''}" placeholder="Year (optional)" onchange="AdminPanel.setFrYear(${si},${fi},this.value)"></div>
            </div>`).join('')}
          </div>
          <button class="add-frame-btn" onclick="AdminPanel.addFrame(${si})"><svg class="svg-icon"><use href="#icon-plus" /></svg> Add Round</button>
        </div>
      </div>`).join('');
        this.updatePreview();
      },
      addSection() { SoundManager.playClick(); GS.sections.push({ id: GS.nextSectionId++, name: `Section ${GS.sections.length + 1}`, icon: sectionIcons[Math.floor(Math.random() * sectionIcons.length)], collapsed: false, frames: [] }); this.renderSections(); },
      delSec(si) { SoundManager.playClick(); if (GS.sections.length <= 1) { alert('Need at least one section!'); return; } if (confirm(`Delete "${GS.sections[si].name}"?`)) { GS.sections.splice(si, 1); this.renderSections(); } },
      toggleSec(si) { SoundManager.playClick(); GS.sections[si].collapsed = !GS.sections[si].collapsed; this.renderSections(); },
      setSecName(si, v) { GS.sections[si].name = v; },
      setSecIcon(si, v) { const ic = sectionIcons[parseInt(v, 10)]; if (ic) GS.sections[si].icon = ic; },
      addFrame(si) { SoundManager.playClick(); const isEyeSection = /guess the eye/i.test(GS.sections[si].name || ''); GS.sections[si].frames.push(isEyeSection ? { type: 'eye', content: '', revealContent: '', answer: 'Person Name', year: '' } : { type: 'emoji', content: 'clapperboard', answer: 'New Movie', year: '' }); this.renderSections(); },
      setFrType(si, fi, v) { const fr = GS.sections[si].frames[fi]; fr.type = v; if (v === 'dialogue') { delete fr.content; delete fr.revealContent; fr.dialogue = 'Famous dialogue here'; fr.context = 'Guess the movie'; } else { delete fr.dialogue; delete fr.context; fr.content = v === 'emoji' ? 'clapperboard' : ''; if (v === 'eye') { fr.revealContent = ''; fr.answer = fr.answer || 'Person Name'; } else { delete fr.revealContent; } } this.renderSections(); },
      setFrContent(si, fi, v) { GS.sections[si].frames[fi].content = v; this.updatePreview(); },
      setFrRevealContent(si, fi, v) { GS.sections[si].frames[fi].revealContent = v; this.updatePreview(); },
      setFrDialogue(si, fi, v) { GS.sections[si].frames[fi].dialogue = v; this.updatePreview(); },
      setFrContext(si, fi, v) { GS.sections[si].frames[fi].context = v; },
      setFrAnswer(si, fi, v) { GS.sections[si].frames[fi].answer = v; this.updatePreview(); },
      setFrYear(si, fi, v) { GS.sections[si].frames[fi].year = v; },
      delFrame(si, fi) { SoundManager.playClick(); GS.sections[si].frames.splice(fi, 1); this.renderSections(); },
      renderPlayers() {
        const avatarList = ["cat", "ghost", "dog", "circle", "sparkles", "bird", "smile", "eye", "activity", "waves", "square", "hexagon", "octagon", "music", "scissors", "sun", "meh"];
        const c = document.getElementById('playerList');
        if (!c) return;
        c.innerHTML = GS.players.map((p, i) => {
          const av = p.avatar ? `<svg class="svg-icon"><use href="#icon-${p.avatar}" /></svg>` : '<svg class="svg-icon"><use href="#icon-meh" /></svg>';
          const opts = avatarList.map(a => `<button class="av-opt" title="${a}" onclick="event.stopPropagation();AdminPanel.setAvatar(${i},'${a}')"><svg class='svg-icon'><use href='#icon-${a}' /></svg></button>`).join('');
          return `<div class="player-item">
            <div class="av-pick" onclick="AdminPanel.toggleAvPicker(${i})">${av}<div class="av-dropdown" id="avDrop${i}">${opts}</div></div>
            <input type="text" value="${p.name}" placeholder="Player Name" onchange="AdminPanel.setPlayer(${i},this.value)">
            <button onclick="AdminPanel.delPlayer(${i})">×</button>
          </div>`;
        }).join('');
      },
      toggleAvPicker(i) { SoundManager.playClick(); const d = document.getElementById('avDrop' + i); if (!d) return; document.querySelectorAll('.av-dropdown').forEach(dd => { if (dd !== d) dd.classList.remove('open'); }); d.classList.toggle('open'); },
      setAvatar(i, av) { SoundManager.playClick(); GS.players[i].avatar = av; document.querySelectorAll('.av-dropdown').forEach(d => d.classList.remove('open')); this.renderPlayers(); UI.renderLB(); },
      addPlayer() { SoundManager.playClick(); const avatarList = ['cat', 'ghost', 'dog', 'circle', 'sparkles', 'bird', 'smile', 'eye', 'activity', 'waves', 'square', 'hexagon', 'octagon', 'music', 'scissors', 'sun', 'meh']; const usedAv = GS.players.map(p => p.avatar); const freeAv = avatarList.filter(a => !usedAv.includes(a)); GS.players.push({ name: 'Player ' + (GS.players.length + 1), score: 0, avatar: freeAv[0] || avatarList[GS.players.length % avatarList.length] }); this.renderPlayers(); this.updatePreview(); UI.renderLB(); },
      setPlayer(i, v) { GS.players[i].name = v; UI.renderLB(); },
      delPlayer(i) { SoundManager.playClick(); if (GS.players.length <= 1) { alert('Need at least one player!'); return; } GS.players.splice(i, 1); this.renderPlayers(); this.updatePreview(); UI.renderLB(); }
    };

    /* ═══ CONNECTION STATUS MANAGER ═══ */
    const ConnectionStatus = {
      _status: 'disconnected',
      _lastSync: 0,

      setStatus(status) {
        this._status = status;
        const el = document.getElementById('connectionStatus');
        const txt = document.getElementById('connectionStatusText');
        if (!el || !txt) return;

        // Only show for online games
        const isOnline = GameController._onlineMode || (typeof RoomLobby !== 'undefined' && RoomLobby.channel);
        el.classList.toggle('online', isOnline);

        el.classList.remove('connected', 'syncing', 'disconnected');
        el.classList.add(status);

        switch (status) {
          case 'connected':
            txt.textContent = 'Live';
            break;
          case 'syncing':
            txt.textContent = 'Syncing...';
            break;
          case 'disconnected':
            txt.textContent = 'Offline';
            break;
        }
      },

      markSyncing() {
        this.setStatus('syncing');
        this._lastSync = Date.now();
        // Auto-reset to connected after a short delay
        setTimeout(() => {
          if (Date.now() - this._lastSync >= 300) {
            this.setStatus('connected');
          }
        }, 350);
      },

      markConnected() {
        this.setStatus('connected');
      },

      markDisconnected() {
        this.setStatus('disconnected');
      },

      hide() {
        const el = document.getElementById('connectionStatus');
        if (el) el.classList.remove('online');
      }
    };

    /* Offline-only compatibility stubs. Online rooms were removed. */
    const RoomLobby = {
      channel: null,
      roomId: null,
      roomCode: null,
      playerId: null,
      isHost: false,
      init() { this.channel = null; },
      checkUrlParams() {
        if (window.location.search.includes('room=') || window.location.search.includes('spectate=')) {
          history.replaceState(null, '', window.location.pathname + window.location.hash);
        }
      },
      showOptions() { PlayerLobby.show(); },
      createRoom() { alert('Online play has been removed. Use local offline play.'); },
      joinRoom() { alert('Online play has been removed. Use local offline play.'); },
      startOnlineGame() { MultiplayerEngine.startMatch(); },
      leaveRoom() { UI.showScreen('homeScreen'); },
      broadcast() { },
      renderLobby() { },
      updatePlayerLoadProgress() { },
      _disconnectChannel() { this.channel = null; },
      _resetRoomState() {
        this.roomId = null;
        this.roomCode = null;
        this.playerId = null;
        this.isHost = false;
      }
    };
    /* Chat was tied to online play and is disabled in offline-only mode. */
    const LobbyChat = {
      clear() { },
      send() { },
      receive() { },
      append() { }
    };
    /* Spectator mode was removed for offline-only play. */
    const Spectator = {
      active: false,
      channel: null,
      code: null,
      _isSpectator: false,
      startBroadcast() { this.active = false; },
      stopBroadcast() { this.active = false; this.channel = null; this.code = null; },
      broadcast() { },
      togglePanel() { },
      copyCode() { },
      copyLink() { },
      joinAsSpectator() { alert('Spectator mode has been removed. Use local offline play.'); }
    };
    /* Secret Admin Access (Space x 5 on Home Screen) */
    let _spacePressCount = 0;
    let _spacePressTimer = null;
    document.addEventListener('keydown', e => {
      // Leave Space to the focused control before handling the home shortcut.
      if (document.getElementById('homeScreen').classList.contains('active') &&
        !document.activeElement?.closest('button, [role="button"], a[href], input, textarea, select, [contenteditable]')) {

        if (e.code === 'Space') {
          e.preventDefault();
          _spacePressCount++;

          if (_spacePressTimer) clearTimeout(_spacePressTimer);

          const hint = document.getElementById('hSecretHint');
          if (hint) {
            if (_spacePressCount >= 2 && _spacePressCount < 5) {
              hint.textContent = `OVERRIDE: ${5 - _spacePressCount} MORE`;
              hint.classList.add('show');
            } else {
              hint.classList.remove('show');
            }
          }

          if (_spacePressCount >= 5) {
            _spacePressCount = 0;
            if (hint) hint.classList.remove('show');
            SoundManager.playClick();
            AdminPanel.open();
          } else {
            // Reset counter if too much time passes between presses
            _spacePressTimer = setTimeout(() => {
              _spacePressCount = 0;
              if (hint) hint.classList.remove('show');
            }, 600);
          }
        } else {
          // Pressing any other key resets the combo
          _spacePressCount = 0;
          const hint = document.getElementById('hSecretHint');
          if (hint) hint.classList.remove('show');
        }
      }
    });

    /* ═══ KEYBOARD SHORTCUTS ═══
       Enter  : Home→Play Game · Rules→Let's Play · Lobby→Start · Game→Super Skip
       1..8   : during scoring, award the correct answer to that player (in order) */
    document.addEventListener('keydown', e => {
      if (document.activeElement?.closest('button, a[href], input, textarea, select, [contenteditable]')) return;
      const adminOpen = document.getElementById('adminModal') && document.getElementById('adminModal').classList.contains('active');
      if (adminOpen) return;
      const on = id => { const el = document.getElementById(id); return el && el.classList.contains('active'); };

      if (e.key === 'Enter') {
        const ansOv = document.getElementById('answerOverlay');
        const isAnsVisible = ansOv && (ansOv.classList.contains('visible') || ansOv.style.display === 'flex' || window.getComputedStyle(ansOv).display !== 'none');
        if (isAnsVisible) {
          if (typeof MultiplayerEngine !== 'undefined' && MultiplayerEngine.isHost) {
            e.preventDefault();
            MultiplayerEngine.hostNextRound();
          }
          return;
        }

        if (on('homeScreen')) {
          e.preventDefault();
          MultiplayerEngine.openCreateModal();
        } else if (on('playerLobbyScreen')) {
          const btn = document.getElementById('lobbyStartBtn');
          if (btn && !btn.disabled) { e.preventDefault(); PlayerLobby.start(); }
        } else if (on('gameScreen')) {
          e.preventDefault();
          if (SM.is(GS.PHASES.SCORING_PHASE)) {
            const nonkBtn = document.getElementById('nonkBtn');
            if (nonkBtn && !nonkBtn.disabled) GameController.noOneKnows();
          } else {
            GameController.superSkipRound();
          }
        }
        return;
      }

      // number keys award points during the scoring phase
      if (on('gameScreen') && /^[1-8]$/.test(e.key) && SM.is(GS.PHASES.SCORING_PHASE)) {
        const idx = parseInt(e.key, 10) - 1;
        if (idx >= 0 && idx < GS.players.length) { e.preventDefault(); GameController.scoringClick(idx); }
      }
    });

    /* hover sounds — debounced to prevent audio spam */
    let _lastHoverTime = 0;
    document.addEventListener('mouseover', e => {
      const now = Date.now();
      if (now - _lastHoverTime < 80) return;
      const sel = 'button,.btn-primary,.btn-secondary,.btn-outline,.admin-tab,.add-frame-btn,.add-section-btn,.add-player-btn,.close-btn,.skip-btn,.spbtn,.nonk-btn,.btn-start,.back-lnk';
      if (e.target.matches(sel) || e.target.closest(sel)) { _lastHoverTime = now; SoundManager.playHover(); }
    });

    window.addEventListener('beforeunload', () => {
      MultiplayerEngine.closeTransport();

      // Clean up RoomLobby connection
      if (RoomLobby._heartbeatId) { clearInterval(RoomLobby._heartbeatId); }
      if (RoomLobby._stateSyncId) { clearInterval(RoomLobby._stateSyncId); }
      if (RoomLobby._clientRoundIntroInterval) { clearInterval(RoomLobby._clientRoundIntroInterval); }
      if (RoomLobby.channel) { try { RoomLobby.channel.unsubscribe(); } catch (e) { } }

      // Clean up Spectator connection
      if (Spectator._specHeartbeatId) { clearInterval(Spectator._specHeartbeatId); }
      if (Spectator._specViewerHeartbeat) { clearInterval(Spectator._specViewerHeartbeat); }
      if (Spectator._specRoundIntroInterval) { clearInterval(Spectator._specRoundIntroInterval); }
      if (Spectator.channel) { try { Spectator.channel.unsubscribe(); } catch (e) { } }

      // Clean up timer
      TC.clear();

      // Clean up GameController round intro
      if (GameController._roundIntroIntervalId) { clearInterval(GameController._roundIntroIntervalId); }
    });


    /* boot */
    AdminPanel.renderSections();
    AdminPanel.renderPlayers();
    UI.renderLB();
    AdminPanel.updatePreview();
    RoomLobby.init();
    SM.set(GS.PHASES.IDLE);
    GameController._checkResume();


    /* ══════════════════════════════════════════════════════════════
       AVATAR MAGNIFIER POPOVER ENGINE (3X - 4X ZERO OVERLAP)
       ══════════════════════════════════════════════════════════════ */
    const AvatarPreview = {
      elem: null,
      init() {
        if (this.elem || typeof document === 'undefined') return;
        let el = document.getElementById('avatarMagnifierPreview');
        if (!el) {
          el = document.createElement('div');
          el.id = 'avatarMagnifierPreview';
          el.className = 'nb-av-popover';
          el.innerHTML = `
            <div class="nb-popover-circle">
              <img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" id="nbPopoverImg" alt="Avatar Preview" />
            </div>
            <div class="nb-popover-name" id="nbPopoverName">Player</div>
          `;
          document.body.appendChild(el);
        }
        this.elem = el;

        document.addEventListener('mouseover', (e) => {
          const avWrap = e.target.closest('.lp-avatar-wrap, .lb-av-wrap, .jo-circle, .p-circle, .spbtn');
          if (!avWrap) return;

          const img = avWrap.querySelector('img');
          if (!img || !img.src) return;

          const playerCard = avWrap.closest('.lobby-player, .lb-item, .jo-cand, .sp-wrap, .podium-slot');
          let name = '';
          if (playerCard) {
            const nameEl = playerCard.querySelector('.lp-name, .lb-name, .jo-cname, .sp-name, .podium-name');
            if (nameEl) {
              name = nameEl.textContent.replace(/JUDGE|👑|\d+/g, '').trim();
            }
          }
          if (!name && avWrap.getAttribute('aria-label')) {
            name = avWrap.getAttribute('aria-label').replace('Award point to ', '').trim();
          }

          this.show(img.src, name, avWrap);
        });

        document.addEventListener('mouseout', (e) => {
          const avWrap = e.target.closest('.lp-avatar-wrap, .lb-av-wrap, .jo-circle, .p-circle, .spbtn');
          if (avWrap) this.hide();
        });
      },
      show(src, name, targetEl) {
        if (!this.elem) this.init();
        const pImg = document.getElementById('nbPopoverImg');
        const pName = document.getElementById('nbPopoverName');
        if (pImg) pImg.src = src;
        if (pName) {
          pName.textContent = name || 'PLAYER';
          pName.style.display = name ? 'block' : 'none';
        }

        const rect = targetEl.getBoundingClientRect();
        const circleSize = 140;
        const popWidth = 140;

        // Position circle concentric with target avatar center
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;

        let left = cx - popWidth / 2;
        let top = cy - circleSize / 2;

        // Keep inside screen boundaries if near viewport edge
        if (top < 10) top = 10;
        if (left < 10) left = 10;
        if (left + popWidth > window.innerWidth - 10) left = window.innerWidth - popWidth - 10;

        this.elem.style.left = `${left}px`;
        this.elem.style.top = `${top}px`;
        this.elem.style.transformOrigin = `center ${circleSize / 2}px`;
        this.elem.classList.add('visible');
      },
      hide() {
        if (this.elem) this.elem.classList.remove('visible');
      }
    };

    AvatarPreview.init();


    // Initialize Multiplayer Engine reliably on load
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => MultiplayerEngine.init());
    } else {
      MultiplayerEngine.init();
    }


Object.assign(window, { goHome, renderAvatar, playerKey, SecurityUtil, AVATAR_MAP, HowToAnswerGuide, PlayerLobby, SoundManager, GS, sectionIcons, taglines, PaletteManager, SM, TC, Scores, Judges, FuzzyMatcher, ChatEngine, MultiplayerEngine, WinnerScreen, UI, FrameDisplay, GameController, AdminPanel, ConnectionStatus, RoomLobby, LobbyChat, Spectator, _spacePressCount, _spacePressTimer, _lastHoverTime, AvatarPreview })
}
