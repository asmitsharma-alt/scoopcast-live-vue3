export function createScores(services) {
  return {
      add(idx, pts) {
        if (idx < 0 || idx >= services.GS.players.length) return null;
        const p = services.GS.players[idx];
        const before = Number.isFinite(p.score) ? p.score : 0;
        p.score = before + pts;
        if (typeof services.MultiplayerEngine !== 'undefined' && p.id) {
          if (!services.MultiplayerEngine.playerScoresArchive) services.MultiplayerEngine.playerScoresArchive = {};
          services.MultiplayerEngine.playerScoresArchive[p.id] = p.score;
        }
        services.UI.renderLB();

        return p.score - before;
      },
      adjust(idx, pts) {
        const isOnline = (typeof services.MultiplayerEngine !== 'undefined' && services.MultiplayerEngine.roomCode);
        const isHost = (typeof services.MultiplayerEngine !== 'undefined' && services.MultiplayerEngine.isHost);
        if (isOnline && !isHost) return;
        services.SoundManager.playClick();
        if (typeof idx === 'string') {
          idx = services.GS.players.findIndex(p => p.name === idx || p.id === idx);
        }
        if (idx < 0 || idx >= services.GS.players.length) return;
        const delta = this.add(idx, pts);
        if (delta !== null && delta !== 0) {
          this.popup(idx, delta);
        }
        if (typeof services.MultiplayerEngine !== 'undefined' && services.MultiplayerEngine.roomCode && services.MultiplayerEngine.isHost) {
          services.MultiplayerEngine.broadcastState('MANUAL_SCORE_UPDATE');
        }
      },
      popup(idx, pts) {
        const sorted = [...services.GS.players].sort((a, b) => b.score - a.score);
        const p = services.GS.players[idx]; const si = sorted.findIndex(x => x.name === p.name && x.avatar === p.avatar);
        const items = document.querySelectorAll('#leaderboard .lb-item');
        if (si >= 0 && items[si]) {
          const item = items[si], sc = item.querySelector('.lb-score');
          if (sc) {
            const el = document.createElement('span'); el.className = `score-pop ${pts < 0 ? 'neg' : ''}`; el.textContent = pts > 0 ? `+${pts}` : `${pts}`; sc.style.position = 'relative'; sc.appendChild(el); setTimeout(() => el.remove(), 1000);
            // Score Zoom — the number zooms big then settles back.
            const zoomColor = pts < 0 ? '#e5568a' : '#f0a828';
            sc.style.transformOrigin = 'right center';
            sc.style.transition = 'transform .5s cubic-bezier(.34,1.56,.64,1), color .5s';
            sc.style.transform = 'scale(2)';
            sc.style.color = zoomColor;
            setTimeout(() => { sc.style.transform = 'scale(1)'; sc.style.color = ''; }, 520);
            // Jelly Wobble — the whole row squishes like jelly.
            if (item.animate) {
              item.animate([
                { transform: 'scale(1,1)' },
                { transform: 'scale(1.08,.86)' },
                { transform: 'scale(.93,1.07)' },
                { transform: 'scale(1.03,.97)' },
                { transform: 'scale(1,1)' }
              ], { duration: 600, easing: 'ease-out' });
            }
          }
        }
      }
    }
}
