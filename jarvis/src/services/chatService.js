const API_URL = 'http://localhost:5001'

export async function sendChatMessage(message) {
    const res = await fetch(`${API_URL}/api/chat`, {
        method: 'POST',
        headers: { 'content-type': 'application/json'},
        body: JSON.stringify({ message }),
    })

    const data = await res.json()

    if(!res.ok) {
        throw new Error(data.error || 'server error')
    }

    return data
}