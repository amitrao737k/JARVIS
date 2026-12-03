// [JARVIS-NET-FIX]: Prefer IPv4 and prevent Node 20+ Happy Eyeballs IPv6 timeout failures before importing Express or SDK modules
import dns from 'node:dns'
import net from 'node:net'

dns.setDefaultResultOrder('ipv4first')
if (typeof net.setDefaultAutoSelectFamilyAttemptTimeout === 'function') {
  net.setDefaultAutoSelectFamilyAttemptTimeout(2000)
}

await import('dotenv/config')
const { default: app } = await import('./app.js')

const PORT = process.env.PORT || 5001

app.listen(PORT, (err) => {
  if (err) {
    console.error(`Failed to bind port ${PORT}:`, err.message || err)
    process.exit(1)
  }
  console.log(`Server running on http://localhost:${PORT}`)
})
