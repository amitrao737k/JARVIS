import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import healthRoutes from './routes/health.js'
import chatRoutes from './routes/chat.js'
import keysRoutes from './routes/keys.js'
import ttsRoutes from './routes/ttsRoutes.js'
import { notFound, errorHandler } from './middleware/errorHandler.js'

const app = express()

// [FULLSTACK-WIRE]: Apply Helmet security headers and API rate limiting
app.use(helmet())

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests right now. Please wait a minute and try again.' },
})

// [JARVIS-V2-FINAL-DEPLOY]: Support comma-separated CLIENT_URL origins (local dev + Vercel deployment URLs)
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean)

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        callback(null, true)
      } else {
        callback(new Error(`Origin ${origin} not allowed by CORS`))
      }
    },
  })
)
app.use(express.json({ limit: '256kb' }))

app.use('/api', apiLimiter)
app.use('/api/health', healthRoutes)
app.use('/api/chat', chatRoutes)
// [JARVIS-V2-COCKPIT]: Neural TTS endpoint (/api/tts)
app.use('/api/tts', ttsRoutes)
// [FULLSTACK-WIRE]: Mount JWT-protected API key vault routes
app.use('/api/keys', keysRoutes)

app.use(notFound)
app.use(errorHandler)

export default app
