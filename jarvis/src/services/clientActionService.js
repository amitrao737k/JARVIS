// [JARVIS-V2-FINAL]: Universal Cross-Device Browser Actions (works on desktop browsers, phones & deployed Vercel URLs when local Mac daemon is unavailable)
// [JARVIS-V2-FINAL-DEPLOY]: Adds live /api/health macHost detection + deep-link web launchers (Spotify, YouTube, Maps, Gmail, WhatsApp Web, mailto:)
import { apiUrl } from './apiClient';

export async function fetchHostCapabilities() {
  try {
    const res = await fetch(apiUrl('/api/health'));
    if (!res.ok) return { ok: false, macHost: false };
    const data = await res.json();
    return {
      ok: Boolean(data?.ok),
      macHost: Boolean(data?.macHost),
      platform: data?.platform || 'remote',
      version: data?.version || '2.0.0',
    };
  } catch {
    return { ok: false, macHost: false };
  }
}

export function copyToClipboard(text = '') {
  if (typeof navigator === 'undefined' || !navigator.clipboard || !text) {
    return Promise.resolve(false);
  }
  return navigator.clipboard
    .writeText(String(text))
    .then(() => true)
    .catch(() => false);
}

export function downloadTextFile({ filename = 'jarvis-output.txt', content = '', mimeType = 'text/plain;charset=utf-8' } = {}) {
  if (typeof document === 'undefined') return false;
  const blob = new Blob([String(content)], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export async function downloadCodeOrNote({ filename = 'snippet.md', content = '', copyToo = true } = {}) {
  const downloaded = downloadTextFile({ filename, content });
  const copied = copyToo ? await copyToClipboard(content) : false;
  return {
    ok: downloaded || copied,
    downloaded,
    copied,
    filename,
    summary: `Downloaded ${filename}${copied ? ' and copied to clipboard' : ''}.`,
  };
}

function toIcsUtcTimestamp(date) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

export function buildGoogleCalendarUrl({
  title = 'JARVIS Event',
  details = '',
  startOffsetMinutes = 30,
  durationMinutes = 60,
} = {}) {
  const start = new Date(Date.now() + Math.max(0, startOffsetMinutes) * 60000);
  const end = new Date(start.getTime() + Math.max(5, durationMinutes) * 60000);
  const dates = `${toIcsUtcTimestamp(start)}/${toIcsUtcTimestamp(end)}`;
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
    title
  )}&dates=${encodeURIComponent(dates)}&details=${encodeURIComponent(details || '')}`;
}

export function downloadCalendarIcs({
  title = 'JARVIS Event',
  details = '',
  startOffsetMinutes = 30,
  durationMinutes = 60,
} = {}) {
  const start = new Date(Date.now() + Math.max(0, startOffsetMinutes) * 60000);
  const end = new Date(start.getTime() + Math.max(5, durationMinutes) * 60000);
  const uid = `jarvis-${Date.now()}@jarvis.spatial`;
  const cleanTitle = String(title).replace(/[\r\n]/g, ' ').trim();
  const cleanDetails = String(details || '').replace(/[\r\n]/g, '\\n').trim();

  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//JARVIS Spatial AI//EN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${toIcsUtcTimestamp(new Date())}`,
    `DTSTART:${toIcsUtcTimestamp(start)}`,
    `DTEND:${toIcsUtcTimestamp(end)}`,
    `SUMMARY:${cleanTitle}`,
    cleanDetails ? `DESCRIPTION:${cleanDetails}` : null,
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .filter(Boolean)
    .join('\r\n');

  const slug = cleanTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'jarvis-event';

  downloadTextFile({
    filename: `${slug}.ics`,
    content: icsContent,
    mimeType: 'text/calendar;charset=utf-8',
  });

  return {
    ok: true,
    filename: `${slug}.ics`,
    googleCalendarUrl: buildGoogleCalendarUrl({ title: cleanTitle, details, startOffsetMinutes, durationMinutes }),
    summary: `Downloaded ${slug}.ics calendar invite.`,
  };
}

export async function shareContent({ title = 'JARVIS Intelligence', text = '', url = '' } = {}) {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text, url: url || undefined });
      return { ok: true, method: 'native_share', summary: 'Shared via system share sheet.' };
    } catch {
      // User dismissed or share unavailable; fall back cleanly to clipboard copy
    }
  }
  const payload = [title, text, url].filter(Boolean).join('\n\n');
  const copied = await copyToClipboard(payload);
  return {
    ok: copied,
    method: 'clipboard_fallback',
    summary: copied ? 'Copied share payload to clipboard.' : 'Share sheet unavailable.',
  };
}

export async function getClientDeviceTelemetry() {
  let batteryInfo = 'Battery telemetry unavailable';
  if (typeof navigator !== 'undefined' && typeof navigator.getBattery === 'function') {
    try {
      const bat = await navigator.getBattery();
      const pct = Math.round((bat.level ?? 0) * 100);
      batteryInfo = `${pct}% (${bat.charging ? 'Charging' : 'On Battery'})`;
    } catch {
      batteryInfo = 'Battery API restricted';
    }
  }

  const conn = typeof navigator !== 'undefined' ? navigator.connection || navigator.mozConnection : null;
  const networkInfo = conn
    ? `${conn.effectiveType || 'unknown'}${conn.downlink ? ` • ${conn.downlink} Mbps` : ''}`
    : typeof navigator !== 'undefined' && navigator.onLine
    ? 'Online'
    : 'Offline';

  const platform =
    (typeof navigator !== 'undefined' &&
      (navigator.userAgentData?.platform || navigator.platform)) ||
    'Browser Client';
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 'N/A' : 'N/A';
  const viewport =
    typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'N/A';

  const telemetryBlock = [
    `Platform: ${platform}`,
    `Logical Cores: ${cores}`,
    `Battery: ${batteryInfo}`,
    `Network: ${networkInfo}`,
    `Viewport: ${viewport}`,
  ].join('\n');

  return {
    ok: true,
    platform,
    cores,
    batteryInfo,
    networkInfo,
    viewport,
    telemetryBlock,
    summary: `Client device ready on ${platform} (${networkInfo}, ${batteryInfo}).`,
  };
}

export function openWebDeepLink(url = '') {
  if (typeof window === 'undefined' || !url) return false;
  if (!/^https?:\/\//i.test(url) && !/^mailto:/i.test(url)) return false;
  window.open(url, '_blank', 'noopener,noreferrer');
  return true;
}

// Match universal browser-native actions when running on non-Mac devices or remote Vercel visitors
export async function tryUniversalBrowserAction(rawText = '', { macHostAvailable = true } = {}) {
  const text = String(rawText || '').trim();
  if (!text) return null;

  // Always handle client-side battery/browser telemetry fast path
  if (
    /\b(?:battery|client\s+telemetry|browser\s+telemetry|my\s+battery)\b/i.test(text) ||
    (!macHostAvailable && /\b(?:system\s+status|device\s+status|telemetry)\b/i.test(text))
  ) {
    const telemetry = await getClientDeviceTelemetry();
    return {
      reply: telemetry.summary,
      card: {
        id: `card-client-${Date.now()}`,
        category: 'client_action',
        tag: 'UNIVERSAL TELEMETRY',
        size: 'full',
        executionMode: 'CLIENT BROWSER',
        title: `${telemetry.platform} Diagnostics`,
        subtitle: telemetry.networkInfo,
        text: telemetry.summary,
        metrics: telemetry.batteryInfo,
        codePreview: telemetry.telemetryBlock,
        language: 'text',
      },
    };
  }

  // Remaining deep links trigger automatically on non-Mac / remote Vercel clients (avoid overriding local macOS native handlers)
  if (macHostAvailable) return null;
  if (/\?$/.test(text) || /^(?:how|why|what|explain|kya|kaise)\b/i.test(text)) return null;

  const spotifyQuery = text.match(/^(?:please\s+)?(?:play|search|open)\s+(?:the\s+)?(?:song\s+)?(.+?)\s+(?:on|in)\s+spotify\s*[.!?]*$/i);
  if (spotifyQuery?.[1] || /^(?:please\s+)?open\s+spotify\s*[.!?]*$/i.test(text)) {
    const q = spotifyQuery?.[1]?.trim() || '';
    const url = q
      ? `https://open.spotify.com/search/${encodeURIComponent(q)}`
      : 'https://open.spotify.com/';
    openWebDeepLink(url);
    return {
      reply: q ? `Opening Spotify Web search for "${q}".` : 'Opening Spotify Web.',
      card: {
        id: `card-client-spotify-${Date.now()}`,
        category: 'client_action',
        tag: 'SPOTIFY WEB',
        size: 'full',
        executionMode: 'CLIENT BROWSER',
        title: q ? `Spotify Web: ${q}` : 'Spotify Web Player',
        subtitle: 'open.spotify.com',
        text: q ? `Launched Spotify Web search for **${q}**.` : 'Launched Spotify Web Player in your browser.',
        metrics: 'WEB LINK',
        url,
      },
    };
  }

  const ytMatch = text.match(/^(?:please\s+)?(?:play|search|watch|open)\s+(.+?)\s+(?:on|in)\s+youtube\s*[.!?]*$/i);
  if (ytMatch?.[1] || /^(?:please\s+)?open\s+youtube\s*[.!?]*$/i.test(text)) {
    const q = ytMatch?.[1]?.trim() || '';
    const url = q
      ? `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`
      : 'https://www.youtube.com/';
    openWebDeepLink(url);
    return {
      reply: q ? `Opening YouTube results for "${q}".` : 'Opening YouTube.',
      card: {
        id: `card-client-yt-${Date.now()}`,
        category: 'client_action',
        tag: 'YOUTUBE WEB',
        size: 'full',
        executionMode: 'CLIENT BROWSER',
        title: q ? `YouTube: ${q}` : 'YouTube',
        subtitle: 'youtube.com',
        text: q ? `Searching YouTube for **${q}**.` : 'Opened YouTube in a new browser tab.',
        metrics: 'WEB LINK',
        url,
      },
    };
  }

  const mapsMatch = text.match(/^(?:please\s+)?(?:maps|directions\s+to|find\s+on\s+maps|open\s+maps\s+for)\s+(.+?)\s*[.!?]*$/i);
  if (mapsMatch?.[1]) {
    const q = mapsMatch[1].trim();
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
    openWebDeepLink(url);
    return {
      reply: `Opening Google Maps for "${q}".`,
      card: {
        id: `card-client-maps-${Date.now()}`,
        category: 'client_action',
        tag: 'GOOGLE MAPS',
        size: 'full',
        executionMode: 'CLIENT BROWSER',
        title: `Maps: ${q}`,
        subtitle: 'maps.google.com',
        text: `Opened Google Maps directions/search for **${q}**.`,
        metrics: 'NAVIGATION',
        url,
      },
    };
  }

  if (/^(?:please\s+)?open\s+(?:gmail|email)\s*[.!?]*$/i.test(text)) {
    const url = 'https://mail.google.com/';
    openWebDeepLink(url);
    return {
      reply: 'Opening Gmail in your browser.',
      card: {
        id: `card-client-gmail-${Date.now()}`,
        category: 'client_action',
        tag: 'GMAIL WEB',
        size: 'full',
        executionMode: 'CLIENT BROWSER',
        title: 'Gmail Inbox',
        subtitle: 'mail.google.com',
        text: 'Launched Gmail Web in a new browser tab.',
        metrics: 'WEB LINK',
        url,
      },
    };
  }

  if (/^(?:please\s+)?open\s+whatsapp\s*[.!?]*$/i.test(text)) {
    const url = 'https://web.whatsapp.com/';
    openWebDeepLink(url);
    return {
      reply: 'Opening WhatsApp Web.',
      card: {
        id: `card-client-wa-${Date.now()}`,
        category: 'client_action',
        tag: 'WHATSAPP WEB',
        size: 'full',
        executionMode: 'CLIENT BROWSER',
        title: 'WhatsApp Web',
        subtitle: 'web.whatsapp.com',
        text: 'Launched WhatsApp Web in your browser.',
        metrics: 'WEB LINK',
        url,
      },
    };
  }

  const calMatch = text.match(/^(?:please\s+)?schedule\s+(?:a\s+|an\s+|the\s+)?(.+?)(?:\s+in\s+(\d{1,4})\s+min(?:ute)?s?)?\s*[.!?]*$/i);
  if (calMatch?.[1]) {
    const res = downloadCalendarIcs({
      title: calMatch[1].trim(),
      startOffsetMinutes: Number(calMatch[2] || 30),
    });
    return {
      reply: `Created "${calMatch[1].trim()}" calendar invite (.ics) for your device.`,
      card: {
        id: `card-client-ics-${Date.now()}`,
        category: 'client_action',
        tag: 'CALENDAR .ICS',
        size: 'full',
        executionMode: 'CLIENT BROWSER',
        title: calMatch[1].trim(),
        subtitle: 'Universal .ics + Google Calendar',
        text: `Downloaded **${res.filename}**. Tap below to open directly in Google Calendar.`,
        metrics: 'ICS READY',
        url: res.googleCalendarUrl,
      },
    };
  }

  return null;
}

// Unified dispatcher for client_action card/daemon-fallback payloads
export async function executeClientAction(actionPayload = {}) {
  const type = String(actionPayload?.action || actionPayload?.type || '').toLowerCase();
  const params = actionPayload?.params || actionPayload;

  switch (type) {
    case 'download_file':
      return downloadCodeOrNote(params);
    case 'copy_clipboard': {
      const ok = await copyToClipboard(params?.text || params?.content || '');
      return { ok, summary: ok ? 'Copied to clipboard.' : 'Clipboard access blocked.' };
    }
    case 'calendar_event':
      return downloadCalendarIcs(params);
    case 'share':
      return shareContent(params);
    case 'device_telemetry':
      return getClientDeviceTelemetry();
    case 'open_url':
      return { ok: openWebDeepLink(params?.url || ''), summary: `Opened ${params?.url || 'link'}.` };
    default:
      return { ok: false, summary: `Unsupported browser client action: ${type}` };
  }
}
