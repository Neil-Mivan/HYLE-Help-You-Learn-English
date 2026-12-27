export const SAMPLE_ARTICLE = `The Hidden Intelligence of Urban Trees

For many years, city trees were treated mainly as decorative objects. They were planted to make streets look pleasant, while their practical value received less attention. Recent research, however, suggests that trees form part of a complex urban system. They influence temperature, water movement, air quality and even the behaviour of people who live nearby.

One of their most important functions is cooling. Leaves intercept sunlight and release water vapour, reducing the temperature around them. This effect is especially valuable during heatwaves, when buildings and roads absorb heat during the day and release it slowly at night. A mature tree can therefore provide benefits that cannot be reproduced simply by placing a small plant beside a pavement.

The success of an urban tree depends on what happens below the ground as well as above it. Roots require water, oxygen and enough space to expand. In heavily built areas, soil is often compressed by construction work, while underground pipes limit the room available. A tree may appear healthy for several years before these hidden restrictions begin to affect its growth.

For this reason, some planners now view trees as long-term infrastructure rather than decoration. Selecting a species is only the beginning; cities must also protect the soil, manage rainwater and plan for decades of maintenance. The most effective programmes are those that consider the whole system instead of counting how many young trees have been planted.`

export const WORD_PATTERN = /[A-Za-z]+(?:['’-][A-Za-z]+)*/g

export function parseArticle(raw, manualTitle = '') {
  const normalizedRaw = raw.replace(/\r\n?/g, '\n').trim()
  const firstLineEnd = normalizedRaw.indexOf('\n')
  let title = manualTitle
  let bodyRaw = normalizedRaw
  if (!title && firstLineEnd !== -1) {
    const firstLine = normalizedRaw.slice(0, firstLineEnd).trim()
    if (looksLikeTitle(firstLine)) {
      title = firstLine
      bodyRaw = normalizedRaw.slice(firstLineEnd + 1).trim()
    }
  }
  const blocks = bodyRaw
    .split(/\n\s*\n+/)
    .map((part) => part.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean)
  const paragraphs = blocks.length ? blocks : [raw.replace(/\s+/g, ' ').trim()]
  return { title: title || '', paragraphs }
}

function looksLikeTitle(text) {
  const words = text.match(WORD_PATTERN) || []
  if (!words.length || words.length > 16 || text.length > 120) return false
  if (/[.!?;:]$/.test(text)) return false
  const titleCaseCount = words.filter((word) => /^[A-Z]/.test(word)).length
  return titleCaseCount / words.length >= 0.45 || text === text.toUpperCase()
}

// Punctuation ends a sentence only before whitespace or the end, so decimals stay whole.
const SENTENCE_END = /[.!?]+["'”’)\]]*(?=\s|$)/g
// These introduce what follows, so their period never ends a sentence.
const LEADING_ABBREVIATION = /(?:^|[^A-Za-z])(?:Mr|Mrs|Ms|Dr|Prof|St|Mt|vs|cf|e\.g|i\.e|[A-HJ-Z])\.$/

function isSentenceEnd(paragraph, match) {
  const rest = paragraph.slice(match.index + match[0].length).trimStart()
  if (!rest || !match[0].startsWith('.')) return true
  // Covers "etc. and", "U.S. economy" and similar mid-sentence periods.
  if (/^[a-z]/.test(rest)) return false
  const head = paragraph.slice(0, match.index + 1)
  if (/(?:^|[^A-Za-z])(?:No|Fig)\.$/.test(head) && /^\d/.test(rest)) return false
  return !LEADING_ABBREVIATION.test(head)
}

export function getSentenceContext(paragraph, start, end) {
  let left = 0
  for (const match of paragraph.matchAll(SENTENCE_END)) {
    if (!isSentenceEnd(paragraph, match)) continue
    const boundary = match.index + match[0].length
    if (boundary <= start) left = boundary
    else if (boundary >= end) return paragraph.slice(left, boundary).trim()
  }
  return paragraph.slice(left).trim()
}

export function selectionCacheKey(selection) {
  if (!selection) return ''
  return [
    selection.paragraphIndex,
    selection.start,
    selection.end,
    normalize(selection.text),
    normalize(selection.context || ''),
  ].join('|')
}

export function countWords(text) {
  return (text.match(WORD_PATTERN) || []).length
}

export function normalize(text) {
  return text
    .trim()
    .toLowerCase()
    .replace(/[“”".,!?;:()]/g, '')
    .replace(/\s+/g, ' ')
}
