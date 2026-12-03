// [LIVE-ENGINE]: Automatic real image enrichment pipeline for every generated card (TMDB + Wikipedia + Openverse + optional Pixabay)
// [CARD-READER]: Enriches every card with full Wikipedia/Gemini multi-paragraph article, 3-4 live web search sources, and Google Search URL
import { searchLiveWeb } from './webSearchService.js'

const USER_AGENT = 'JARVIS-Assistant/1.0 (https://github.com/jarvis-ai; contact@jarvis.local)'

function isCinemaCard(card) {
  const hay = `${card?.category || ''} ${card?.tag || ''}`.toLowerCase()
  return /(movie|cinema|tv|film|series|show)/.test(hay)
}

function cleanQuery(text = '') {
  return text
    .replace(/[^\w\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function extractDomain(rawUrl = '') {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./i, '')
  } catch {
    return ''
  }
}

// 1. TMDB enrichment for Cinema / Movie / TV cards
async function fetchTmdbMedia(title) {
  const apiKey = process.env.TMDB_API_KEY
  if (!apiKey || !title) return null

  try {
    const url = `https://api.themoviedb.org/3/search/multi?api_key=${encodeURIComponent(apiKey)}&query=${encodeURIComponent(title)}`
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) })
    if (!res.ok) return null

    const data = await res.json()
    const results = Array.isArray(data?.results) ? data.results : []
    const item =
      results.find((r) => (r.media_type === 'movie' || r.media_type === 'tv') && (r.poster_path || r.backdrop_path)) ||
      results.find((r) => r.poster_path || r.backdrop_path)

    if (!item) return null

    const posterUrl = item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : null
    const backdropUrl = item.backdrop_path ? `https://image.tmdb.org/t/p/w780${item.backdrop_path}` : null
    const rating =
      typeof item.vote_average === 'number' && item.vote_average > 0
        ? Number(item.vote_average.toFixed(1))
        : null
    const rawDate = item.release_date || item.first_air_date || ''
    const releaseYear = rawDate ? rawDate.slice(0, 4) : null
    const overview = typeof item.overview === 'string' ? item.overview.trim() : ''

    return {
      imageUrl: posterUrl || backdropUrl,
      backdropUrl,
      rating,
      releaseYear,
      overview,
    }
  } catch {
    return null
  }
}

async function fetchWikipediaRestSummary(pageTitle) {
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(pageTitle)}`
  const res = await fetch(url, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) return null

  const data = await res.json()
  if (!data || data.type === 'disambiguation') return null

  return {
    title: data.title || pageTitle,
    description: typeof data.description === 'string' ? data.description.trim() : '',
    extract: typeof data.extract === 'string' ? data.extract.trim() : '',
    pageUrl: data?.content_urls?.desktop?.page || null,
    imageUrl: data?.originalimage?.source || data?.thumbnail?.source || null,
  }
}

// 2. [CARD-READER]: Zero-key Wikipedia REST Summary API (returns both full article extract & verified image, with OpenSearch fallback)
async function fetchWikipediaSummary(topic) {
  if (!topic) return null
  const normalizedTopic = cleanQuery(topic)
  if (!normalizedTopic) return null

  try {
    const direct = await fetchWikipediaRestSummary(normalizedTopic)
    if (direct && (direct.extract || direct.imageUrl)) {
      return direct
    }

    // Resolve canonical Wikipedia page title via OpenSearch if direct slug missed or was disambiguated
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(normalizedTopic)}&limit=1&namespace=0&format=json`
    const searchRes = await fetch(searchUrl, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    })
    if (!searchRes.ok) return direct

    const searchData = await searchRes.json()
    const canonicalTitle = Array.isArray(searchData?.[1]) ? searchData[1][0] : null
    if (!canonicalTitle) return direct

    return (await fetchWikipediaRestSummary(canonicalTitle)) || direct
  } catch {
    return null
  }
}

// 3. Zero-key Openverse Image Search API
async function fetchOpenverseImage(query) {
  const cleaned = cleanQuery(query)
  if (!cleaned) return null

  try {
    const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(cleaned)}&page_size=1`
    const res = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) return null

    const data = await res.json()
    const first = data?.results?.[0]
    return first?.url || first?.thumbnail || null
  } catch {
    return null
  }
}

// 4. Optional Pixabay Photography API (only if PIXABAY_API_KEY is configured)
async function fetchPixabayImage(query) {
  const apiKey = process.env.PIXABAY_API_KEY
  const cleaned = cleanQuery(query)
  if (!apiKey || !cleaned) return null

  try {
    const url = `https://pixabay.com/api/?key=${encodeURIComponent(apiKey)}&q=${encodeURIComponent(cleaned)}&image_type=photo&per_page=3`
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) })
    if (!res.ok) return null

    const data = await res.json()
    return data?.hits?.[0]?.webformatURL || null
  } catch {
    return null
  }
}

// [CARD-READER]: Collect 3-4 verified live search sources with sourceDomain metadata for the modal reader
function buildCardSources(card, wikiData, topicSearch, fallbackWebResults = []) {
  const collected = []
  const seenUrls = new Set()

  const addSource = (item) => {
    if (!item?.url || typeof item.url !== 'string' || !item.url.startsWith('http')) return
    const cleanUrl = item.url.trim()
    if (seenUrls.has(cleanUrl)) return
    seenUrls.add(cleanUrl)
    collected.push({
      title: String(item.title || card.title || 'Web Source').trim(),
      url: cleanUrl,
      snippet: String(item.snippet || '').trim(),
      sourceDomain: item.sourceDomain || extractDomain(cleanUrl),
    })
  }

  if (card?.url) {
    addSource({
      title: card.title || 'Primary Reference',
      url: card.url,
      snippet: card.text || card.subtitle || '',
    })
  }

  const primaryResults = Array.isArray(topicSearch?.results) ? topicSearch.results : []
  primaryResults.forEach(addSource)

  if (collected.length < 3 && wikiData?.pageUrl) {
    addSource({
      title: `${wikiData.title || card.title} — Wikipedia`,
      url: wikiData.pageUrl,
      snippet: wikiData.description || wikiData.extract?.slice(0, 180) || '',
    })
  }

  if (collected.length < 3 && Array.isArray(fallbackWebResults)) {
    fallbackWebResults.forEach(addSource)
  }

  return collected.slice(0, 4)
}

// [CARD-READER]: Assemble a rich 2-3 paragraph overview combining Gemini telemetry, Wikipedia extract, TMDB overview, and live search highlights
function buildRichArticle(card, wikiData, tmdbData, sources = []) {
  const paragraphs = []
  const pushUniqueParagraph = (rawText) => {
    const clean = typeof rawText === 'string' ? rawText.trim() : ''
    if (!clean) return
    const normalizedNew = clean.toLowerCase().slice(0, 90)
    const alreadyPresent = paragraphs.some((p) => {
      const normalizedExisting = p.toLowerCase().slice(0, 90)
      return normalizedExisting === normalizedNew || p.toLowerCase().includes(clean.toLowerCase())
    })
    if (!alreadyPresent) {
      paragraphs.push(clean)
    }
  }

  // Paragraph 1: Gemini structured briefing
  pushUniqueParagraph(card.text)

  // Paragraph 2: Full Wikipedia summary extract (or TMDB synopsis for cinema cards without Wiki extract)
  if (wikiData?.extract) {
    pushUniqueParagraph(wikiData.extract)
  } else if (tmdbData?.overview) {
    pushUniqueParagraph(tmdbData.overview)
  }

  // Paragraph 3: Structured telemetry metadata + top live web search context
  const detailFragments = []
  if (card.subtitle) detailFragments.push(card.subtitle)
  if (card.metrics) detailFragments.push(`Key Telemetry: ${card.metrics}`)
  if (wikiData?.description && !wikiData.extract?.toLowerCase().includes(wikiData.description.toLowerCase())) {
    detailFragments.push(`Classification: ${wikiData.description}`)
  }

  const extraSnippets = sources
    .map((s) => s.snippet)
    .filter((s) => s && s.length > 30)
    .slice(0, 2)

  if (extraSnippets.length > 0) {
    detailFragments.push(extraSnippets.join(' '))
  }

  if (paragraphs.length < 2 || detailFragments.length > 0) {
    pushUniqueParagraph(detailFragments.join(' • '))
  }

  return paragraphs.slice(0, 3).join('\n\n') || card.text || ''
}

async function enrichSingleCard(card, context = {}) {
  if (!card) return card

  // [JARVIS-V2-AGENT]: Preserve local device_action execution cards directly without external image or web scraping
  if (card.category === 'device_action') {
    return {
      ...card,
      article: card.article || card.text || '',
    }
  }

  const titleQuery = (card.title || '').split(',')[0].trim()
  const searchQuery =
    card.category === 'weather'
      ? `${titleQuery} skyline weather`
      : titleQuery || card.tag || 'technology'
  const topicSearchQuery = titleQuery || card.subtitle || card.tag || 'overview'
  const googleSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(card.title || searchQuery)}`

  // [CARD-READER]: Fetch TMDB (if cinema), Wikipedia summary/extract, and 3-4 topic web sources in parallel
  const [tmdb, wikiData, topicSearch] = await Promise.all([
    isCinemaCard(card) ? fetchTmdbMedia(card.title) : Promise.resolve(null),
    fetchWikipediaSummary(titleQuery),
    searchLiveWeb(topicSearchQuery).catch(() => null),
  ])

  let imageUrl = card.imageUrl && card.imageUrl.startsWith('http') ? card.imageUrl : null
  let backdropUrl = card.backdropUrl || null
  let rating = card.rating ?? null
  let releaseYear = card.releaseYear ?? null
  let metrics = card.metrics || ''

  if (tmdb) {
    if (!imageUrl && tmdb.imageUrl) imageUrl = tmdb.imageUrl
    if (!backdropUrl && tmdb.backdropUrl) backdropUrl = tmdb.backdropUrl
    if (rating == null && tmdb.rating != null) rating = tmdb.rating
    if (!releaseYear && tmdb.releaseYear) releaseYear = tmdb.releaseYear
    if (!metrics) {
      metrics = [tmdb.rating ? `★ ${tmdb.rating}` : null, tmdb.releaseYear].filter(Boolean).join(' • ')
    }
  }

  if (!imageUrl && wikiData?.imageUrl) {
    imageUrl = wikiData.imageUrl
  }
  if (!imageUrl) {
    imageUrl = await fetchOpenverseImage(searchQuery)
  }
  if (!imageUrl) {
    imageUrl = await fetchPixabayImage(searchQuery)
  }
  if (!imageUrl && card.category && card.category !== 'general') {
    imageUrl = await fetchOpenverseImage(card.category)
  }

  const sources = buildCardSources(card, wikiData, topicSearch, context?.liveWeb?.results)
  const article = buildRichArticle(card, wikiData, tmdb, sources)

  return {
    ...card,
    imageUrl: imageUrl || null,
    backdropUrl,
    rating,
    releaseYear,
    metrics,
    article,
    sources,
    googleSearchUrl,
  }
}

export async function enrichCardsWithImages(cards = [], context = {}) {
  if (!Array.isArray(cards) || cards.length === 0) return []
  return Promise.all(cards.map((card) => enrichSingleCard(card, context)))
}
