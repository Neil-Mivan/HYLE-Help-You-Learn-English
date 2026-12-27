import { computed, reactive, watch } from 'vue'
import { normalizeReviewState } from './learning/review.js'

export {
  SAMPLE_ARTICLE,
  countWords,
  getSentenceContext,
  normalize,
  parseArticle,
  selectionCacheKey,
} from './learning/articles.js'
export { getDictionaryEntry } from './learning/dictionary.js'
export {
  formatDate,
  isVocabularyMastered,
  normalizeReviewState,
  updateVocabularySchedule,
  vocabularyReviewLabel,
} from './learning/review.js'

const STORAGE_KEY = 'clear-reading-state-v1'
export const ARTICLE_FONT_KEY = 'clear-reading-font-size'
export const SIDEBAR_KEY = 'clear-reading-sidebar-hidden'
export const INSPECTOR_KEY = 'clear-reading-inspector-hidden'
export const PERSONAL_API_KEY_LOCAL = 'clear-reading-personal-api-key'
export const PERSONAL_API_KEY_SESSION = 'clear-reading-session-api-key'

export function createEmptyState() {
  return { articles: [], currentArticleId: null, vocabulary: [], createdAt: new Date().toISOString() }
}

function loadState() {
  let stored
  try {
    stored = JSON.parse(localStorage.getItem(STORAGE_KEY))
  } catch {
    return createEmptyState()
  }
  if (!Array.isArray(stored?.articles)) return createEmptyState()

  // Older records can predate the vocabulary list or its review schedule.
  stored.vocabulary = Array.isArray(stored.vocabulary)
    ? stored.vocabulary.filter((item) => typeof item?.text === 'string' && item.text.trim())
    : []
  for (const item of stored.vocabulary) {
    item.review = normalizeReviewState(item.review, item.createdAt)
  }
  return stored
}

export const state = reactive(loadState())
export const article = computed(() => state.articles.find((a) => a.id === state.currentArticleId))
if (!article.value && state.articles.length) state.currentArticleId = state.articles[0].id

export function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

watch(state, persist, { deep: true })

export function createArticle(raw, parsed, model = '') {
  const now = new Date().toISOString()
  const item = {
    id: crypto.randomUUID(),
    raw,
    title: parsed.title,
    hasTitle: Boolean(parsed.title),
    paragraphs: parsed.paragraphs,
    sectionHeadings: parsed.sectionHeadings || [],
    structureSource: model ? 'qwen' : 'local',
    structureModel: model,
    translations: {},
    highlights: [],
    notes: [],
    aiExplanations: {},
    sentenceAnalyses: {},
    createdAt: now,
    lastReadAt: now,
  }
  state.articles.unshift(item)
  return item.id
}
