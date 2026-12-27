import test from 'node:test'
import assert from 'node:assert/strict'
import { getSentenceContext } from '../src/learning/articles.js'

const contextOf = (paragraph, selection) => {
  const start = paragraph.indexOf(selection)
  return getSentenceContext(paragraph, start, start + selection.length)
}

test('keeps decimals and abbreviations inside their sentence', () => {
  for (const [sentence, word] of [
    ['Prices rose 3.5 percent in cities.', 'percent'],
    ['Many trees, e.g. oaks, cool streets.', 'oaks'],
    ['Dr. Smith studied soil.', 'soil'],
    ['J. K. Rowling wrote it.', 'wrote'],
    ['The U.S. economy grew.', 'grew'],
    ['See Fig. 2 for the roots.', 'roots'],
  ]) {
    assert.equal(contextOf('First one. ' + sentence + ' Last one.', word), sentence)
  }
})

test('splits ordinary sentence endings', () => {
  const paragraph = 'He said no. "Why not?" Roots need water, soil, etc. They expand!'
  assert.equal(contextOf(paragraph, 'said'), 'He said no.')
  assert.equal(contextOf(paragraph, 'Why'), '"Why not?"')
  assert.equal(contextOf(paragraph, 'water'), 'Roots need water, soil, etc.')
  assert.equal(contextOf(paragraph, 'expand'), 'They expand!')
})

test('covers the whole selection, including its period or a second sentence', () => {
  assert.equal(contextOf('Trees cool. Roots spread.', 'Trees cool.'), 'Trees cool.')
  assert.equal(contextOf('Trees cool. Roots spread. End.', 'cool. Roots'), 'Trees cool. Roots spread.')
  assert.equal(contextOf('no punctuation here', 'punctuation'), 'no punctuation here')
})
