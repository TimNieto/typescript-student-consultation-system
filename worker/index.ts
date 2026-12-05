import { handleAdmin } from './admin.js'
import { handleStudent } from './student.js'
import { purgeExpiredRequests } from './recycle-bin.js'

export default {
  async scheduled(_controller, env) {
    await purgeExpiredRequests(env)
  },

  async fetch(request, env) {
    const url = new URL(request.url)

    try {
      if (url.pathname === '/api/health' &&
          request.method === 'GET') {
        const result = await env.DB
          .prepare('SELECT 1 AS ready')
          .first<number>('ready')

        return Response.json({
          status: result === 1 ? 'ok' : 'error',
          database: result === 1 ? 'ready' : 'unavailable'
        }, { status: result === 1 ? 200 : 503 })
      }

      if (url.pathname.startsWith('/api/student/')) {
        return await handleStudent(request, env)
      }

      if (url.pathname.startsWith('/api/admin/')) {
        return await handleAdmin(request, env)
      }

      return Response.json({ error: 'Not found' }, { status: 404 })
    } catch {
      return Response.json(
        { error: 'An unexpected server error occurred.' },
        { status: 500 }
      )
    }
  }
} satisfies ExportedHandler<Env>


