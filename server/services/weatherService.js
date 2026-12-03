// [LIVE-ENGINE]: Zero-key live weather service powered by Open-Meteo Geocoding + Forecast APIs

const WEATHER_KEYWORDS =
  /\b(weather|mausam|temperature|temp|forecast|climate|humidity|rain|barish|sunny|wind|chilly|hot|cold|whether)\b/i

const STOP_WORDS = new Set([
  'today',
  'tonight',
  'tomorrow',
  'now',
  'currently',
  'right',
  'outside',
  'here',
  'there',
  'please',
  'aaj',
  'abhi',
  'kal',
  'ka',
  'ki',
  'ke',
  'mein',
  'me',
  'hai',
  'kaisa',
  'weather',
  'mausam',
  'forecast',
  'temperature',
  'temp',
  'jarvis',
  'the',
  'is',
  'what',
  'how',
  'tell',
  'check',
  'give',
  'live',
])

const WMO_CODES = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Foggy',
  48: 'Depositing rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  56: 'Light freezing drizzle',
  57: 'Dense freezing drizzle',
  61: 'Slight rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  66: 'Light freezing rain',
  67: 'Heavy freezing rain',
  71: 'Slight snow fall',
  73: 'Moderate snow fall',
  75: 'Heavy snow fall',
  77: 'Snow grains',
  80: 'Slight rain showers',
  81: 'Moderate rain showers',
  82: 'Violent rain showers',
  85: 'Slight snow showers',
  86: 'Heavy snow showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with slight hail',
  99: 'Thunderstorm with heavy hail',
}

export function detectWeatherRequest(message = '') {
  return WEATHER_KEYWORDS.test(message)
}

export function extractCityFromMessage(message = '') {
  const cleaned = message.replace(/[?!.,]/g, ' ').trim()

  // Match "in <City>", "at <City>", "for <City>", "of <City>"
  const prepMatch = cleaned.match(/\b(?:in|at|for|of)\s+([a-zA-Z\s]{2,32})/i)
  if (prepMatch?.[1]) {
    const words = prepMatch[1]
      .trim()
      .split(/\s+/)
      .filter((w) => !STOP_WORDS.has(w.toLowerCase()))
    if (words.length > 0) {
      return words.slice(0, 2).join(' ')
    }
  }

  // Match "<City> weather" / "<City> ka mausam"
  const prefixMatch = cleaned.match(/([a-zA-Z\s]{2,28})\s+(?:ka\s+)?(?:weather|mausam|temperature|forecast)/i)
  if (prefixMatch?.[1]) {
    const words = prefixMatch[1]
      .trim()
      .split(/\s+/)
      .filter((w) => !STOP_WORDS.has(w.toLowerCase()))
    if (words.length > 0) {
      return words.slice(-2).join(' ')
    }
  }

  return 'Pune'
}

async function geocodeCity(city) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`
  // [JARVIS-NET-FIX]: Increased timeout to 8000ms for dual-stack/mobile network resilience
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) })
  if (!res.ok) return null
  const data = await res.json()
  return data?.results?.[0] || null
}

export async function getLiveWeather(messageOrCity = 'Pune') {
  const candidateCity = messageOrCity.includes(' ')
    ? extractCityFromMessage(messageOrCity)
    : messageOrCity || 'Pune'

  let geo = await geocodeCity(candidateCity)
  if (!geo && candidateCity.toLowerCase() !== 'pune') {
    geo = await geocodeCity('Pune')
  }
  if (!geo) return null

  const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${geo.latitude}&longitude=${geo.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m`
  // [JARVIS-NET-FIX]: Increased timeout to 8000ms for dual-stack/mobile network resilience
  const res = await fetch(forecastUrl, { signal: AbortSignal.timeout(8000) })
  if (!res.ok) return null

  const data = await res.json()
  const current = data?.current
  if (!current) return null

  const condition = WMO_CODES[current.weather_code] || 'Current conditions'

  return {
    city: geo.name,
    country: geo.country || geo.admin1 || '',
    temperature: current.temperature_2m,
    feelsLike: current.apparent_temperature,
    humidity: current.relative_humidity_2m,
    windSpeed: current.wind_speed_10m,
    weatherCode: current.weather_code,
    condition,
    observedAt: current.time,
  }
}

export function buildWeatherCard(weather) {
  if (!weather) return null
  const locationLabel = weather.country ? `${weather.city}, ${weather.country}` : weather.city
  const tempRounded = Math.round(weather.temperature)
  const feelsRounded = Math.round(weather.feelsLike)

  return {
    id: `card-weather-${Date.now()}`,
    category: 'weather',
    tag: 'Weather',
    size: 'full',
    title: locationLabel,
    subtitle: `${weather.condition} • Feels like ${feelsRounded}°C`,
    metrics: `${tempRounded}°C • ${weather.humidity}% Humidity`,
    text: `Live telemetry for ${locationLabel}: ${weather.condition}, ${weather.temperature}°C (feels like ${weather.feelsLike}°C), Relative Humidity ${weather.humidity}%, Wind ${weather.windSpeed} km/h.`,
    url: 'https://open-meteo.com/',
    imageUrl: null,
  }
}
