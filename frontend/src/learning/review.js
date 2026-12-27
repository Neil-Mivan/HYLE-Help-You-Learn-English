const dateFormat = new Intl.DateTimeFormat('zh-CN', { month: 'short', day: 'numeric' })

export function formatDate(value) {
  return value ? dateFormat.format(new Date(value)) : ''
}

function nonNegative(value) {
  return Number.isFinite(value) ? Math.max(0, value) : 0
}

export function normalizeReviewState(review, createdAt) {
  const dueAt =
    review?.dueAt && !Number.isNaN(new Date(review.dueAt).getTime())
      ? review.dueAt
      : createdAt || new Date().toISOString()
  return {
    dueAt,
    intervalDays: nonNegative(review?.intervalDays),
    easeFactor: Number.isFinite(review?.easeFactor)
      ? Math.min(3, Math.max(1.3, review.easeFactor))
      : 2.3,
    repetitions: nonNegative(review?.repetitions),
    lapses: nonNegative(review?.lapses),
    lastReviewedAt: review?.lastReviewedAt || null,
    lastRating: review?.lastRating || null,
  }
}

export function isVocabularyMastered(item) {
  return (item.review?.repetitions || 0) >= 3 && (item.review?.intervalDays || 0) >= 7
}

export function updateVocabularySchedule(item, rating) {
  let { intervalDays, easeFactor, repetitions, lapses } = normalizeReviewState(item.review, item.createdAt)
  const now = new Date()

  if (rating === 'again') {
    intervalDays = 10 / (24 * 60)
    easeFactor = Math.max(1.3, easeFactor - 0.2)
    repetitions = 0
    lapses += 1
  } else if (rating === 'hard') {
    intervalDays = repetitions === 0 ? 1 : Math.max(1, Math.round(Math.max(1, intervalDays) * 1.4))
    easeFactor = Math.max(1.3, easeFactor - 0.08)
    repetitions += 1
  } else {
    intervalDays =
      repetitions === 0 ? 1 : repetitions === 1 ? 3 : Math.max(4, Math.round(intervalDays * easeFactor))
    easeFactor = Math.min(3, easeFactor + 0.05)
    repetitions += 1
  }
  item.review = {
    dueAt: new Date(now.getTime() + intervalDays * 86_400_000).toISOString(),
    intervalDays,
    easeFactor,
    repetitions,
    lapses,
    lastReviewedAt: now.toISOString(),
    lastRating: rating,
  }
}

export function vocabularyReviewLabel(item) {
  const review = item.review || normalizeReviewState(null, item.createdAt)
  if (new Date(review.dueAt).getTime() <= Date.now()) return '今日待复习'
  if (isVocabularyMastered(item)) return `已掌握 · ${formatDate(review.dueAt)}再看`
  return `下次 ${formatDate(review.dueAt)}`
}
