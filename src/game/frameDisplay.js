export function createFrameDisplay(services) {
  return {
  /* Alias for showFrame */
  show(f) { return this.showFrame(f); },

  _currentFrame: null,
  _currentImage: null,
  _loadingImage: null,
  _pendingImages: new Map(),
  _decodedImages: new WeakMap(),

  /* Preload, decode, and cache images with zero-latency GPU warmup */
  preloadImage(src, decode = true) {
    if (!src) return Promise.resolve(null);
    const cached = services.GS.imageCache.get(src);
    let pending = cached ? Promise.resolve(cached) : this._pendingImages.get(src);
    if (!pending) {
      pending = new Promise(resolve => {
        const image = new Image();
        image.onload = () => { services.GS.imageCache.set(src, image); resolve(image); };
        image.onerror = () => resolve(null);
        image.decoding = 'async';
        image.src = src;
      }).finally(() => this._pendingImages.delete(src));
      this._pendingImages.set(src, pending);
    }
    if (!decode) return pending;
    return pending.then(image => {
      if (!image?.decode) return image;
      if (!this._decodedImages.has(image)) {
        this._decodedImages.set(image, image.decode().catch(() => {}).then(() => image));
      }
      return this._decodedImages.get(image);
    });
  },

  /* Instant warmup of active match frames into memory */
  async warmPlaylist(playlist) {
    if (!Array.isArray(playlist) || playlist.length === 0) return;
    const urls = [];
    playlist.forEach(f => {
      if (!f) return;
      if (f.content) urls.push(f.content);
      if (f.revealContent) urls.push(f.revealContent);
    });
    const BATCH = 8;
    for (let i = 0; i < urls.length; i += BATCH) {
      const chunk = urls.slice(i, i + BATCH);
      await Promise.allSettled(chunk.map(src => this.preloadImage(src)));
    }
  },

  /* Preload all frames for progress tracking */
  async preloadAll(onProgress) {
    const priorityImages = [];

    const collect = frames => frames.forEach(f => {
      if ((f.type === 'image' || f.type === 'eye') && f.content) {
        priorityImages.push(f.content);
      }
      if (f.revealContent) priorityImages.push(f.revealContent);
    });
    services.GS.sections.forEach(s => collect(s.frames));

    // Player assets: avatars (priority)
    const validAvatars = ['aman.svg', 'aziz.svg', 'vish.svg', 'amish.svg'];
    validAvatars.forEach(av => {
      priorityImages.push('avvtar/' + av);
    });

    let loaded = 0;
    const totalPriority = priorityImages.length;
    if (totalPriority === 0) { if (onProgress) onProgress({ loaded: 0, total: 0, percent: 100 }); return; }

    // Load critical match assets in high-performance batches
    const BATCH = 6;
    for (let i = 0; i < priorityImages.length; i += BATCH) {
      if (i > 0) await new Promise(resolve => setTimeout(resolve, 0));
      const batch = priorityImages.slice(i, i + BATCH);
      const results = await Promise.allSettled(batch.map((src, index) => this.preloadImage(src, i + index < 3)));
      loaded += results.length;
      if (onProgress) onProgress({ loaded, total: totalPriority, percent: Math.min(100, Math.round((loaded / totalPriority) * 100)) });
    }
  },

  /* Preload next few frames */
  async preloadUpcoming() {
    if (typeof services.MultiplayerEngine !== 'undefined' && services.MultiplayerEngine.isMatchActive && services.MultiplayerEngine.currentPlaylist && services.MultiplayerEngine.currentPlaylist.length > 0) {
      const start = (Number(services.MultiplayerEngine.currentPlayIndex) || 0) + 1;
      const upcoming = services.MultiplayerEngine.currentPlaylist.slice(start, start + 3);
      upcoming.forEach(f => {
        if (!f) return;
        if (f.content) this.preloadImage(f.content).catch(() => {});
        if (f.revealContent) this.preloadImage(f.revealContent).catch(() => {});
      });
      return;
    }
    let count = 0;
    for (let s = services.GS.currentSection; s < services.GS.sections.length && count < 3; s++) {
      const sec = services.GS.sections[s];
      const startRound = (s === services.GS.currentSection) ? services.GS.currentSectionRound + 1 : 0;
      const valid = sec.frames.filter(f => (f.content && f.answer) || ((f.type === 'dialogue' || f.type === 'plot') && (f.dialogue || f.plot) && f.answer));
      for (let r = startRound; r < valid.length && count < 3; r++) {
        const frame = valid[r];
        if ((frame.type === 'image' || frame.type === 'eye') && frame.content) this.preloadImage(frame.content).catch(() => { });
        if (frame.revealContent) this.preloadImage(frame.revealContent).catch(() => { });
        count++;
      }
    }
  },

  /* Reset display */
  reset() {
    const ph = document.getElementById('framePlaceholder');
    const layer = document.getElementById('frameLayer');
    const dialogue = document.getElementById('frameDialogue');
    const imageContainer = document.getElementById('imageContainer');
    const ansOv = document.getElementById('answerOverlay');
    const ansDivider = ansOv ? ansOv.querySelector('.ans-divider') : null;

    layer.innerHTML = '';
    layer.classList.remove('blurred');
    layer.style.opacity = '0';

    // Clean up dialogue filter/state
    dialogue.style.filter = '';
    dialogue.classList.remove('visible');
    // Release image src before removing to prevent memory leaks.
    // Detach handlers first: clearing src fires 'error', and the stale
    // onerror would repaint the fallback into the layer we just cleared.
    imageContainer.querySelectorAll('img').forEach(img => { img.onload = null; img.onerror = null; img.removeAttribute('src'); });
    imageContainer.innerHTML = '';

    ansOv.classList.remove('visible', 'eye-answer', 'tribute-answer');
    const tdClear = document.getElementById('tributeDisplay'); if (tdClear) tdClear.style.display = 'none';
    const ambGlow = document.getElementById('frameAmbientGlow');
    if (ambGlow) { ambGlow.style.backgroundImage = 'none'; ambGlow.classList.remove('active'); }
    // Reset answer divider animation so it replays on next reveal
    if (ansDivider) { ansDivider.style.animation = 'none'; void ansDivider.offsetWidth; ansDivider.style.animation = ''; }
    if (ph) ph.classList.remove('hidden');
    const ansTitleReset = document.getElementById('ansTitle');
    if (ansTitleReset) {
      ansTitleReset.textContent = '';
      ansTitleReset.classList.remove('ans-title-long', 'ans-title-xlong');
    }

    this._currentFrame = null;
    this._currentImage = null;
    services.GS.currentFrameLoader = null;
  },

  /* Formats and scales answer title for ultra-long filenames or titles */
  setAnsTitle(ansTitle, text) {
    if (!ansTitle) return;
    const str = (text || '').trim();
    ansTitle.textContent = str;
    ansTitle.classList.toggle('ans-title-long', str.length > 35 && str.length <= 60);
    ansTitle.classList.toggle('ans-title-xlong', str.length > 60);
  },

  /* Show a frame with smooth loading */
  async showFrame(f) {
    this._currentFrame = f;
    services.GS.currentFrameLoader = f;

    const ph = document.getElementById('framePlaceholder');
    const layer = document.getElementById('frameLayer');
    const dialogue = document.getElementById('frameDialogue');
    const imageContainer = document.getElementById('imageContainer');
    const ansOv = document.getElementById('answerOverlay');

    // Hide answer overlay
    ansOv.classList.remove('visible', 'eye-answer', 'tribute-answer');
    const tdShow = document.getElementById('tributeDisplay'); if (tdShow) tdShow.style.display = 'none';

    // Handle dialogue or plot type
    if (f.type === 'dialogue' || f.type === 'plot') {
      services.PaletteManager.reset();
      const ambGlow = document.getElementById('frameAmbientGlow');
      if (ambGlow) { ambGlow.style.backgroundImage = 'none'; ambGlow.classList.remove('active'); }
      layer.style.opacity = '0';
      imageContainer.innerHTML = '';
      dialogue.style.filter = '';

      const dialogueQuote = document.getElementById('dialogueQuote');
      const dialogueContext = document.getElementById('dialogueContext');
      if (dialogueQuote) dialogueQuote.textContent = f.plot || f.dialogue || '';
      if (dialogueContext) dialogueContext.textContent = f.context || (f.type === 'plot' ? 'Guess the Movie from the Plot' : 'Guess the Movie / Show');

      if (ph) ph.classList.add('hidden');
      dialogue.classList.add('visible');
      services.SoundManager.playDialogueIn();

      this.preloadUpcoming();
      return;
    }

    // Handle emoji type — plain emoji text, or a built-in icon slug (e.g. "clapperboard")
    if (f.type === 'emoji') {
      services.PaletteManager.reset();
      imageContainer.innerHTML = '';
      dialogue.classList.remove('visible');
      dialogue.style.filter = '';
      if (ph) ph.classList.add('hidden');
      const c = (f.content || '').trim();
      const isIconName = /^[a-z0-9-]+$/i.test(c);
      layer.innerHTML = `<span class="frame-emoji-big">${isIconName ? `<svg class="svg-icon"><use href="#icon-${c}" /></svg>` : c}</span>`;
      layer.style.opacity = '1';
      services.SoundManager.playFrameIn();
      this.preloadUpcoming();
      return;
    }

    // Hide dialogue if visible
    dialogue.classList.remove('visible');
    dialogue.style.filter = '';

    // Fade out placeholder
    if (ph) ph.classList.add('hidden');

    // Clean up any stale images in the container before adding new ones
    imageContainer.querySelectorAll('.eye-full-reveal').forEach(el => el.remove());
    while (imageContainer.children.length > 1) {
      imageContainer.removeChild(imageContainer.firstChild);
    }

    const stageLoader = document.getElementById('frameStageLoader');
    if (stageLoader) stageLoader.style.display = 'none';

    const src = f.content;
    if (!src) {
      this.preloadUpcoming();
      return;
    }

    // Create and mount new image immediately so browser network pipeline fetches it instantly
    const newImg = document.createElement('img');
    newImg.className = f.type === 'eye' ? 'frame-image eye-image' : 'frame-image';
    newImg.setAttribute('data-src', src);
    newImg.alt = f.answer || 'Movie Frame';
    newImg.loading = 'eager';
    newImg.decoding = 'async';
    const frameRef = f; // capture reference for async callback

    const applyImage = (imgElement) => {
      if (services.GS.currentFrameLoader !== frameRef) return;
      if (stageLoader) stageLoader.style.display = 'none';
      imgElement.classList.add('loaded');
      services.PaletteManager.fromImage(imgElement);

      const ambGlow = document.getElementById('frameAmbientGlow');
      if (ambGlow && imgElement && imgElement.src) {
        ambGlow.style.backgroundImage = `url("${imgElement.src}")`;
        ambGlow.classList.add('active');
      }

      // Clean up old images
      const oldImages = imageContainer.querySelectorAll('.frame-image.loaded');
      oldImages.forEach(old => {
        if (old !== imgElement) {
          old.style.transition = 'opacity 0.2s ease';
          old.style.opacity = '0';
          setTimeout(() => { if (old.parentNode) old.parentNode.removeChild(old); }, 220);
        }
      });

      if (!imgElement.parentNode) {
        imageContainer.appendChild(imgElement);
      }
      this._currentImage = imgElement;
      services.SoundManager.playFrameIn();
    };

    // Attach image directly to DOM container without waiting
    imageContainer.appendChild(newImg);

    newImg.onload = () => {
      if (services.GS.currentFrameLoader !== frameRef) {
        newImg.onload = null; newImg.onerror = null; newImg.removeAttribute('src');
        return;
      }
      applyImage(newImg);
    };

    newImg.onerror = () => {
      if (stageLoader) stageLoader.style.display = 'none';
      services.PaletteManager.reset();
      layer.innerHTML = `<span class="frame-emoji-big"><svg class="svg-icon"><use href="#icon-clapperboard" /></svg></span>`;
      layer.style.opacity = '1';
    };

    // Set src to kick off native browser load
    newImg.src = src;

    // Instant cache fast-path check
    if (newImg.complete && newImg.naturalWidth > 0) {
      applyImage(newImg);
    } else if (services.GS.imageCache.has(src)) {
      const cached = services.GS.imageCache.get(src);
      if (cached && cached.complete && cached.naturalWidth > 0) {
        applyImage(newImg);
      } else if (stageLoader) {
        stageLoader.style.display = 'block';
      }
    } else if (stageLoader) {
      stageLoader.style.display = 'block';
    }

    // Safety warmup: preload into GS.imageCache and ensure loaded state
    this.preloadImage(src).then(img => {
      if (img && newImg && !newImg.classList.contains('loaded') && services.GS.currentFrameLoader === frameRef) {
        applyImage(newImg);
      }
    }).catch(() => {});

    this.preloadUpcoming();
  },

  /* Dialogue display (typewriter removed — instant text) */

  /* Reveal answer with blur */
  async revealAnswer(f) {
    const layer = document.getElementById('frameLayer');
    const imageContainer = document.getElementById('imageContainer');
    const dialogue = document.getElementById('frameDialogue');
    const ansOv = document.getElementById('answerOverlay');
    const ansTitle = document.getElementById('ansTitle');
    const ansYear = document.getElementById('ansYear');
    const ansDialogue = document.getElementById('ansDialogue');

    const ansBadge = document.getElementById('ansBadge');
    if (ansBadge) ansBadge.textContent = (f && f.type === 'eye') ? 'CELEBRITY REVEAL' : 'ANSWER';

    this.setAnsTitle(ansTitle, f.displayAnswer || f.answer || '');
    ansYear.textContent = f.year ? `${f.year}` : '';

    if ((f.type === 'dialogue' || f.type === 'plot') && (f.dialogue || f.plot)) {
      ansDialogue.textContent = `"${f.plot || f.dialogue}"`;
      ansDialogue.style.display = 'block';
    } else {
      ansDialogue.style.display = 'none';
    }

    // Blur effect
    if (f.type === 'dialogue' || f.type === 'plot') {
      dialogue.style.filter = 'blur(5px) brightness(0.5)';
    } else if (f.type === 'eye' && f.revealContent) {
      const loadedImg = imageContainer.querySelector('.frame-image.loaded:not(.eye-full-reveal)');
      try {
        await this.preloadImage(f.revealContent);
        const fullImg = document.createElement('img');
        fullImg.className = 'frame-image eye-full-reveal';
        fullImg.alt = f.answer || 'Full reveal photo';
        const showFull = () => {
          if (services.GS.currentFrameLoader !== f) {
            fullImg.onload = null; fullImg.onerror = null; fullImg.removeAttribute('src');
            return;
          }
          if (loadedImg) loadedImg.style.display = 'none';
          if (!fullImg.parentNode) imageContainer.appendChild(fullImg);
          requestAnimationFrame(() => fullImg.classList.add('visible', 'loaded'));
          services.PaletteManager.fromImage(fullImg);
          const ambGlow = document.getElementById('frameAmbientGlow');
          if (ambGlow && fullImg && fullImg.src) {
            ambGlow.style.backgroundImage = `url("${fullImg.src}")`;
            ambGlow.classList.add('active');
          }
        };
        fullImg.onload = showFull;
        fullImg.onerror = () => { fullImg.onerror = null; fullImg.removeAttribute('src'); };
        fullImg.src = f.revealContent;
        if (fullImg.complete && fullImg.naturalWidth > 0) {
          showFull();
        }
        ansOv.classList.add('eye-answer');
      } catch (e) {
        ansOv.classList.remove('eye-answer');
      }
    } else {
      const loadedImg = imageContainer.querySelector('.frame-image.loaded');
      if (loadedImg) {
        loadedImg.style.transition = 'filter 0.5s ease';
        loadedImg.style.filter = 'blur(28px) brightness(.4)';
      } else if (layer.innerHTML) {
        layer.classList.add('blurred'); // emoji frames live in the layer, not imageContainer
      }
    }

    await new Promise(r => setTimeout(r, 180));
    ansOv.classList.add('visible');
    services.SoundManager.playReveal();
  },
}
}
