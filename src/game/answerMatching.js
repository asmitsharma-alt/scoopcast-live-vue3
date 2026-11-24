export const FuzzyMatcher = {
      PURE_GRAMMATICAL: new Set([
        'the', 'a', 'an', 'this', 'that', 'these', 'those', 'there', 'here',
        'in', 'on', 'at', 'to', 'for', 'with', 'by', 'of', 'off', 'up', 'out', 'into', 'onto',
        'about', 'above', 'after', 'before', 'below', 'between', 'during', 'through', 'under', 'from',
        'and', 'or', 'but', 'nor', 'so', 'yet',
        'i', 'me', 'my', 'myself', 'we', 'us', 'our', 'ours', 'you', 'your', 'yours', 'he', 'him', 'his', 'she', 'her', 'it', 'they', 'them',
        'is', 'are', 'was', 'were', 'be', 'been', 'being',
        'have', 'has', 'had', 'having', 'do', 'does', 'did', 'doing',
        'can', 'could', 'will', 'would', 'shall', 'should', 'may', 'might', 'must',
        'what', 'which', 'who', 'whom', 'whose', 'why', 'where', 'when', 'how',
        'all', 'any', 'both', 'each', 'few', 'more', 'most', 'other', 'some', 'such', 'no', 'not'
      ]),

      STOP_WORDS: new Set([
        // Articles & Demonstratives
        'the', 'a', 'an', 'this', 'that', 'these', 'those', 'there', 'here',
        // Prepositions
        'in', 'on', 'at', 'to', 'for', 'with', 'by', 'of', 'off', 'up', 'out', 'into', 'onto',
        'about', 'above', 'after', 'before', 'below', 'between', 'during', 'through',
        'under', 'over', 'from', 'as', 'down', 'around', 'among', 'without', 'against',
        // Conjunctions
        'and', 'or', 'but', 'nor', 'so', 'yet',
        // Pronouns
        'i', 'me', 'my', 'myself', 'we', 'us', 'our', 'ours',
        'you', 'your', 'yours', 'he', 'him', 'his', 'she', 'her', 'hers',
        'it', 'its', 'they', 'them', 'their', 'theirs',
        // Question words
        'what', 'which', 'who', 'whom', 'whose', 'why', 'where', 'when', 'how',
        // Verbs & Auxiliaries
        'is', 'are', 'was', 'were', 'be', 'been', 'being',
        'have', 'has', 'had', 'having', 'do', 'does', 'did', 'doing',
        'can', 'could', 'will', 'would', 'shall', 'should', 'may', 'might', 'must',
        // Quantifiers & Determiners
        'all', 'any', 'both', 'each', 'few', 'more', 'most', 'other', 'some', 'such', 'no', 'not',
        // Conversational & Game fillers
        'yes', 'yeah', 'yep', 'nope', 'nah', 'ok', 'okay', 'just', 'too', 'very', 'really',
        'please', 'pls', 'hey', 'hello', 'hi', 'bro', 'dude', 'sir', 'lol', 'omg',
        'think', 'thinking', 'guess', 'guessing', 'maybe', 'looks', 'look', 'looking',
        'like', 'movie', 'film', 'cinema', 'frame', 'scene', 'picture', 'pic', 'image', 'photo',
        'show', 'series', 'part', 'dialogue', 'eye', 'eyes', 'actor', 'actress',
        'answer', 'question', 'right', 'wrong', 'sure', 'definitely', 'probably'
      ]),

      ALIASES: {
        'spiderman': 'spider man',
        'batman': 'the batman',
        'avengers 3': 'avengers infinity war',
        'infinity war': 'avengers infinity war',
        'baahubali 2': 'baahubali 2 the conclusion',
        'bahubali 2': 'baahubali 2 the conclusion',
        'bahubali': 'baahubali',
        'bahubali 2 the conclusion': 'baahubali 2 the conclusion',
        'balan': 'balan the boy',
        'billu barber': 'billu',
        'dune 2': 'dune part two',
        'nirvanna': 'nirvanna the band the show the movie',
        'nirvanna the band the show': 'nirvanna the band the show the movie',
        'rdb': 'rang de basanti',
        'so satyamurthy': 's o satyamurthy',
        's o satyamurthy': 's o satyamurthy',
        'son of satyamurthy': 's o satyamurthy',
        'dark knight': 'the dark knight',
        'winter soldier': 'captain america the winter soldier',
        'captain america 2': 'captain america the winter soldier',
        'age of ultron': 'avengers age of ultron',
        'avengers 2': 'avengers age of ultron',
        'znmd': 'zindagi na milegi dobara',
        'daisy edgar jones': 'daisy edgar jones',
        'dulquer salman': 'dulquer salmaan',
        'sudeep': 'kiccha sudeep',
        'kichcha sudeep': 'kiccha sudeep',
        'knite': 'knight',
        'kight': 'knight',
        'close-up': 'close up',
        'coyote vs acme': 'coyote vs acme',
        'coyote v acme': 'coyote vs acme',
        'the king of comedy': 'king of comedy',
        'lalaland': 'la la land',
        'camp miasma': 'teenage sex and death at camp miasma',
        'the host': 'the host',
        'the machinist': 'the machinist',
        'machinist': 'the machinist',
        'the rock': 'dwayne johnson',
        'rock': 'dwayne johnson',
        'timothee': 'timothee chalamet',
        'chalamet': 'timothee chalamet',
        'lee byung hun': 'lee byung-hun',
        'viswjeet': 'vish',
        'vishwajeet': 'vish',
        'vishwajit': 'vish',
        '13b fear has a new address': '13b',
        'fear has a new address': '13b',
        'aankhon dekhi': 'ankhon dekhi',
        'bhoothakalam': 'bhoothakaalam',
        'dev.d': 'dev d',
        'devd': 'dev d',
        'kaho na pyar hai': 'kaho naa pyaar hai',
        'kaho na pyaar hai': 'kaho naa pyaar hai',
        'kaho naa pyar hai': 'kaho naa pyaar hai',
        'knph': 'kaho naa pyaar hai',
        'gow': 'gangs of wasseypur',
        'gangs of wasseypur 1': 'gangs of wasseypur',
        'gangs of wasseypur 2': 'gangs of wasseypur',
        'good fellas': 'goodfellas',
        'prestige': 'the prestige',
        'jlo': 'jennifer lopez',
        'dabang': 'dabangg'
      },

      normalize(text) {
        if (!text) return '';
        let t = String(text).toLowerCase().trim();
        // Normalize unicode diacritics / accents (e.g. Amélie -> Amelie)
        t = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        // Remove year patterns like (1968) or 1968
        t = t.replace(/\(\d{4}\)|\b\d{4}\b/g, '');
        // Replace '&' with 'and'
        t = t.replace(/&/g, ' and ');
        // Remove punctuation
        t = t.replace(/['’`]/g, '');
        t = t.replace(/[^a-z0-9\s]/g, ' ');
        // Normalize word numbers and roman numerals to digits for consistent matching
        t = t.replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/g, m => {
          const map = { 'one': '1', 'two': '2', 'three': '3', 'four': '4', 'five': '5', 'six': '6', 'seven': '7', 'eight': '8', 'nine': '9', 'ten': '10' };
          return map[m] || m;
        });
        t = t.replace(/\b(ii|iii|iv|v)\b/g, m => {
          const map = { 'ii': '2', 'iii': '3', 'iv': '4', 'v': '5' };
          return map[m] || m;
        });
        // Strip leading common articles
        t = t.replace(/^(the|a|an|el|la|le|les)\s+/i, '').trim();
        // Collapse multiple spaces
        t = t.replace(/\s+/g, ' ').trim();
        return this.ALIASES[t] || t;
      },

      levenshtein(s1, s2) {
        if (s1 === s2) return 0;
        if (!s1.length) return s2.length;
        if (!s2.length) return s1.length;
        const len1 = s1.length;
        const len2 = s2.length;
        const d = [];
        for (let i = 0; i <= len1; i++) {
          d[i] = [i];
        }
        for (let j = 0; j <= len2; j++) {
          d[0][j] = j;
        }
        for (let i = 1; i <= len1; i++) {
          for (let j = 1; j <= len2; j++) {
            const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
            d[i][j] = Math.min(
              d[i - 1][j] + 1,       // deletion
              d[i][j - 1] + 1,       // insertion
              d[i - 1][j - 1] + cost  // substitution
            );
            // Transposition support (Damerau-Levenshtein)
            if (i > 1 && j > 1 && s1[i - 1] === s2[j - 2] && s1[i - 2] === s2[j - 1]) {
              d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
            }
          }
        }
        return d[len1][len2];
      },

      canonicalWord(w) {
        if (!w) return '';
        let s = String(w).toLowerCase();
        // Collapse 3+ repeated characters down to 1
        s = s.replace(/(.)\1{2,}/g, '$1');
        // Singularization: strip trailing 's' if length >= 4 and not ending in 'ss'
        if (s.length >= 4 && s.endsWith('s') && !s.endsWith('ss')) {
          s = s.slice(0, -1);
        }
        return s;
      },

      isWordMatch(w1, w2) {
        if (!w1 || !w2) return false;
        if (w1 === w2) return true;
        {
          const a = String(w1).toLowerCase(), b = String(w2).toLowerCase();
          // Guess is a prefix of a long answer word (e.g. "wassey" for "wasseypur")
          if (a.length >= 4 && b.length > a.length && b.length - a.length <= 3 && b.startsWith(a)) return true;
        }
        const c1 = this.canonicalWord(w1);
        const c2 = this.canonicalWord(w2);
        if (c1 === c2) return true;

        const maxLen = Math.max(c1.length, c2.length);
        const minLen = Math.min(c1.length, c2.length);
        const lenDiff = Math.abs(c1.length - c2.length);

        // 3-letter words (par, war, don) must match exactly to prevent false positives from rhyming random words (car, bar)
        if (minLen <= 3) {
          return c1 === c2;
        }

        // Prefix match only if guess is a prefix of a longer answer word
        if (c1.length >= 4 && c2.length > c1.length && c2.length - c1.length <= 3 && c2.startsWith(c1)) {
          return true;
        }

        const allowedLenDiff = maxLen >= 7 ? 3 : (maxLen >= 5 ? 2 : 1);
        if (lenDiff > allowedLenDiff) return false;

        const dist = this.levenshtein(c1, c2);
        if (dist <= 1) return true;
        // 2+ edits only count as a typo when the first letter agrees; this stops
        // unrelated words (love/close, clue/close) from being accepted.
        if (c1[0] !== c2[0]) return false;
        if (maxLen <= 5) return false;
        if (maxLen <= 7) {
          return dist <= 2;
        }
        // Words of length >= 8 (e.g. paradiso): allow dist <= 3 when first letter matches
        return dist <= 3;
      },

      getSignificantWords(normalizedStr, answerContext = null) {
        if (!normalizedStr) return [];
        const ansWords = answerContext
          ? new Set(String(answerContext).toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 2 && !this.PURE_GRAMMATICAL.has(w)))
          : null;

        return normalizedStr.split(' ')
          .map(w => w.trim())
          .filter(w => {
            if (w.length < 2) return false;
            // Words that are literally in the answer title are ALWAYS significant
            if (ansWords && ansWords.has(w)) return true;
            return !this.STOP_WORDS.has(w);
          });
      },

      isMatch(guess, answer) {
        if (!guess || !answer) return false;
        const nGuess = this.normalize(guess);
        const nAns = this.normalize(answer);
        if (!nGuess || !nAns) return false;

        // 0. Guess is literally one word of the answer (checked before number-word
        // normalization, which would turn "seven" into "7" and drop it).
        {
          const rawGuess = String(guess).toLowerCase().trim();
          if (rawGuess.length >= 3 && !this.PURE_GRAMMATICAL.has(rawGuess)) {
            const rawWords = String(answer).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
            if (rawWords.includes(rawGuess)) return true;
          }
        }

        // 1. Exact normalized match
        if (nGuess === nAns) return true;

        // Direct compact comparison without spaces
        const compactGuess = nGuess.replace(/\s+/g, '');
        const compactAns = nAns.replace(/\s+/g, '');
        if (compactGuess === compactAns) return true;
        if (Math.abs(compactGuess.length - compactAns.length) <= 2) {
          const cDist = this.levenshtein(compactGuess, compactAns);
          if (compactAns.length <= 6 && cDist <= 1) return true;
          if (compactAns.length > 6 && cDist <= 2) return true;
        }

        // Subtitle handling
        if (answer.includes(':') || answer.includes(' - ') || answer.includes('–')) {
          const parts = answer.split(/[:–]|\s-\s/).map(p => this.normalize(p)).filter(Boolean);
          for (const part of parts) {
            if (part.length >= 3) {
              if (nGuess === part) return true;
              const compactPart = part.replace(/\s+/g, '');
              if (compactGuess === compactPart) return true;
              if (Math.abs(compactGuess.length - compactPart.length) <= 2 && this.levenshtein(compactGuess, compactPart) <= 1) return true;
              if (Math.abs(nGuess.length - part.length) <= 2 && this.levenshtein(nGuess, part) <= 1) return true;
            }
          }
        }

        // Extract significant words using answer context so title words (e.g. "cinema", "eyes") are never discarded
        const ansSigWords = this.getSignificantWords(nAns, answer);
        const guessSigWords = this.getSignificantWords(nGuess, answer);

        // Include compound words if hyphenated/multi-word
        if (answer.includes('-') || answer.includes(' ')) {
          const rawAnsWords = String(answer).toLowerCase().split(/[\s\-:]+/).filter(w => w.length >= 2 && !this.PURE_GRAMMATICAL.has(w));
          for (const rw of rawAnsWords) {
            if (!ansSigWords.includes(rw)) ansSigWords.push(rw);
          }
          for (let i = 0; i < rawAnsWords.length - 1; i++) {
            const joined = rawAnsWords[i] + rawAnsWords[i + 1];
            if (joined.length >= 4 && !ansSigWords.includes(joined)) {
              ansSigWords.push(joined);
            }
          }
        }

        // If answer has no significant words (e.g. title is very short like "DC" or "Up" or all stop words)
        if (ansSigWords.length === 0) {
          return nGuess === nAns || compactGuess === compactAns || this.levenshtein(nGuess, nAns) <= 1;
        }

        // Negative guard: if guess has NO significant words
        if (guessSigWords.length === 0) {
          return false;
        }

        // ═══ UNIVERSAL WORD MATCH ═══
        for (const gw of guessSigWords) {
          if (gw.length >= 3) {
            for (const aw of ansSigWords) {
              if (this.isWordMatch(gw, aw)) return true;
            }
          }
        }

        // Whole-string Levenshtein fallback (for full phrase typos)
        const lenDiff = Math.abs(nGuess.length - nAns.length);
        if (lenDiff <= 3) {
          const dist = this.levenshtein(nGuess, nAns);
          if (nAns.length <= 4) {
            if (dist === 0) return true;
          } else if (nAns.length <= 8) {
            if (dist <= 1) return true;
          } else if (nAns.length <= 15) {
            if (dist <= 2) return true;
          } else {
            if (dist <= 3) return true;
          }
        }

        return false;
      }
    }
