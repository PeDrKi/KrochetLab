import { createApp } from './app.js'
import { env } from './env.js'

const app = await createApp()
await app.listen(env.PORT, env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1')
