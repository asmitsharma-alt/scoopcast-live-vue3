export function createGameController(services) {
  return {
  modScore(nameOrIdx, delta) {
    const idx = typeof nameOrIdx === 'number' ? nameOrIdx : services.GS.players.findIndex(p => p.name === nameOrIdx);
    if (idx >= 0) services.Scores.adjust(idx, delta);
  },
  _onlineMode: true,
  _isRemoteSession: false, // true for non-host clients
  _buildPayload(event, payload = {}) {
    return {
      event,
      ...payload,
      players: services.GS.players.map(p => ({ name: p.name, score: p.score, avatar: p.avatar, id: p.id, isHost: p.isHost, loaded: p.loaded })),
      currentSection: services.GS.currentSection,
      currentSectionRound: services.GS.currentSectionRound,
      currentPhase: services.GS.currentPhase,
      timeRemaining: services.GS.timeRemaining,
      judgeState: {
        currentJudge: services.GS.judge.currentJudge,
        currentJudgeIndex: services.GS.judge.currentJudgeIndex,
        currentJudgeRoundsServed: services.GS.judge.currentJudgeRoundsServed,
        globalRoundIndex: services.GS.judge.globalRoundIndex,
        usedJudges: services.GS.judge.usedJudges,
        cycleCount: services.GS.judge.cycleCount,
        judgeAnswered: services.GS.judge.judgeAnswered,
        judgeRewardGiven: services.GS.judge.judgeRewardGiven
      },
      scoringState: {
        locked: services.GS.scoring.locked,
        completed: services.GS.scoring.completed
      },
      roundSkipped: services.GS.roundSkipped
    };
  },
  _broadcast(event, payload = {}) {
    return;
  },
  // Called on non-host clients to sync state from host broadcast data
  _syncFromHost(data) {
    services.ConnectionStatus.markSyncing();
    if (data.players) {
      services.GS.players = data.players.map(rp => ({
        ...rp,
        score: Number.isFinite(rp.score) ? rp.score : 0
      }));
    }
    if (data.currentSection !== undefined) services.GS.currentSection = data.currentSection;
    if (data.currentSectionRound !== undefined) services.GS.currentSectionRound = data.currentSectionRound;
    if (data.currentPhase !== undefined) services.GS.currentPhase = data.currentPhase;
    if (data.timeRemaining !== undefined) services.GS.timeRemaining = data.timeRemaining;
    if (data.judgeState) {
      const j = services.GS.judge;
      j.currentJudge = data.judgeState.currentJudge;
      j.currentJudgeIndex = data.judgeState.currentJudgeIndex;
      j.currentJudgeRoundsServed = data.judgeState.currentJudgeRoundsServed;
      j.globalRoundIndex = data.judgeState.globalRoundIndex;
      j.usedJudges = data.judgeState.usedJudges || [];
      j.cycleCount = data.judgeState.cycleCount || 0;
      j.judgeAnswered = data.judgeState.judgeAnswered || false;
      j.judgeRewardGiven = data.judgeState.judgeRewardGiven || false;
      services.Judges.updateDisplay();
    }
    if (data.scoringState) {
      services.GS.scoring.locked = data.scoringState.locked || false;
      services.GS.scoring.completed = data.scoringState.completed || false;
    }
    if (data.roundSkipped !== undefined) services.GS.roundSkipped = data.roundSkipped;
    services.UI.renderLB();
  },
  
  _validFramesForSection(sec) {
    return sec ? sec.frames.filter(f => (f.content && f.answer) || ((f.type === 'dialogue' || f.type === 'plot') && (f.dialogue || f.plot) && f.answer)) : [];
  },
  _currentValidFrames() {
    return this._validFramesForSection(services.GS.sections[services.GS.currentSection]);
  },
  _currentFrame() {
    const valid = this._currentValidFrames();
    return valid[services.GS.currentSectionRound];
  },
  
  
  
  
  
  
  
  
  
  
  
  startGame(isOnline = false) {
    services.SoundManager.playClick();
    if (!isOnline && services.Judges.calcTotal() === 0) { alert('Add at least one section with valid rounds!'); return; }
    if (!isOnline && !services.GS.players.length) { alert('Add at least one player!'); return; }
    this._onlineMode = isOnline || false;
    this._isRemoteSession = false;
    services.SoundManager.playGameStart();
    services.GS.players.forEach(p => p.score = 0);
    services.GS.currentSection = 0; services.GS.currentSectionRound = 0;
    services.GS.scoring.locked = false; services.GS.scoring.completed = false; services.GS.roundSkipped = false;
    services.Judges.init(); services.TC.clear(); services.SM.set(services.GS.PHASES.IDLE);
    this._broadcast('start-game');
    services.UI.renderLB(); services.FrameDisplay.reset(); services.UI.showScreen('gameScreen'); this.showSectionIntro();
  },
  // Remote start for non-host clients
  _remoteStartGame(data) {
    this._onlineMode = true;
    this._isRemoteSession = true;
    this._syncFromHost(data);
    services.SoundManager.playGameStart();
    services.GS.players.forEach(p => p.score = 0);
    services.GS.scoring.locked = false; services.GS.scoring.completed = false; services.GS.roundSkipped = false;
    services.TC.clear(); services.SM.set(services.GS.PHASES.IDLE);
    services.UI.renderLB(); services.FrameDisplay.reset(); services.UI.showScreen('gameScreen');
    // Client waits for host to send section-intro, does NOT drive its own chain
  },
  // True while the game screen is showing — used to stop un-cancellable
  // driver timeouts from advancing the game after the user has left it.
  _gameActive() { return services.activeScreen.value === 'gameScreen'; },
  showSectionIntro() {
    while (services.GS.currentSection < services.GS.sections.length) { const s = services.GS.sections[services.GS.currentSection]; if (this._validFramesForSection(s).length > 0) break; services.GS.currentSection++; }
    if (services.GS.currentSection >= services.GS.sections.length) { this.endGame(); return; }
    this._broadcast('section-intro');
    this._showSectionIntroUI();
    // Host drives the timer to move to prepareRound
    setTimeout(() => { const ov = document.getElementById('secIntroOv'); if (ov) ov.classList.remove('on'); if (!this._gameActive()) return; services.GS.currentSectionRound = 0; this.prepareRound(); }, 1200);
  },
  _showSectionIntroUI() {
    const sec = services.GS.sections[services.GS.currentSection];
    if (!sec) return;
    const sioIcon = document.getElementById('sioIcon');
    const sioName = document.getElementById('sioName');
    const sioRounds = document.getElementById('sioRounds');
    const curSecIcon = document.getElementById('curSecIcon');
    const curSecName = document.getElementById('curSecName');
    const sioDots = document.getElementById('sioDots');
    const secIntroOv = document.getElementById('secIntroOv');
    if (sioIcon) sioIcon.innerHTML = sec.icon;
    if (sioName) sioName.textContent = sec.name;
    if (sioRounds) sioRounds.textContent = this._validFramesForSection(sec).length;
    if (curSecIcon) curSecIcon.innerHTML = sec.icon;
    if (curSecName) curSecName.textContent = sec.name;
    if (sioDots) sioDots.innerHTML = services.GS.sections.map((_, i) => `<div class="sio-dot ${i < services.GS.currentSection ? 'c' : ''} ${i === services.GS.currentSection ? 'a' : ''}"></div>`).join('');
    services.SoundManager.playSectionIntro();
    if (secIntroOv) {
      secIntroOv.classList.add('on');
      // Respawn particles each time
      const pBox = document.getElementById('sioParticles');
      if (pBox) {
        pBox.innerHTML = '';
        for (let i = 0; i < 22; i++) {
          const p = document.createElement('span');
          p.className = 'sio-particle';
          const sz = Math.random() * 4 + 2;
          p.style.cssText = `
            width:${sz}px; height:${sz}px;
            left:${Math.random() * 100}%;
            animation-duration:${Math.random() * 6 + 5}s;
            animation-delay:${Math.random() * 4}s;
            opacity:0;
          `;
          pBox.appendChild(p);
        }
      }
      // Re-trigger entrance animation on content
      const sc = secIntroOv.querySelector('.sio-content');
      if (sc) { sc.style.animation = 'none'; sc.offsetWidth; sc.style.animation = ''; }
    }
  },
  prepareRound() {
    if (!this._gameActive()) return;
    const sec = services.GS.sections[services.GS.currentSection];
    const valid = this._validFramesForSection(sec);
    if (services.GS.currentSectionRound >= valid.length) { services.GS.currentSection++; this.showSectionIntro(); return; }
    services.Judges.clearFlags();
    services.GS.scoring.locked = false; services.GS.scoring.completed = false; services.GS.roundSkipped = false;
    services.UI.showScoringOv(false); services.UI.showNonk(false);
    services.UI.setSkipControlsDisabled(false);
    this._broadcast('prepare-round');
    // Host runs judge selection; after selection, host broadcasts round-intro
    services.Judges.process(() => this.showRoundIntro());
  },
  _roundIntroIntervalId: null,
  showRoundIntro() {
    if (!this._gameActive()) return;
    this._broadcast('round-intro');
    this._showRoundIntroUI();
    // Host drives timer: after countdown dots, move to startRound
    // Clear any previous interval to prevent leaks
    if (this._roundIntroIntervalId) { clearInterval(this._roundIntroIntervalId); this._roundIntroIntervalId = null; }
    const dots = ['rd1', 'rd2', 'rd3'].map(id => document.getElementById(id));
    let i = 0;
    this._roundIntroIntervalId = setInterval(() => {
      if (i < 3) {
        if (dots[i]) dots[i].classList.add('a');
        services.SoundManager.playClick();
        i++;
      } else {
        clearInterval(this._roundIntroIntervalId);
        this._roundIntroIntervalId = null;
        setTimeout(() => {
          const ov = document.getElementById('roundIntroOv');
          if (ov) ov.classList.remove('on');
          this.startRound();
        }, 250);
      }
    }, 300);
  },
  _showRoundIntroUI() {
    const ov = document.getElementById('roundIntroOv');
    const rioNum = document.getElementById('rioNum');
    const rioTag = document.getElementById('rioTag');
    const rioBadge = ov ? ov.querySelector('.rio-badge') : null;
    if (rioBadge) rioBadge.textContent = 'ROUND';
    if (rioNum) rioNum.textContent = services.GS.currentSectionRound + 1;
    if (rioTag) rioTag.textContent = services.taglines[Math.floor(Math.random() * services.taglines.length)];
    ['rd1', 'rd2', 'rd3'].forEach(id => { const el = document.getElementById(id); if (el) el.classList.remove('a'); });
    services.SoundManager.playRoundStart();
    if (ov) ov.classList.add('on');
  },
  async startRound() {
    this._broadcast('start-round');
    await this._showRoundUI();
    if (!this._gameActive() || !services.SM.is(services.GS.PHASES.ROUND_ACTIVE)) return;
    // Only host runs the main timer
    services.TC.startMain(() => this.onMainDone());
  },
  async _showRoundUI() {
    const valid = this._currentValidFrames();
    const frame = this._currentFrame();
    if (!frame) return;
    const roundInfo = document.getElementById('roundInfo');
    if (roundInfo) roundInfo.textContent = `Round ${services.GS.currentSectionRound + 1} / ${valid.length}`;
    services.UI.renderLB(); services.UI.showNonk(false);

    // Only host can skip
    services.UI.setSkipControlsDisabled(this._onlineMode && typeof services.RoomLobby !== 'undefined' && !services.RoomLobby.isHost);

    services.FrameDisplay.reset();
    await services.FrameDisplay.showFrame(frame);
    if (!this._gameActive() || this._currentFrame() !== frame) return;
    services.ChatEngine.renderRoundSeparator(services.GS.currentSectionRound || 0);
    services.SM.set(services.GS.PHASES.ROUND_ACTIVE);
    this._persist();
  },
  onMainDone() {
    if (!services.SM.is(services.GS.PHASES.ROUND_ACTIVE)) return;
    services.TC.clear(); // ensure main timer is stopped
    this._broadcast('main-done');
    services.UI.setSkipControlsDisabled(true);
    this.startJudgePhase();
  },
  startJudgePhase() {
    this._broadcast('judge-phase');
    services.SM.set(services.GS.PHASES.JUDGE_PHASE); services.UI.renderLB();
    // Only host runs judge timer
    services.TC.startJudge(() => this.onJudgeDone());
  },
  onJudgeDone() {
    this._broadcast('judge-done');
    this.startReveal();
  },
  async startReveal() {
    this._broadcast('reveal-answer');
    await this._showRevealUI();
    // Host drives the reveal-to-scoring transition
    setTimeout(() => this.startScoring(), services.GS.settings.answerRevealDuration * 1000);
  },
  async _showRevealUI() {
    services.SM.set(services.GS.PHASES.ANSWER_REVEAL);
    services.UI.renderLB();
    const frame = this._currentFrame();
    if (!frame) return;
    await services.FrameDisplay.revealAnswer(frame);
  },
  startScoring() {
    // Guard: the reveal→scoring timeout isn't cancellable — if the game was
    // exited/reset during the reveal, don't ghost-start a scoring phase.
    if (!services.SM.is(services.GS.PHASES.ANSWER_REVEAL)) return;
    this._broadcast('scoring-start');
    this._showScoringUI();
  },
  _showScoringUI() {
    services.SM.set(services.GS.PHASES.SCORING_PHASE); services.GS.scoring.locked = false; services.GS.scoring.completed = false; services.GS.roundSkipped = false;
    // Populate answer into scoring overlay
    {
      const frame = this._currentFrame();
      const sabTitle = document.getElementById('scoringAnswerTitle');
      const sabYear = document.getElementById('scoringAnswerYear');
      if (frame && sabTitle) sabTitle.textContent = frame.answer || '—';
      if (frame && sabYear) sabYear.textContent = frame.year ? `(${frame.year})` : '';
    }
    services.SoundManager.playScoring(); services.UI.showScoringOv(true); services.UI.showNonk(true); services.UI.renderLB();
  },
  scoringClick(idx) {
    if (this._onlineMode && !services.RoomLobby.isHost) return;
    services.SoundManager.playClick();
    if (!services.SM.is(services.GS.PHASES.SCORING_PHASE) || services.GS.scoring.locked) return;
    this._broadcast('scoring-click', { index: idx });
    this._applyScoringClick(idx);
  },
  _applyScoringClick(idx) {
    if (services.GS.scoring.locked) return;
    services.GS.scoring.locked = true; services.UI.showNonk(false); services.UI.disableScoring(); services.UI.markSelected(idx); services.UI.showLocked();
    const isJ = idx === services.GS.judge.currentJudgeIndex; const pts = isJ ? services.GS.settings.judgePoints : services.GS.settings.pointsPerAnswer;
    services.Scores.add(idx, pts); services.Scores.popup(idx, pts); services.SoundManager.playSelPlayer(); services.GS.scoring.completed = true;
    setTimeout(() => this.endScoring(), 1200);
  },
  noOneKnows() {
    if (this._onlineMode && !services.RoomLobby.isHost) return;
    services.SoundManager.playClick();
    if (!services.SM.is(services.GS.PHASES.SCORING_PHASE) || services.GS.scoring.locked) return;
    this._broadcast('no-one-knows');
    this._applyNoOneKnows();
  },
  _applyNoOneKnows() {
    if (services.GS.scoring.locked) return;
    services.GS.scoring.locked = true; services.GS.roundSkipped = true; services.SoundManager.playSkip();
    const btn = document.getElementById('nonkBtn'), msg = document.getElementById('skipMsgEl');
    if (btn) btn.disabled = true; if (msg) msg.classList.add('on');
    services.UI.disableScoring(); services.UI.showSkipped();
    setTimeout(() => services.UI.showNonk(false), 800);
    setTimeout(() => this.endScoring(), 1500);
  },
  endScoring() {
    // Guard: fired from a 1.2–1.5s timeout — bail if the game was exited meanwhile.
    if (!services.SM.is(services.GS.PHASES.SCORING_PHASE)) return;
    this._broadcast('end-scoring');
    services.UI.showScoringOv(false); services.UI.showNonk(false); this.roundTransition();
  },
  roundTransition() {
    services.SM.set(services.GS.PHASES.ROUND_TRANSITION); services.SoundManager.playTransition(); services.TC.clear();
    services.Judges.incRound(); services.GS.currentSectionRound++;
    services.FrameDisplay.reset();
    const sec = services.GS.sections[services.GS.currentSection];
    const valid = this._validFramesForSection(sec);
    if (services.GS.currentSectionRound >= valid.length) { services.GS.currentSection++; if (services.GS.currentSection >= services.GS.sections.length) { this.endGame(); return; } this.showSectionIntro(); }
    else this.prepareRound();
  },
  _showCurrentDialogueText() {
    const frame = this._currentFrame();
    if (frame && frame.type === 'dialogue') {
      const dq = document.getElementById('dialogueQuote');
      if (dq) dq.textContent = frame.dialogue;
    }
  },
  skipRound() {
    const isHost = (typeof services.MultiplayerEngine !== 'undefined' && services.MultiplayerEngine.isHost) ||
                   (typeof services.RoomLobby !== 'undefined' && services.RoomLobby.isHost);
    if (this._onlineMode && !isHost) return;
    services.SoundManager.playClick();
    if (!services.SM.is(services.GS.PHASES.ROUND_ACTIVE)) return;
    this._broadcast('skip-round');
    // Show full dialogue text before leaving round (in case typewriter was mid-word)
    this._showCurrentDialogueText();
    services.SoundManager.playSkip(); services.TC.clear(); this.onMainDone();
  },
  superSkipRound() {
    if (this._onlineMode && typeof services.RoomLobby !== 'undefined' && !services.RoomLobby.isHost) return;
    if (!services.SM.is(services.GS.PHASES.ROUND_ACTIVE) && !services.SM.is(services.GS.PHASES.JUDGE_PHASE)) return;
    if (this._skipping) return; // re-entrancy guard: block same-tick double-click before disabled attr takes effect
    this._skipping = true;
    services.SoundManager.playClick();
    services.UI.setSkipControlsDisabled(true);
    this._showCurrentDialogueText();
    services.TC.clear();
    this.startReveal();
    this._skipping = false;
  },
  endGame() {
    this._broadcast('end-game');
    this._showEndGameUI();
  },
  _playChampionFrames(playerFolder, fallbackHtml) {
    // Cancel any previous animation loop.
    if (this._champFrameTimer) { cancelAnimationFrame(this._champFrameTimer); this._champFrameTimer = null; }
    const canvas = document.getElementById('championFrames');
    if (!canvas || canvas.tagName !== 'CANVAS') return;
    const ctx = canvas.getContext('2d');
    const folder = playerFolder || 'avvtar/aman';
    const pad = n => String(n).padStart(4, '0');
    const MAX_FRAMES = 96;
    const FPS = 30;
    const frameDuration = 1000 / FPS;
    // Normalised canvas size — all characters render to the same box.
    const CW = 620, CH = 780;
    canvas.width = CW;
    canvas.height = CH;

    // Preload every frame into Image objects.
    const frames = [];
    let loaded = 0;

    const beginPlayback = () => {
      const valid = frames.filter(f => f.complete && f.naturalWidth > 0);
      if (!valid.length) {
        // Animation frames unavailable → show the static trophy image instead of a blank box.
        if (fallbackHtml && canvas.parentElement) canvas.parentElement.innerHTML = fallbackHtml;
        return;
      }
      let idx = 0;
      let lastTime = performance.now();

      const tick = (now) => {
        // Stop when the canvas was replaced OR the winner screen is no longer
        // showing — otherwise this 30fps loop would keep drawing forever
        // after Play Again / Home (winnerScreen is hidden, not removed).
        const el = document.getElementById('championFrames');
        const ws = document.getElementById('winnerScreen');
        if (el !== canvas || !ws || !ws.classList.contains('active')) { this._champFrameTimer = null; return; }
        const elapsed = now - lastTime;
        if (elapsed >= frameDuration) {
          lastTime = now - (elapsed % frameDuration);
          const f = valid[idx];
          // Fit frame into canvas preserving aspect ratio, anchored bottom-center.
          const srcW = f.naturalWidth, srcH = f.naturalHeight;
          const scale = Math.min(CW / srcW, CH / srcH);
          const dw = srcW * scale, dh = srcH * scale;
          const dx = (CW - dw) / 2;   // center horizontally
          const dy = CH - dh;           // anchor to bottom
          ctx.clearRect(0, 0, CW, CH);
          ctx.drawImage(f, dx, dy, dw, dh);
          idx = (idx + 1) % valid.length;
        }
        this._champFrameTimer = requestAnimationFrame(tick);
      };
      this._champFrameTimer = requestAnimationFrame(tick);
    };

    // Use frames already preloaded on the lobby loading screen (GS.imageCache);
    // only fall back to a network load for anything not cached yet.
    for (let i = 1; i <= MAX_FRAMES; i++) {
      const src = `${folder}/frame_${pad(i)}.png`;
      const cached = services.GS.imageCache.get(src);
      if (cached) {
        loaded++;
        frames.push(cached);
        continue;
      }
      const pre = new Image();
      pre.onload = pre.onerror = () => { loaded++; if (loaded >= MAX_FRAMES) beginPlayback(); };
      pre.src = src;
      frames.push(pre);
    }
    if (loaded >= MAX_FRAMES) beginPlayback();
  },
  _showEndGameUI(clearSave = true) {
    services.TC.clear(); services.SM.set(services.GS.PHASES.WINNER_SCREEN); services.SoundManager.playWinner();
    if (clearSave) this._clearPersist();
    services.WinnerScreen.show(services.GS.players);

    const creatorMsgEl = document.getElementById('creatorMsg');
    if (creatorMsgEl) creatorMsgEl.textContent = services.GS.settings.creatorMessage;
    services.UI.renderFinalLB();
  },
  playAgain() {
    services.SoundManager.playClick();
    this._broadcast('play-again');
    services.FrameDisplay.reset();
    services.GS.players.forEach(p => p.score = 0);
    services.GS.currentSection = 0; services.GS.currentSectionRound = 0;
    services.GS.scoring.locked = false; services.GS.scoring.completed = false; services.GS.roundSkipped = false;
    services.Judges.init(); services.TC.clear(); services.SM.set(services.GS.PHASES.IDLE);
    services.UI.renderLB(); services.UI.showScreen('gameScreen'); this.showSectionIntro();
  },
  goHome() {
    services.SoundManager.playClick();
    this._broadcast('go-home');
    // Clear any lingering round intro intervals
    if (this._roundIntroIntervalId) { clearInterval(this._roundIntroIntervalId); this._roundIntroIntervalId = null; }
    // Stop the champion trophy animation loop
    if (this._champFrameTimer) { cancelAnimationFrame(this._champFrameTimer); this._champFrameTimer = null; }
    // Hide fixed overlays that live outside the screen containers
    ['secIntroOv', 'roundIntroOv', 'judgeOv'].forEach(id => { const el = document.getElementById(id); if (el) el.classList.remove('on'); });
    services.Spectator.stopBroadcast();
    this._clearPersist();
    services.TC.clear(); services.SM.set(services.GS.PHASES.IDLE); services.FrameDisplay.reset(); services.PaletteManager.reset(); services.UI.showScreen('homeScreen');
  },

  /* ═══ AUTO-RESUME — snapshot an in-progress game to localStorage ═══ */
  _RESUME_KEY: 'gtf_resume_v1',
  _persist() { },
  _clearPersist() { try { localStorage.removeItem(this._RESUME_KEY); } catch (e) { } },
  _readSnap() { return null; },
  _checkResume() {
    try { localStorage.removeItem(this._RESUME_KEY); } catch (e) { }
    const btn = document.getElementById('homeResumeBtn');
    if (btn) btn.remove();
  },
  resumeGame() { }
}
}
