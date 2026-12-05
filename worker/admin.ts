import { handleAdminConsultations } from './admin-consultations.js'

const encoder = new TextEncoder()
const SESSION_AGE = 8 * 60 * 60
const ITERATIONS = 100000

function hex(bytes: ArrayBuffer | Uint8Array) {
  return Array.from(new Uint8Array(bytes))
    .map(byte => byte.toString(16).padStart(2, '0')).join('')
}

function unhex(value: string) {
  return Uint8Array.from(
    value.match(/.{2}/g) ?? [],
    byte => parseInt(byte, 16)
  )
}

async function hashToken(token: string) {
  return hex(await crypto.subtle.digest(
    'SHA-256', encoder.encode(token)
  ))
}

async function verifyPassword(
  password: string,
  stored: string,
  env: Env
) {
  const match = /^pbkdf2-sha256\$100000\$([a-f0-9]{32})\$([a-f0-9]{64})$/.exec(stored)

  if (!match) return false

  if (!env.ADMIN_PASSWORD_PEPPER ||
      env.ADMIN_PASSWORD_PEPPER.length < 64) {
    throw new Error('Password pepper not configured')
  }

  const pepperKey = await crypto.subtle.importKey(
    'raw', encoder.encode(env.ADMIN_PASSWORD_PEPPER),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  )

  const prehash = await crypto.subtle.sign(
    'HMAC', pepperKey, encoder.encode(password)
  )

  const key = await crypto.subtle.importKey(
    'raw', prehash, 'PBKDF2', false, ['deriveBits']
  )

  const derived = new Uint8Array(await crypto.subtle.deriveBits({
    name: 'PBKDF2',
    salt: unhex(match[1]),
    iterations: ITERATIONS,
    hash: 'SHA-256'
  }, key, 256))

  const expected = unhex(match[2])
  let difference = 0

  for (let i = 0; i < expected.length; i++) {
    difference |= derived[i] ^ expected[i]
  }

  return difference === 0
}

function json(data: unknown, status = 200, cookie?: string) {
  const headers = new Headers({ 'Cache-Control': 'no-store' })
  if (cookie) headers.set('Set-Cookie', cookie)
  return Response.json(data, { status, headers })
}

function sessionCookie(request: Request, token: string, age: number) {
  const url = new URL(request.url)
  const local = url.protocol === 'http:' &&
    ['127.0.0.1', 'localhost'].includes(url.hostname)

  return `admin_session=${token}; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=${age}${local ? '' : '; Secure'}`
}

function getToken(request: Request) {
  const token = request.headers.get('Cookie')
    ?.split(';').map(value => value.trim())
    .find(value => value.startsWith('admin_session='))
    ?.slice('admin_session='.length)

  return token && /^[a-f0-9]{64}$/.test(token) ? token : null
}

export async function getAdministrator(request: Request, env: Env) {
  const token = getToken(request)
  if (!token) return null

  return env.DB.prepare(`
    SELECT a.id, a.email
    FROM administrators a
    JOIN admin_sessions s ON s.administrator_id = a.id
    WHERE s.token_hash = ? AND s.expires_at > unixepoch()
  `).bind(await hashToken(token))
    .first<{ id: number; email: string }>()
}

export async function handleAdmin(request: Request, env: Env) {
  const url = new URL(request.url)

  if (['POST', 'PATCH', 'DELETE'].includes(request.method) &&
      request.headers.get('Origin') !== url.origin) {
    return json({ error: 'Invalid request origin.' }, 403)
  }

  if (url.pathname === '/api/admin/login' &&
      request.method === 'POST') {
    const body = await request.json().catch(() => null) as {
      email?: unknown
      password?: unknown
    } | null

    const email = typeof body?.email === 'string'
      ? body.email.trim().toLowerCase() : ''

    const password = typeof body?.password === 'string'
      ? body.password : ''

    if (!email || email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        !password || password.length > 256) {
      return json({ error: 'Enter a valid email and password.' }, 400)
    }

    const account = await env.DB.prepare(`
      UPDATE administrators
      SET login_attempts = CASE
            WHEN COALESCE(login_window_expires_at, 0) <= unixepoch()
            THEN 1 ELSE login_attempts + 1 END,
          login_window_expires_at = CASE
            WHEN COALESCE(login_window_expires_at, 0) <= unixepoch()
            THEN unixepoch() + 900 ELSE login_window_expires_at END
      WHERE email = ?
        AND (login_attempts < 5
          OR COALESCE(login_window_expires_at, 0) <= unixepoch())
      RETURNING id, email, password_hash
    `).bind(email).first<{
      id: number
      email: string
      password_hash: string
    }>()

    if (!account) {
      const exists = await env.DB.prepare(
        'SELECT id FROM administrators WHERE email = ?'
      ).bind(email).first()

      return exists
        ? json({ error: 'Too many attempts. Try again in 15 minutes.' }, 429)
        : json({ error: 'Invalid email or password.' }, 401)
    }

    if (!await verifyPassword(password, account.password_hash, env)) {
      return json({ error: 'Invalid email or password.' }, 401)
    }

    const token = hex(crypto.getRandomValues(new Uint8Array(32)))
    const oldToken = getToken(request)

    const statements = [
      env.DB.prepare(
        'DELETE FROM admin_sessions WHERE expires_at <= unixepoch()'
      ),
      env.DB.prepare(`
        UPDATE administrators
        SET login_attempts = 0, login_window_expires_at = NULL
        WHERE id = ?
      `).bind(account.id),
      env.DB.prepare(`
        INSERT INTO admin_sessions (
          token_hash, administrator_id, expires_at
        ) VALUES (?, ?, unixepoch() + ?)
      `).bind(await hashToken(token), account.id, SESSION_AGE)
    ]

    if (oldToken) {
      statements.push(env.DB.prepare(
        'DELETE FROM admin_sessions WHERE token_hash = ?'
      ).bind(await hashToken(oldToken)))
    }

    await env.DB.batch(statements)

    return json(
      { administrator: { id: account.id, email: account.email } },
      200,
      sessionCookie(request, token, SESSION_AGE)
    )
  }

  if (url.pathname === '/api/admin/logout' &&
      request.method === 'POST') {
    const token = getToken(request)

    if (token) {
      await env.DB.prepare(
        'DELETE FROM admin_sessions WHERE token_hash = ?'
      ).bind(await hashToken(token)).run()
    }

    return json({ success: true }, 200, sessionCookie(request, '', 0))
  }

  const administrator = await getAdministrator(request, env)

  if (!administrator) {
    return json({ error: 'Please log in.' }, 401)
  }

  if (url.pathname === '/api/admin/me' &&
      request.method === 'GET') {
    return json({ administrator })
  }







  if (url.pathname === '/api/admin/requests' ||
      url.pathname.startsWith('/api/admin/requests/')) {
    return handleAdminConsultations(request, env)
  }

  return json({ error: 'Not found.' }, 404)
}




