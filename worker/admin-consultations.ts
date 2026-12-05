import { RETENTION_SECONDS } from './recycle-bin.js'
import { normalizeSearch } from '../shared/search.js'
import { YEAR_LEVELS, CONSULTATION_PURPOSES } from '../shared/validation.js'
const STATUSES = ['Pending', 'Approved', 'Rejected', 'Completed']
const PAGE_SIZE = 50

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store' }
  })
}

type ConsultationRow = {
  id: number
  studentNumber: string
  fullName: string
  degreeProgram: string
  yearLevel: string | null
  purpose: string
  concerns: string
  status: string
  createdAt: string
  updatedAt: string
  version: number
  deletedAt: number | null
  deletedBy: 'Student' | 'Professor' | null
}

export async function handleAdminConsultations(
  request: Request,
  env: Env
): Promise<Response> {
  const url = new URL(request.url)
  const trash = url.searchParams.get('trash') === '1'

  const visibility = trash
    ? `c.deleted_at > unixepoch() - ${RETENTION_SECONDS}`
    : 'c.deleted_at IS NULL'

  if (url.pathname === '/api/admin/requests/options' &&
      request.method === 'GET') {
    const { results } = await env.DB.prepare(`
      SELECT DISTINCT degree_program AS degreeProgram
      FROM consultations c
      WHERE ${visibility}
      ORDER BY degree_program COLLATE NOCASE
    `).all<{ degreeProgram: string }>()

    return json({
      programs: results.map(row => row.degreeProgram)
    })
  }

  if (url.pathname === '/api/admin/requests' &&
      request.method === 'GET') {
    const params = url.searchParams
    const status = params.get('status') ?? 'All'
    const page = Number(params.get('page') ?? '1')
    const rawSearch = params.get('q') ?? ''
    const search = normalizeSearch(rawSearch)
    const degree = params.get('degree') ?? ''
    const year = params.get('year') ?? ''
    const purpose = params.get('purpose') ?? ''
    const from = params.get('from') ?? ''
    const to = params.get('to') ?? ''

    const keywords = search ? search.split(' ') : []

    if ((status !== 'All' && !STATUSES.includes(status)) ||
        !Number.isSafeInteger(page) || page < 1 || page > 100000 ||
        rawSearch.length > 200 || keywords.length > 50 ||
        degree.length > 150 ||
        (year && year !== '__none__' &&
          !YEAR_LEVELS.includes(year)) ||
        (purpose && !CONSULTATION_PURPOSES.includes(purpose))) {
      return json({ error: 'Invalid search or filter.' }, 400)
    }

    function dateBoundary(value: string, nextDay = false) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null

      const ms = Date.parse(value + 'T00:00:00+08:00')

      if (!Number.isFinite(ms) ||
          new Date(ms + 28800000).toISOString()
            .slice(0, 10) !== value) {
        return null
      }

      return new Date(
        ms + (nextDay ? 86400000 : 0)
      ).toISOString()
    }

    const fromUtc = from ? dateBoundary(from) : null
    const toUtc = to ? dateBoundary(to, true) : null

    if ((from && !fromUtc) || (to && !toUtc) ||
        (from && to && from > to)) {
      return json({ error: 'Invalid submission date range.' }, 400)
    }

    const conditions: string[] = [visibility]
    const values: (string | number)[] = []

    function add(condition: string, value: string) {
      conditions.push(condition)
      values.push(value)
    }

    if (status !== 'All') add('c.status = ?', status)
    if (degree) add('c.degree_program = ?', degree)

    if (year === '__none__') {
      conditions.push('c.year_level IS NULL')
    } else if (year) {
      add('c.year_level = ?', year)
    }

    if (purpose) add('c.purpose = ?', purpose)
    if (fromUtc) add('c.created_at >= ?', fromUtc)
    if (toUtc) add('c.created_at < ?', toUtc)

    for (const keyword of keywords) {
      add(`
        instr(
          c.search_text || ' ' ||
          CAST(c.id AS TEXT) || ' ' ||
          lower(c.status),
          ?
        ) > 0
      `, keyword)
    }

    const where = conditions.length
      ? 'WHERE ' + conditions.join(' AND ')
      : ''

    const offset = (page - 1) * PAGE_SIZE

    const { results } = await env.DB.prepare(`
      SELECT c.id,
             s.student_number AS studentNumber,
             s.full_name AS fullName,
             c.degree_program AS degreeProgram,
             c.year_level AS yearLevel,
             c.purpose, c.concerns, c.status,
             c.created_at AS createdAt,
             c.updated_at AS updatedAt,
             c.version,
             c.deleted_at AS deletedAt,
             c.deleted_by AS deletedBy
      FROM consultations c
      JOIN students s ON s.id = c.student_id
      ${where}
      ORDER BY ${trash
        ? 'c.deleted_at DESC, c.id DESC'
        : 'c.created_at DESC, c.id DESC'}
      LIMIT ? OFFSET ?
    `).bind(
      ...values, PAGE_SIZE + 1, offset
    ).all<ConsultationRow>()

    return json({
      requests: results.slice(0, PAGE_SIZE).map(row => ({
        ...row,
        concerns: JSON.parse(row.concerns)
      })),
      hasNext: results.length > PAGE_SIZE
    })
  }

  const detailMatch = /^\/api\/admin\/requests\/([1-9][0-9]*)$/
    .exec(url.pathname)

  if (detailMatch && request.method === 'GET') {
    const id = Number(detailMatch[1])

    if (!Number.isSafeInteger(id)) {
      return json({ error: 'Invalid consultation ID.' }, 400)
    }

    const row = await env.DB.prepare(`
      SELECT c.id,
             s.student_number AS studentNumber,
             s.full_name AS fullName,
             c.degree_program AS degreeProgram,
             c.year_level AS yearLevel,
             c.purpose, c.concerns, c.status,
             c.created_at AS createdAt,
             c.updated_at AS updatedAt,
             c.version,
             c.deleted_at AS deletedAt,
             c.deleted_by AS deletedBy
      FROM consultations c
      JOIN students s ON s.id = c.student_id
      WHERE c.id = ? AND ${visibility}
    `).bind(id).first<ConsultationRow>()

    if (!row) {
      return json({ error: 'Request no longer exists.' }, 404)
    }

    return json({
      request: {
        ...row,
        concerns: JSON.parse(row.concerns)
      }
    })
  }

  const match = /^\/api\/admin\/requests\/([^/]+)\/status$/
    .exec(url.pathname)

  if (match && request.method === 'PATCH') {
    const id = Number(match[1])

    if (!/^[1-9][0-9]*$/.test(match[1]) ||
        !Number.isSafeInteger(id)) {
      return json({ error: 'Invalid consultation ID.' }, 400)
    }
    const body = await request.json().catch(() => null) as {
      status?: unknown
      version?: unknown
    } | null

    const status = body?.status
    const version = body?.version

    if (status !== 'Pending' &&
        status !== 'Approved' &&
        status !== 'Rejected' &&
        status !== 'Completed') {
      return json({ error: 'Invalid status.' }, 400)
    }

    if (typeof version !== 'number' ||
        !Number.isSafeInteger(version) || version < 1) {
      return json({ error: 'Invalid request version.' }, 400)
    }

    const previousStatuses = {
      Pending: ['Approved', 'Rejected'],
      Approved: ['Pending', 'Rejected', 'Completed'],
      Rejected: ['Pending', 'Approved'],
      Completed: ['Approved', 'Approved']
    }[status]

    const result = await env.DB.prepare(`
      UPDATE consultations
      SET status = ?,
          updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
          version = version + 1
      WHERE id = ?
        AND deleted_at IS NULL
        AND status IN (${previousStatuses.map(() => '?').join(', ')})
        AND version = ?
    `).bind(status, id, ...previousStatuses, version).run()

    if (result.meta.changes !== 1) {
      return json({
        error: 'Request changed or is no longer available. Please refresh.'
      }, 409)
    }

    return json({ success: true })
  }


  const trashMatch = /^\/api\/admin\/requests\/([1-9][0-9]*)\/(trash|restore)$/
    .exec(url.pathname)

  if (trashMatch && request.method === 'PATCH') {
    const id = Number(trashMatch[1])
    const restoring = trashMatch[2] === 'restore'

    const body = await request.json().catch(() => null) as {
      version?: unknown
      confirmStudentRemoval?: unknown
    } | null

    const version = body?.version

    if (!Number.isSafeInteger(id) ||
        typeof version !== 'number' ||
        !Number.isSafeInteger(version) || version < 1) {
      return json({ error: 'Invalid request.' }, 400)
    }

    const result = restoring
      ? await env.DB.prepare(`
          UPDATE consultations
          SET deleted_at = NULL,
              deleted_by = NULL,
              version = version + 1,
              updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
          WHERE id = ? AND version = ?
            AND deleted_at > unixepoch() - ?
            AND (deleted_by = 'Professor' OR ? = 1)
        `).bind(
          id, version, RETENTION_SECONDS,
          body?.confirmStudentRemoval === true ? 1 : 0
        ).run()
      : await env.DB.prepare(`
          UPDATE consultations
          SET deleted_at = unixepoch(),
              deleted_by = 'Professor',
              version = version + 1,
              updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
          WHERE id = ? AND version = ?
            AND deleted_at IS NULL
        `).bind(id, version).run()

    if (result.meta.changes !== 1) {
      return json({
        error: 'Request changed, expired, or requires restoration confirmation.'
      }, 409)
    }

    return json({ success: true })
  }

  return json({ error: 'Not found.' }, 404)
}



