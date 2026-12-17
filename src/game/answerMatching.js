const articles = /^(?:the|a|an|el|la|le|les) /
const shortWords = new Set(['the', 'a', 'an', 'and', 'of', 'in', 'on', 'at', 'to', 'for', 'with', 'by', 'la', 'le', 'el', 'jr', 'sr'])
const commonChatWords = new Set(['look', 'looks', 'like', 'just', 'really', 'think', 'maybe', 'right', 'wrong', 'great', 'movie', 'film', 'frame', 'scene', 'picture', 'image', 'show', 'answer', 'guess', 'here', 'there', 'hello'])
const numbers = {
  one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7',
  eight: '8', nine: '9', ten: '10', ii: '2', iii: '3', iv: '4', v: '5',
}
const aliases = {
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
}

function normalize(text, keepArticles = false) {
  return text.toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\((?:18|19|20|21)\d{2}\)/g, ' ')
    .trim().replace(/\s+(?:18|19|20|21)\d{2}$/, '')
    .replace(/&/g, ' and ').replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim()
    .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|ii|iii|iv|v$)\b/g, word => numbers[word])
    .replace(articles, article => keepArticles ? article : '')
}

function resolveAlias(text) {
  return Object.hasOwn(aliases, text) ? normalize(aliases[text]) : text
}

function digitGroups(text) {
  return (text.match(/\d+/g) || []).join(' ')
}

function typoLimit(length) {
  if (length <= 4) return 0
  if (length <= 8) return 1
  return length <= 16 ? 2 : 3
}

// Bounded Damerau–Levenshtein distance. Adjacent transpositions count as one edit.
function withinEdits(guess, answer, limit) {
  if (!limit || Math.abs(guess.length - answer.length) > limit) return false
  const columns = answer.length
  let older = new Uint16Array(columns + 1)
  let previous = new Uint16Array(columns + 1)
  let current = new Uint16Array(columns + 1)
  for (let column = 0; column <= columns; column++) previous[column] = column
  for (let row = 1; row <= guess.length; row++) {
    const first = Math.max(1, row - limit)
    const last = Math.min(columns, row + limit)
    current[first - 1] = first === 1 ? row : limit + 1
    if (last < columns) current[last + 1] = limit + 1
    for (let column = first; column <= last; column++) {
      current[column] = Math.min(current[column - 1] + 1, previous[column] + 1,
        previous[column - 1] + Number(guess[row - 1] !== answer[column - 1]))
      if (row > 1 && column > 1 && guess[row - 1] === answer[column - 2] && guess[row - 2] === answer[column - 1]) {
        current[column] = Math.min(current[column], older[column - 2] + 1)
      }
    }
    const reusable = older
    older = previous
    previous = current
    current = reusable
  }
  return previous[columns] <= limit
}

function matchesPart(guessWords, titleWords) {
  if (!guessWords.length || guessWords.length > titleWords.length) return false
  if (guessWords.length === 1 && (guessWords[0].length < 3 || commonChatWords.has(guessWords[0]))) return false
  let index = 0
  for (const word of titleWords) {
    const guess = guessWords[index]
    if (guess === word || (guess[0] === word[0] && guess.length >= 5 && withinEdits(guess, word, 1))) index++
    if (index === guessWords.length) return true
  }
  return false
}

function prepareTitle(text) {
  const compact = text.replaceAll(' ', '')
  const words = text.split(' ').filter(word => !shortWords.has(word))
  return { text, compact, words, digits: digitGroups(text), limit: typoLimit(compact.length) }
}

export function compileAnswerMatcher(answers) {
  const normalizedTitles = answers.map(answer => normalize(answer))
  const fullTitles = [...new Set([...normalizedTitles, ...normalizedTitles.map(resolveAlias)])]
  const subtitles = answers.flatMap(answer => answer.split(/[:–—]|\s-\s/).slice(1).map(part => normalize(part)).filter(part => part.length >= 3))
  const titles = [...new Set([...fullTitles, ...subtitles])].filter(Boolean).map(prepareTitle)
  const exact = new Set(titles.map(title => title.digits + ':' + title.compact))
  const spoilerPhrases = fullTitles
    .filter(title => title.includes(' ') || /^\d+$/.test(title) || (title.length >= 5 && !commonChatWords.has(title)))
    .map(title => ' ' + title + ' ')

  return function classifyAnswer(guess, checkSpoilers = false) {
    const text = normalize(guess)
    if (!text) return { correct: false, spoiler: false }
    const withoutLeadIn = text.replace(/^(?:i (?:think|guess)(?: its| it is)?|maybe|is it|its|it is) /, '')
    const candidate = resolveAlias(withoutLeadIn.replace(articles, ''))
    const compact = candidate.replaceAll(' ', '')
    const digits = digitGroups(candidate)
    if (exact.has(digits + ':' + compact)) return { correct: true, spoiler: true }
    const words = candidate.split(' ').filter(word => !shortWords.has(word))

    for (const title of titles) {
      if (digits !== title.digits) continue
      if (withinEdits(compact, title.compact, title.limit) || matchesPart(words, title.words)) {
        return { correct: true, spoiler: true }
      }
    }

    const spoiler = checkSpoilers && spoilerPhrases.some(phrase => (' ' + text + ' ').includes(phrase))
    return { correct: false, spoiler }
  }
}

// Movie rounds use the whole title, including franchise words. Actor guesses
// keep the separate name matcher above.
const ignoredMovieWords = new Set([...shortWords, ...commonChatWords, 'vol', 'volume', 'was', 'are', 'can', 'any', 'not', 'now', 'how', 'what', 'that', 'this', 'you', 'but', 'has', 'had', 'saw', 'way', 'its', 'who', 'when', 'why', 'yes', 'nice', 'good', 'lol', 'wow', 'hey', 'win', 'won', 'too', 'wait', 'very'])
function movieText(value) {
  return normalize(value, true)
    .replace(/\b(spider|ant|iron)man\b/g, '$1 man')
    .replace(/\b(gotg|man)([23])\b/g, '$1 $2')
    .replace(/\bspiderverse\b/g, 'spider verse')
    .replace(/\bxmen\b/g, 'x men')
}

function movieWord(word) {
  const plain = word.replace(/(.)\1+/g, '$1')
  const sound = plain.replace(/ph/g, 'f').replace(/th/g, 't').replace(/g(?=[ei])/g, 'j')
    .replace(/[cq]/g, 'k').replace(/[aeiouy]/g, '').replace(/(.)\1+/g, '$1')
  return { plain, sound }
}

function similarMovieWord(guess, key) {
  const a = guess.plain
  const b = key.plain
  if (a === b) return true
  if (Math.min(a.length, b.length) < 3) return false
  if (guess.sound.length >= 3 && guess.sound === key.sound) return true
  // Short words need a tighter bound to avoid awarding points for casual chat.
  if (b.length === 3 && a.at(-1) !== b.at(-1) && a !== b[0] + b[2] + b[1]) return false
  if (b.length <= 4) return a[0] === b[0] && withinEdits(a, b, 1)
  const limit = b.length >= 7 ? 3 : 2
  return withinEdits(a, b, a[0] === b[0] ? limit : limit - 1)
}

export function compileMovieMatcher(answer) {
  const title = movieText(answer)
  const meaningful = word => /^[a-z]{3,}$/.test(word) && !ignoredMovieWords.has(word)
  const words = title.split(' ').filter(meaningful)
  if (title.startsWith('guardians of the galaxy')) words.push('gotg')
  if (title.startsWith('the fantastic 4')) words.push('four')
  const keys = words.map(movieWord)
  const digits = digitGroups(title)
  const compact = title.replaceAll(' ', '')
  return (guess, checkSpoilers = false) => {
    const text = movieText(guess)
    const numbers = digitGroups(text)
    // The installment number is optional, but a conflicting one is still wrong.
    const numberOK = !numbers || numbers === digits
    const tokens = text.split(' ').filter(meaningful)
    if (numbers === '4' && /\bfour\b/i.test(guess)) tokens.push('four')
    if (text.includes(' ') && meaningful(text.replaceAll(' ', ''))) tokens.push(text.replaceAll(' ', ''))
    const correct = numberOK && (text.replaceAll(' ', '') === compact ||
      tokens.map(movieWord).some(token => keys.some(key => similarMovieWord(token, key))))
    return { correct, spoiler: correct || (checkSpoilers && (' ' + text + ' ').includes(' ' + title + ' ')) }
  }
}
