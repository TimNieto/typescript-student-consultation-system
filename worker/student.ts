import { validateIdentity } from '../shared/validation.js'
import { handleConsultations } from './consultations.js'

type Student = {
  id: string
  studentNumber: string
  fullName: string
}

const SESSION_AGE = 8 * 60 * 60
const encoder = new TextEncoder()

function normalizeName(name: string) {
  return name.normalize('NFKC').trim()
    .replace(/\s+/g, ' ').toLowerCase()
}

function json(data: unknown, status = 200, cookie?: string) {
  const headers = new Headers({ 'Cache-Control': 'no-store' })
  if (cookie) headers.set('Set-Cookie', cookie)
  return Response.json(data, { status, headers })
}

async function sessionKey(env: Env) {
  if (!env.STUDENT_SESSION_SECRET ||
      env.STUDENT_SESSION_SECRET.length < 64) {
    throw new Error('Session secret not configured')
  }

  return crypto.subtle.importKey(
    'raw',
    encoder.encode(env.STUDENT_SESSION_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  )
}

function sessionCookie(request: Request, value: string, age: number) {
  const url = new URL(request.url)
  const local = url.protocol === 'http:' &&
    ['localhost', '127.0.0.1'].includes(url.hostname)

  return `student_session=${value}; Path=/api/student; HttpOnly; SameSite=Lax; Max-Age=${age}${local ? '' : '; Secure'}`
}

async function createSession(id: string, env: Env) {
  const expires = Math.floor(Date.now() / 1000) + SESSION_AGE
  const payload = `${id}.${expires}`

  const signature = await crypto.subtle.sign(
    'HMAC', await sessionKey(env), encoder.encode(payload)
  )

  const hex = Array.from(new Uint8Array(signature))
    .map(byte => byte.toString(16).padStart(2, '0')).join('')

  return `${payload}.${hex}`
}

async function readSession(request: Request, env: Env) {
  const cookie = request.headers.get('Cookie') ?? ''
  const token = cookie.split(';')
    .map(value => value.trim())
    .find(value => value.startsWith('student_session='))
    ?.slice('student_session='.length)

  if (!token) return null

  const match = /^([a-f0-9-]{36})\.(\d{1,12})\.([a-f0-9]{64})$/.exec(token)
  if (!match) return null

  const [, id, expires, signature] = match

  if (Number(expires) <= Math.floor(Date.now() / 1000)) {
    return null
  }

  const bytes = Uint8Array.from(
    signature.match(/.{2}/g) ?? [],
    value => parseInt(value, 16)
  )

  const valid = await crypto.subtle.verify(
    'HMAC',
    await sessionKey(env),
    bytes,
    encoder.encode(`${id}.${expires}`)
  )

  return valid ? id : null
}

export async function handleStudent(
  request: Request,
  env: Env
): Promise<Response> {
  const url = new URL(request.url)

  if (['POST', 'PATCH', 'DELETE'].includes(request.method) &&
      request.headers.get('Origin') !== url.origin) {
    return json({ error: 'Invalid request origin.' }, 403)
  }

  if (url.pathname === '/api/student/identify' &&
      request.method === 'POST') {
    const activeId = await readSession(request, env)

    if (activeId) {
      const activeStudent = await env.DB.prepare(
        'SELECT id FROM students WHERE id = ?'
      ).bind(activeId).first()

      if (activeStudent) {
        return json({
          code: 'STUDENT_SESSION_ACTIVE',
          error: 'Please log out before changing your student credentials.'
        }, 409)
      }
    }

    const body = await request.json().catch(() => null) as {
      studentNumber?: unknown
      fullName?: unknown
    } | null

    const validation = validateIdentity(
      body?.studentNumber,
      body?.fullName
    )

    if (!validation.ok) {
      return json({ error: validation.error }, 400)
    }

    const { studentNumber, fullName } = validation.data

    await env.DB.prepare(`
      INSERT INTO students (id, student_number, full_name)
      VALUES (?, ?, ?)
      ON CONFLICT(student_number) DO NOTHING
    `).bind(crypto.randomUUID(), studentNumber, fullName).run()

    const student = await env.DB.prepare(`
      SELECT id, student_number AS studentNumber,
             full_name AS fullName
      FROM students
      WHERE student_number = ?
    `).bind(studentNumber).first<Student>()

    if (!student ||
        normalizeName(student.fullName) !== normalizeName(fullName)) {
      return json({ error: 'Student information does not match.' }, 409)
    }

    const token = await createSession(student.id, env)

    return json(
      { student },
      200,
      sessionCookie(request, token, SESSION_AGE)
    )
  }

  if (url.pathname === '/api/student/profile' &&
      request.method === 'GET') {
    const id = await readSession(request, env)

    if (!id) {
      return json({ error: 'Please identify yourself.' }, 401)
    }

    const student = await env.DB.prepare(`
      SELECT id, student_number AS studentNumber,
             full_name AS fullName
      FROM students WHERE id = ?
    `).bind(id).first<Student>()

    if (!student) {
      return json({ error: 'Student profile not found.' }, 401)
    }

    return json({ student })
  }

  if (url.pathname === '/api/student/logout' &&
      request.method === 'POST') {
    return json(
      { success: true },
      200,
      sessionCookie(request, '', 0)
    )
  }

  if (url.pathname === '/api/student/requests' ||
      url.pathname.startsWith('/api/student/requests/')) {
    const id = await readSession(request, env)

    if (!id) {
      return json({ error: 'Please identify yourself.' }, 401)
    }

    const student = await env.DB.prepare(
      'SELECT id FROM students WHERE id = ?'
    ).bind(id).first()

    if (!student) {
      return json({ error: 'Student profile not found.' }, 401)
    }

    return handleConsultations(request, env, id)
  }

  return json({ error: 'Not found' }, 404)
}



