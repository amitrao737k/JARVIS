// [LIVE-ENGINE]: Server-side live web search pipeline (Tavily API when configured, zero-key DuckDuckGo HTML + Wikipedia OpenSearch default)

const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

const WEB_SEARCH_TRIGGERS =
  /\b(news|latest|today|yesterday|this week|this month|this year|2025|2026|current|live|price|cost|stock|bitcoin|crypto|score|match|won|winner|release|released|launched|update|version|who is|who was|what happened|what is happening|search|find|lookup|look up|trending|headline|headlines|president|prime minister|ceo|election|result|box office|recommend|movies)\b/i

export function detectWebSearchRequest(message = '') {
  const trimmed = message.trim()
  if (!trimmed || trimmed.length < 4) return false
  return WEB_SEARCH_TRIGGERS.test(trimmed)
}

function decodeHtmlEntities(str = '') {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

// [CARD-READER]: Extract clean domain name for source attribution pills in card reader modals
function extractDomain(rawUrl = '') {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./i, '')
  } catch {
    return ''
  }
}

function normalizeSearchResults(results = []) {
  return results.slice(0, 5).map((r) => ({
    ...r,
    sourceDomain: r.sourceDomain || extractDomain(r.url),
  }))
}

function unwrapDuckDuckGoUrl(rawHref = '') {
  const href = rawHref.trim()
  if (!href) return ''
  try {
    const normalized = href.startsWith('//') ? `https:${href}` : href
    const parsed = new URL(normalized, 'https://html.duckduckgo.com')
    const uddg = parsed.searchParams.get('uddg')
    if (uddg && uddg.startsWith('http')) {
      return uddg
    }
    return normalized.startsWith('http') ? normalized : ''
  } catch {
    return href.startsWith('http') ? href : ''
  }
}

async function searchWithTavily(query) {
  const apiKey = process.env.TAVILY_API_KEY
  if (!apiKey) return null

  const res = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: apiKey,
      query,
      max_results: 5,
      include_answer: true,
      include_images: true,
    }),
    // [JARVIS-NET-FIX]: 8000ms timeout prevents premature aborts on higher-latency networks
    signal: AbortSignal.timeout(8000),
  })

  if (!res.ok) return null
  const data = await res.json()
  const results = (Array.isArray(data?.results) ? data.results : [])
    .slice(0, 5)
    .map((r) => ({
      title: String(r.title || '').trim(),
      url: String(r.url || '').trim(),
      snippet: String(r.content || r.snippet || '').trim(),
    }))
    .filter((r) => r.title && r.url)

  const images = Array.isArray(data?.images)
    ? data.images.filter((img) => typeof img === 'string' && img.startsWith('http')).slice(0, 4)
    : []

  return {
    provider: 'tavily',
    answer: typeof data?.answer === 'string' ? data.answer.trim() : '',
    results,
    images,
  }
}

async function searchDuckDuckGoHtml(query) {
  const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`
  const res = await fetch(url, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'text/html,application/xhtml+xml',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    // [JARVIS-NET-FIX]: 8000ms timeout prevents premature aborts on higher-latency networks
    signal: AbortSignal.timeout(8000),
  })

  if (!res.ok) return []
  const html = await res.text()

  const results = []
  // Match DuckDuckGo HTML result blocks: link + snippet
  const blockRegex =
    /<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?(?:<a[^>]*class="[^"]*result__snippet[^"]*"[^>]*>|<div[^>]*class="[^"]*result__snippet[^"]*"[^>]*>)([\s\S]*?)(?:<\/a>|<\/div>)/gi

  let match
  while ((match = blockRegex.exec(html)) !== null && results.length < 5) {
    const cleanUrl = unwrapDuckDuckGoUrl(decodeHtmlEntities(match[1]))
    const title = decodeHtmlEntities(match[2])
    const snippet = decodeHtmlEntities(match[3])

    if (title && cleanUrl && !cleanUrl.includes('duckduckgo.com/y.js')) {
      results.push({ title, url: cleanUrl, snippet })
    }
  }

  return results
}

async function searchWikipediaOpenSearch(query) {
  try {
    const url = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=3&namespace=0&format=json`
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'JARVIS-Assistant/1.0 (https://github.com/jarvis-ai; contact@jarvis.local)',
        Accept: 'application/json',
      },
      // [JARVIS-NET-FIX]: 8000ms timeout prevents premature aborts on higher-latency networks
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) return []
    const data = await res.json()
    const titles = Array.isArray(data?.[1]) ? data[1] : []
    const descriptions = Array.isArray(data?.[2]) ? data[2] : []
    const urls = Array.isArray(data?.[3]) ? data[3] : []

    return titles
      .map((title, idx) => ({
        title: String(title || '').trim(),
        url: String(urls[idx] || '').trim(),
        snippet: String(descriptions[idx] || '').trim(),
      }))
      .filter((item) => item.title && item.url)
  } catch {
    return []
  }
}

export async function searchLiveWeb(query) {
  if (!query || typeof query !== 'string' || !query.trim()) {
    return { provider: 'none', answer: '', results: [], images: [] }
  }

  const trimmedQuery = query.trim()

  // 1. Optional Tavily Search API when TAVILY_API_KEY is configured
  if (process.env.TAVILY_API_KEY) {
    try {
      const tavily = await searchWithTavily(trimmedQuery)
      if (tavily && tavily.results.length > 0) {
        return {
          ...tavily,
          results: normalizeSearchResults(tavily.results),
        }
      }
    } catch (err) {
      console.warn('Tavily search failed, falling back to DuckDuckGo:', err?.cause?.code || err?.cause?.message || err.message)
    }
  }

  // 2. Zero-key DuckDuckGo HTML + Wikipedia OpenSearch fallback
  let results = []
  try {
    results = await searchDuckDuckGoHtml(trimmedQuery)
  } catch (err) {
    console.warn('DuckDuckGo HTML search failed:', err?.cause?.code || err?.cause?.message || err.message)
  }

  if (results.length < 3) {
    const wikiResults = await searchWikipediaOpenSearch(trimmedQuery)
    const existingUrls = new Set(results.map((r) => r.url))
    for (const wiki of wikiResults) {
      if (!existingUrls.has(wiki.url) && results.length < 5) {
        results.push(wiki)
      }
    }
  }

  return {
    provider: results.length > 0 ? 'duckduckgo-wikipedia' : 'none',
    answer: '',
    results: normalizeSearchResults(results),
    images: [],
  }
}
