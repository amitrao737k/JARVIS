import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import healthRoutes from './routes/health.js'
import chatRoutes from './routes/chat.js'
import keysRoutes from './routes/keys.js'
import { notFound, errorHandler } from './middleware/errorHandler.js'

const app = express()

// [FULLSTACK-WIRE]: Apply Helmet security headers and API rate limiting
app.use(helmet())

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests right now. Please wait a minute and try again.' },
})

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }))
app.use(express.json({ limit: '256kb' }))

app.use('/api', apiLimiter)
app.use('/api/health', healthRoutes)
app.use('/api/chat', chatRoutes)
// [FULLSTACK-WIRE]: Mount JWT-protected API key vault routes
app.use('/api/keys', keysRoutes)

app.use(notFound)
app.use(errorHandler)

export default app
