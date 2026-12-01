// [FLOW-FIX]: Use environment variable for backend API URL with fallback
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001'

// [FLOW-FIX]: Accept optional history array and include in request payload for multi-turn context
export async function sendChatMessage(message, history = []) {
    const res = await fetch(`${API_URL}/api/chat`, {
        method: 'POST',
        headers: { 'content-type': 'application/json'},
        body: JSON.stringify({ message, history }),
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
