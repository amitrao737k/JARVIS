// [FLOW-FIX]: Use remote-safe API base URL helper
// [JARVIS-V2-MEMORY-EDGE]: Passes 3-tier memory context { memories, sessionSummary, lastGeneratedArtifact } on stream requests
import { apiUrl } from './apiClient';

// [FLOW-FIX]: Accept optional history array and include in request payload for multi-turn context
export async function sendChatMessage(message, history = [], voiceLang = 'hi', textLang = 'en') {
    const res = await fetch(apiUrl('/api/chat'), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ message, history, voiceLang, textLang }),
    })

    // [STABILITY-FIX]: Verify content-type and res.ok before parsing JSON so proxy/server errors produce readable messages
    const contentType = res.headers.get('content-type') || ''
    if (!contentType.includes('application/json')) {
        const text = await res.text().catch(() => '')
        throw new Error(text?.slice(0, 120) || `Server returned status ${res.status}`)
    }

    const data = await res.json()

    if (!res.ok) {
        throw new Error(data.error || `Server error (${res.status})`)
    }

    return data
}

// [JARVIS-V2-COCKPIT]: Real-time SSE streaming client for POST /api/chat/stream
// [JARVIS-V2-FINAL]: Propagates decoupled voiceLang ('hi' default) and textLang ('en' default)
export async function streamChatMessage({
    message,
    history = [],
    memories = [],
    sessionSummary = '',
    lastGeneratedArtifact = null,
    voiceLang = 'hi',
    textLang = 'en',
    sessionId = null,
    signal,
    onMeta,
    onToken,
    onCards,
    onDone,
    onError,
}) {
    const res = await fetch(apiUrl('/api/chat/stream'), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
            message,
            history,
            memories,
            sessionSummary,
            lastGeneratedArtifact,
            voiceLang,
            textLang,
            sessionId,
        }),
        signal,
    })

    if (!res.ok) {
        let errMessage = `Server returned status ${res.status}`
        try {
            const errJson = await res.json()
            if (errJson?.error) errMessage = errJson.error
        } catch {
            const errText = await res.text().catch(() => '')
            if (errText) errMessage = errText.slice(0, 140)
        }
        throw new Error(errMessage)
    }

    if (!res.body) {
        throw new Error('Streaming response body unavailable.')
    }

    const reader = res.body.getReader()
    const decoder = new TextDecoder('utf-8')
    let buffer = ''

    const dispatchBlock = (rawBlock) => {
        const lines = rawBlock.split(/\r?\n/)
        let eventName = 'message'
        const dataLines = []

        for (const line of lines) {
            if (!line || line.startsWith(':')) continue
            if (line.startsWith('event:')) {
                eventName = line.slice(6).trim()
            } else if (line.startsWith('data:')) {
                dataLines.push(line.slice(5).trimStart())
            }
        }

        if (dataLines.length === 0) return
        const rawData = dataLines.join('\n')
        let parsed
        try {
            parsed = JSON.parse(rawData)
        } catch {
            parsed = { text: rawData }
        }

        if (eventName === 'meta') onMeta?.(parsed)
        else if (eventName === 'token') onToken?.(parsed?.text || '')
        else if (eventName === 'cards') onCards?.(parsed)
        else if (eventName === 'done') onDone?.(parsed)
        else if (eventName === 'error') onError?.(new Error(parsed?.error || 'Stream error'))
    }

    while (true) {
        const { value, done } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })

        let sepIndex
        while ((sepIndex = buffer.search(/\r?\n\r?\n/)) !== -1) {
            const block = buffer.slice(0, sepIndex)
            const matchLen = buffer.slice(sepIndex).match(/^\r?\n\r?\n/)?.[0]?.length || 2
            buffer = buffer.slice(sepIndex + matchLen)
            if (block.trim()) dispatchBlock(block)
        }
    }

    buffer += decoder.decode()
    if (buffer.trim()) {
        dispatchBlock(buffer)
    }
}
