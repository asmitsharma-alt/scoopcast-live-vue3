export function createJudges(services) {
  return {
      calcTotal() { return services.GS.sections.reduce((s, sec) => s + sec.frames.filter(f => (f.content && f.answer) || ((f.type === 'dialogue' || f.type === 'plot') && (f.dialogue || f.plot) && f.answer)).length, 0); },
      init() {
        const j = services.GS.judge;
        j.totalRounds = this.calcTotal(); j.totalPlayers = services.GS.players.length;
        j.roundsPerJudge = j.totalPlayers > 0 ? Math.max(1, Math.floor(j.totalRounds / j.totalPlayers)) : 1;
        j.globalRoundIndex = 0; j.currentJudge = null; j.currentJudgeIndex = -1;
        j.currentJudgeRoundsServed = 0; j.usedJudges = []; j.cycleCount = 0;
        this.clearFlags();
      },
      clearFlags() { services.GS.judge.judgeAnswered = false; services.GS.judge.judgeRewardGiven = false; },
      needNew() { const j = services.GS.judge; if (j.currentJudge === null) return true; if (j.totalPlayers <= 1) return false; return j.currentJudgeRoundsServed >= j.roundsPerJudge; },
      eligible() { const j = services.GS.judge; let e = services.GS.players.filter(p => !j.usedJudges.includes(p.name)); if (!e.length) { j.usedJudges = []; j.cycleCount++; e = [...services.GS.players]; } return e; },
      selectNew() {
        const j = services.GS.judge;
        if (j.totalPlayers <= 1) { const p = services.GS.players[0]; j.currentJudge = p ? p.name : null; j.currentJudgeIndex = 0; j.currentJudgeRoundsServed = 0; return p; }
        const e = this.eligible(); const s = e[Math.floor(Math.random() * e.length)];
        j.currentJudge = s.name; j.currentJudgeIndex = services.GS.players.findIndex(p => p.name === s.name); j.usedJudges.push(s.name); j.currentJudgeRoundsServed = 0; return s;
      },
      incRound() { services.GS.judge.globalRoundIndex++; services.GS.judge.currentJudgeRoundsServed++; },
      remaining() { const j = services.GS.judge; return Math.max(0, j.roundsPerJudge - j.currentJudgeRoundsServed); },
      updateDisplay() {
        const j = services.GS.judge;
        const n = document.getElementById('curJudge'), r = document.getElementById('judgeRoundsLeft');
        if (n) n.textContent = j.currentJudge || '-';
        if (r) { const rem = this.remaining(); r.textContent = rem === 1 ? '1 left' : `${rem} left`; }
      },
      showAnim(cb) {
        const j = services.GS.judge, ov = document.getElementById('judgeOv'), cont = document.getElementById('joCandidates'), sel = document.getElementById('joSelMsg');
        if (!ov || !cont || !sel) { if (cb) cb(); return; }
        sel.classList.remove('on');
        const sr = document.getElementById('joServeRounds'); if (sr) sr.textContent = j.roundsPerJudge;
        const eligibleList = this.eligible();
        const eligibleNames = new Set(eligibleList.map(p => p.name));
        const colors = ['var(--nb-pink, #FF6B9D)', 'var(--nb-blue, #3B82F6)', 'var(--nb-yellow, #FACC15)', 'var(--nb-green, #84CC16)', 'var(--nb-orange, #FB923C)'];
        
        cont.innerHTML = services.GS.players.map((p, i) => {
          const was = !eligibleNames.has(p.name);
          const av = services.renderAvatar(p, 'c');
          const color = colors[i % colors.length];
          const safeName = services.SecurityUtil.escapeHtml(p.name);
          return `<div class="jo-cand ${was ? 'was eliminated' : ''}" data-name="${safeName}" style="background: ${color};">
            <div class="jo-circle">${av}</div>
            <span class="jo-cname">${safeName}</span>
          </div>`;
        }).join('');
        
        ov.classList.add('on');
        services.SoundManager.playClick();
        const chosen = this.selectNew();
        if (!chosen) { ov.classList.remove('on'); if (cb) cb(); return; }

        const allCands = Array.from(cont.querySelectorAll('.jo-cand'));
        const eligibleCands = allCands.filter(c => eligibleNames.has(c.dataset.name));
        const joSelName = document.getElementById('joSelName');

        // Solo game or single eligible candidate: reveal immediately
        if (eligibleCands.length <= 1) {
          const chosenEl = allCands.find(c => c.dataset.name === chosen.name);
          if (chosenEl) chosenEl.classList.add('sel');
          if (joSelName) joSelName.textContent = chosen.name;
          sel.classList.add('on');
          services.SoundManager.playSelPlayer();
          this.updateDisplay();
          services.UI.renderLB();
          setTimeout(() => { ov.classList.remove('on'); if (cb) cb(); }, 1400);
          return;
        }

        // ══ Step-by-Step One-by-One Elimination Animation ══
        const losers = eligibleCands.filter(c => c.dataset.name !== chosen.name);
        // Randomise elimination order
        for (let i = losers.length - 1; i > 0; i--) {
          const r = Math.floor(Math.random() * (i + 1));
          [losers[i], losers[r]] = [losers[r], losers[i]];
        }

        const chosenEl = allCands.find(c => c.dataset.name === chosen.name);
        let elimIndex = 0;

        const elimStep = () => {
          if (elimIndex < losers.length) {
            const victim = losers[elimIndex];
            victim.classList.add('eliminated');
            
            // Add red X stamp
            const stamp = document.createElement('div');
            stamp.className = 'jo-elim-stamp';
            stamp.textContent = '✖';
            victim.appendChild(stamp);

            services.SoundManager.playSkip();
            elimIndex++;
            setTimeout(elimStep, 520);
          } else {
            // Only the Chosen Judge remains standing!
            if (chosenEl) {
              chosenEl.classList.add('sel');
              chosenEl.style.transform = 'scale(1.22) translateY(-6px)';
              chosenEl.style.boxShadow = '0 0 0 5px var(--nb-green, #84CC16), 8px 8px 0 var(--nb-ink, #1a1a1a)';
              chosenEl.style.zIndex = '10';
            }
            if (joSelName) joSelName.textContent = chosen.name;
            sel.classList.add('on');
            services.SoundManager.playSelPlayer();
            this.updateDisplay();
            services.UI.renderLB();

            // Finish and proceed to round
            setTimeout(() => {
              ov.classList.remove('on');
              if (cb) cb();
            }, 1900);
          }
        };

        // Initial suspense pause before elimination starts
        setTimeout(elimStep, 500);
      },
      process(cb) { if (this.needNew()) this.showAnim(cb); else { this.updateDisplay(); services.UI.renderLB(); if (cb) cb(); } }
    }
}
