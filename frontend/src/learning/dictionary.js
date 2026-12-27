import { normalize } from './articles.js'

const PHRASE_DICTIONARY = {
  'water hyacinth': '水葫芦；凤眼莲',
  'as well as': '以及；除……之外还……',
  'for this reason': '因此；出于这个原因',
  'rather than': '而不是',
  'as a result': '因此；结果是',
  'in contrast': '相比之下',
  'according to': '根据',
  'play a role': '发挥作用',
  'take into account': '将……考虑在内',
  'a wide range of': '广泛的；各种各样的',
  'be likely to': '很可能……',
  'depend on': '取决于；依靠',
  'instead of': '而不是；代替',
  'part of': '……的一部分',
  'even though': '尽管；即使',
  'in terms of': '在……方面',
}

const WORD_DICTIONARY = {
  absorb: ['/əbˈzɔːb/', 'v. 吸收；理解；使全神贯注'],
  affect: ['/əˈfekt/', 'v. 影响；使发生变化'],
  attention: ['/əˈtenʃn/', 'n. 注意；关注'],
  available: ['/əˈveɪləbl/', 'adj. 可获得的；可利用的'],
  behaviour: ['/bɪˈheɪvjə/', 'n. 行为；表现方式'],
  benefit: ['/ˈbenɪfɪt/', 'n. 益处；v. 使受益'],
  complex: ['/ˈkɒmpleks/', 'adj. 复杂的；n. 综合体'],
  compressed: ['/kəmˈprest/', 'adj. 被压缩的；压实的'],
  consider: ['/kənˈsɪdə/', 'v. 考虑；认为'],
  construction: ['/kənˈstrʌkʃn/', 'n. 建造；建筑工程'],
  decorative: ['/ˈdekərətɪv/', 'adj. 装饰性的'],
  depend: ['/dɪˈpend/', 'v. 取决于；依靠'],
  effective: ['/ɪˈfektɪv/', 'adj. 有效的；实际的'],
  especially: ['/ɪˈspeʃəli/', 'adv. 尤其；特别'],
  expand: ['/ɪkˈspænd/', 'v. 扩大；扩展'],
  function: ['/ˈfʌŋkʃn/', 'n. 功能；v. 运转'],
  heavily: ['/ˈhevɪli/', 'adv. 严重地；大量地'],
  hidden: ['/ˈhɪdn/', 'adj. 隐藏的；不易察觉的'],
  influence: ['/ˈɪnfluəns/', 'v./n. 影响'],
  infrastructure: ['/ˈɪnfrəstrʌktʃə/', 'n. 基础设施'],
  intercept: ['/ˌɪntəˈsept/', 'v. 拦截；阻止'],
  maintenance: ['/ˈmeɪntənəns/', 'n. 维护；保养'],
  mature: ['/məˈtʃʊə/', 'adj. 成熟的；充分发展的'],
  movement: ['/ˈmuːvmənt/', 'n. 移动；运动；活动'],
  oxygen: ['/ˈɒksɪdʒən/', 'n. 氧气'],
  practical: ['/ˈpræktɪkl/', 'adj. 实际的；实用的'],
  programme: ['/ˈprəʊɡræm/', 'n. 计划；项目；节目'],
  recent: ['/ˈriːsnt/', 'adj. 最近的；近来的'],
  reducing: ['/rɪˈdjuːsɪŋ/', 'v. 减少；降低（reduce 的现在分词）'],
  release: ['/rɪˈliːs/', 'v. 释放；公布；n. 释放'],
  require: ['/rɪˈkwaɪə/', 'v. 需要；要求'],
  research: ['/rɪˈsɜːtʃ/', 'n./v. 研究；调查'],
  restriction: ['/rɪˈstrɪkʃn/', 'n. 限制；约束'],
  select: ['/sɪˈlekt/', 'v. 选择；挑选'],
  species: ['/ˈspiːʃiːz/', 'n. 物种；种类（单复数同形）'],
  suggest: ['/səˈdʒest/', 'v. 表明；建议；暗示'],
  system: ['/ˈsɪstəm/', 'n. 系统；体系'],
  temperature: ['/ˈtemprətʃə/', 'n. 温度；体温'],
  vapour: ['/ˈveɪpə/', 'n. 蒸气'],
  valuable: ['/ˈvæljuəbl/', 'adj. 有价值的；宝贵的'],
  water: ['/ˈwɔːtə/', 'n. 水；v. 浇水'],
  whole: ['/həʊl/', 'adj. 整个的；n. 整体'],
  hyacinth: ['/ˈhaɪəsɪnθ/', 'n. 风信子'],
}

export function getDictionaryEntry(text) {
  const key = normalize(text)
  if (Object.hasOwn(PHRASE_DICTIONARY, key)) {
    return { meaning: PHRASE_DICTIONARY[key], phonetic: '固定搭配' }
  }

  const word = Object.hasOwn(WORD_DICTIONARY, key) ? key : simpleLemma(key)
  if (!Object.hasOwn(WORD_DICTIONARY, word)) return null
  const [phonetic, meaning] = WORD_DICTIONARY[word]
  return { phonetic, meaning }
}

function simpleLemma(word) {
  if (word.endsWith('ies') && word.length > 4) return `${word.slice(0, -3)}y`
  const suffix = word.match(/(?:ing|ed)$/)
  if (suffix && suffix.index > 2) {
    const stem = word.slice(0, suffix.index)
    return Object.hasOwn(WORD_DICTIONARY, stem) ? stem : `${stem}e`
  }
  if (word.endsWith('s') && word.length > 3) return word.slice(0, -1)
  return word
}
