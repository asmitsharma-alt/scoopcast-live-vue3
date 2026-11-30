export function createFrameDisplay(services) {
  return {
  /* Alias for showFrame */
  show(f) { return this.showFrame(f); },

  _currentFrame: null,
  _currentImage: null,
  _loadingImage: null,
  _pendingImages: new Map(),
  _decodedImages: new WeakMap(),
  _artworkWarmup: null,

  /* Preload, decode, and cache images with zero-latency GPU warmup */
  preloadImage(src, decode = true, priority = 'auto') {
    if (!src) return Promise.resolve(null);
    const cached = services.GS.imageCache.get(src);
    let request = this._pendingImages.get(src);
    if (!cached && !request) {
      const image = new Image();
      const pending = new Promise(resolve => {
        image.onload = () => { services.GS.imageCache.set(src, image); resolve(image); };
        image.onerror = () => resolve(null);
        image.decoding = 'async';
        image.fetchPriority = priority;
        image.src = src;
      }).finally(() => this._pendingImages.delete(src));
      request = { image, pending };
      this._pendingImages.set(src, request);
    }
    const pending = cached ? Promise.resolve(cached) : request.pending;
    if (!decode) return pending;
    return pending.then(image => {
      if (!image?.decode) return image;
      if (!this._decodedImages.has(image)) {
        this._decodedImages.set(image, image.decode().catch(() => {}).then(() => image));
      }
      return this._decodedImages.get(image);
    });
  },

  async warmMatchArtwork(engine) {
    if (this._artworkWarmup || navigator.connection?.saveData ||
        /^(slow-)?2g$/.test(navigator.connection?.effectiveType || '')) return;
    const match = {};
    this._artworkWarmup = match;
    const { frames, eyes } = engine.hostSettings?.roundsByMode || {};
    const sections = services.GS.sections;
    const active = this._currentFrame;
    const allFrames = frames > 1 && active?.sectionId === 1 ? sections.find(section => section.id === 1)?.frames || [] : [];
    const eyeFrames = eyes > 0 ? sections.find(section => section.id === 3)?.frames || [] : [];
    const currentEye = eyeFrames.find(frame => frame.content === active?.content);
    const upcomingEyes = eyes > 1 || !currentEye ? eyeFrames : [];
    const urls = new Set([
      currentEye?.revealContent,
      ...allFrames.flatMap(frame => [frame.content, frame.revealContent]),
      ...upcomingEyes.flatMap(frame => [frame.content, frame.revealContent]),
    ].filter(url => url && url !== active?.content));
    const queue = urls.values();
    const load = async () => {
      for (const src of queue) {
        if (this._artworkWarmup !== match || !engine.isMatchActive) break;
        await this.preloadImage(src, false, 'low');
      }
    };
    await Promise.all([load(), load()]);
  },

  stopArtworkWarmup() {
    this._artworkWarmup = null;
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
    const engine = services.MultiplayerEngine;
    if (engine?.isMatchActive) {
      if (engine.transport?.now() < engine.artworkWarmupStartsAt) return;
      return this.warmMatchArtwork(engine);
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

    const pending = this._pendingImages.get(src)?.image;
    if (pending) pending.fetchPriority = 'high';
    const newImg = document.createElement('img');
    newImg.className = f.type === 'eye' ? 'frame-image eye-image' : 'frame-image';
    newImg.setAttribute('data-src', src);
    newImg.alt = f.answer || 'Movie Frame';
    newImg.loading = 'eager';
    newImg.decoding = 'async';
    newImg.fetchPriority = 'high';
    const frameRef = f; // capture reference for async callback

    const applyImage = (imgElement) => {
      if (services.GS.currentFrameLoader !== frameRef || imgElement.classList.contains('loaded')) return;
      if (stageLoader) stageLoader.style.display = 'none';
      imgElement.classList.add('loaded');
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (services.GS.currentFrameLoader !== frameRef) return;
        services.PaletteManager.fromImage(imgElement);
        const ambGlow = document.getElementById('frameAmbientGlow');
        if (ambGlow) {
          ambGlow.style.backgroundImage = `url("${imgElement.src}")`;
          ambGlow.classList.add('active');
        }
      }));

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
      this.preloadUpcoming();
    };

    // Attach image directly to DOM container without waiting
    imageContainer.appendChild(newImg);

    newImg.addEventListener('load', () => {
      applyImage(newImg);
    }, { once: true });

    newImg.addEventListener('error', () => {
      if (services.GS.currentFrameLoader !== frameRef) return;
      if (stageLoader) stageLoader.style.display = 'none';
      services.PaletteManager.reset();
      layer.innerHTML = `<span class="frame-emoji-big"><svg class="svg-icon"><use href="#icon-clapperboard" /></svg></span>`;
      layer.style.opacity = '1';
      this.preloadUpcoming();
    }, { once: true });

    // Set src to kick off native browser load
    newImg.src = src;

    // Instant cache fast-path check
    if (newImg.complete && newImg.naturalWidth > 0) {
      applyImage(newImg);
    } else if (stageLoader) {
      stageLoader.style.display = 'block';
    }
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
