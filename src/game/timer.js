export function createTC(services) {
  return {
      /* Aliases and helper methods */
      stop() { this.clear(); },
      reset() { this.clear(); },
      pause() {
        if (services.GS.activeTimerId !== null) {
          clearInterval(services.GS.activeTimerId);
          services.GS.activeTimerId = null;
        }
      },
      resume(cb) {
        if (services.GS.timeRemaining > 0) {
          this.startWithDuration(services.GS.timeRemaining, cb);
        }
      },
      startWithDuration(duration, cb) {
        this.startUntil(Date.now() + duration * 1000, Date.now, duration, cb);
      },
      startUntil(endTime, now, duration, cb, playInitialWarning = false) {
        this.clear();
        const remaining = () => Math.min(duration, Math.max(0, (endTime - now()) / 1000));
        const initial = remaining();
        services.GS.timeRemaining = Math.ceil(initial);
        const C = 2 * Math.PI * 42;
        const tp = document.getElementById('timerProg'), tc = document.getElementById('timerCircle'), tl = document.getElementById('timerLbl');
        if (!tp || !tc) return;
        tp.style.strokeDasharray = C; tp.style.strokeDashoffset = C * (1 - initial / duration); tp.style.stroke = '#4ade80';
        services.timerSeconds.value = services.GS.timeRemaining;
        if (tl) tl.textContent = 'Time Remaining';
        tc.classList.remove('t-pulse');
        let last = services.GS.timeRemaining;
        if (playInitialWarning && last > 0 && last <= 5) services.SoundManager.playTickWarn(last);
        const timerId = setInterval(() => {
          if (services.GS.activeTimerId !== timerId) { clearInterval(timerId); return; }
          const seconds = remaining();
          services.GS.timeRemaining = Math.ceil(seconds);
          if (services.GS.timeRemaining !== last) {
            if (services.GS.timeRemaining > 0) {
              services.GS.timeRemaining <= 5 ? services.SoundManager.playTickWarn(services.GS.timeRemaining) : services.SoundManager.playTick();
            }
            last = services.GS.timeRemaining;
            services.timerSeconds.value = last;
          }
          tp.style.strokeDashoffset = C * (1 - seconds / duration);
          let color = '#4ade80', pulse = false;
          if (services.GS.timeRemaining > duration * .5) color = '#4ade80';
          else if (services.GS.timeRemaining > duration * .2) color = '#fbbf24';
          else { color = '#ef4444'; pulse = true; }
          if (tp.style.stroke !== color) tp.style.stroke = color;
          tc.classList.toggle('t-pulse', pulse);
          this._broadcastTick('main', services.GS.timeRemaining, duration, color, pulse);
          if (services.GS.timeRemaining <= 0) {
            this.clear();
            tc.classList.remove('t-pulse');
            tp.style.strokeDashoffset = C;
            this._broadcastTick('main', 0, duration, '#ef4444', false);
            if (cb) cb();
          }
        }, 100);
        services.GS.activeTimerId = timerId;
      },
      start(duration, cb) {
        this.startWithDuration(duration || services.GS.settings.timerDuration || 15, cb);
      },

      clear() {
        if (services.GS.activeTimerId !== null) { clearInterval(services.GS.activeTimerId); services.GS.activeTimerId = null; }
        // Also clear any stale timer IDs that leaked
        const tc = document.getElementById('timerCircle');
        if (tc) tc.classList.remove('t-pulse');
      },
      _broadcastTick(type, val, max, color, pulse) {
        return;
      },
      // Render a tick received from host on client side
      renderTick(data) {
        const C = 2 * Math.PI * 42;
        const tp = document.getElementById('timerProg'), tc = document.getElementById('timerCircle'), tl = document.getElementById('timerLbl');
        if (!tp || !tc) return;
        services.timerSeconds.value = Math.max(0, data.val);
        const maxVal = data.max > 0 ? data.max : 1; // Prevent division by zero
        tp.style.strokeDashoffset = C * (1 - data.val / maxVal);
        tp.style.stroke = data.color || '#4ade80';
        if (data.pulse) tc.classList.add('t-pulse'); else tc.classList.remove('t-pulse');
        if (data.timerType === 'main' && tl) tl.textContent = 'Time Remaining';
        if (data.timerType === 'judge' && tl) tl.textContent = 'Judge Time';
        if (data.val <= 0) { tp.style.strokeDashoffset = C; tc.classList.remove('t-pulse'); }
      },
      startMain(cb) {
        this.clear();
        const duration = services.GS.settings.timerDuration;
        services.GS.timeRemaining = duration;
        const endTime = Date.now() + duration * 1000;
        const C = 2 * Math.PI * 42;
        const tp = document.getElementById('timerProg'), tc = document.getElementById('timerCircle'), tl = document.getElementById('timerLbl');
        if (!tp || !tc || !tl) return;
        tp.style.strokeDasharray = C; tp.style.strokeDashoffset = 0; tp.style.stroke = '#4ade80';
        services.timerSeconds.value = duration; tl.textContent = 'Time Remaining'; tc.classList.remove('t-pulse');
        let last = duration;
        if (last > 0 && last <= 5) services.SoundManager.playTickWarn(last);
        const timerId = setInterval(() => {
          if (services.GS.activeTimerId !== timerId) { clearInterval(timerId); return; }
          services.GS.timeRemaining = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));
          if (services.GS.timeRemaining !== last) { if (services.GS.timeRemaining > 0) { services.GS.timeRemaining <= 5 ? services.SoundManager.playTickWarn(services.GS.timeRemaining) : services.SoundManager.playTick(); } last = services.GS.timeRemaining; }
          services.timerSeconds.value = services.GS.timeRemaining;
          tp.style.strokeDashoffset = C * (1 - Math.max(0, endTime - Date.now()) / 1000 / duration);
          let color = '#4ade80', pulse = false;
          if (services.GS.timeRemaining > duration * .5) color = '#4ade80';
          else if (services.GS.timeRemaining > duration * .2) color = '#fbbf24';
          else { color = '#ef4444'; pulse = true; }
          if (tp.style.stroke !== color) tp.style.stroke = color;
          tc.classList.toggle('t-pulse', pulse);
          this._broadcastTick('main', services.GS.timeRemaining, duration, color, pulse);
          if (services.GS.timeRemaining <= 0) { this.clear(); tc.classList.remove('t-pulse'); tp.style.strokeDashoffset = C; this._broadcastTick('main', 0, duration, '#ef4444', false); if (cb) cb(); }
        }, 100);
        services.GS.activeTimerId = timerId;
      },
      startJudge(cb) {
        this.clear();
        const duration = services.GS.settings.judgePhaseDuration;
        services.GS.timeRemaining = duration;
        const endTime = Date.now() + duration * 1000;
        const C = 2 * Math.PI * 42;
        const tp = document.getElementById('timerProg'), tc = document.getElementById('timerCircle');
        if (!tp || !tc) return;
        tp.style.strokeDasharray = C; tp.style.strokeDashoffset = 0; tp.style.stroke = '#ffd700';
        services.timerSeconds.value = duration;
        let last = duration;
        const timerId = setInterval(() => {
          if (services.GS.activeTimerId !== timerId) { clearInterval(timerId); return; }
          services.GS.timeRemaining = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));
          if (services.GS.timeRemaining !== last) { last = services.GS.timeRemaining; }
          services.timerSeconds.value = services.GS.timeRemaining;
          tp.style.strokeDashoffset = C * (1 - Math.max(0, endTime - Date.now()) / 1000 / duration);
          let color = '#ffd700', pulse = false;
          if (services.GS.timeRemaining <= 2) { color = '#ef4444'; pulse = true; }
          if (tp.style.stroke !== color) tp.style.stroke = color;
          tc.classList.toggle('t-pulse', pulse);
          this._broadcastTick('judge', services.GS.timeRemaining, duration, color, pulse);
          if (services.GS.timeRemaining <= 0) { this.clear(); tc.classList.remove('t-pulse'); tp.style.strokeDashoffset = C; this._broadcastTick('judge', 0, duration, '#ef4444', false); if (cb) cb(); }
        }, 100);
        services.GS.activeTimerId = timerId;
      }
    }
}
