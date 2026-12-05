import { buildSearchText } from '../shared/search.js'
import { validateConsultation } from '../shared/validation.js'
type ConsultationRow = {
  id: number
  degreeProgram: string
  yearLevel: string | null
  purpose: string
  concerns: string
  status: string
  createdAt: string
  updatedAt: string
  version: number
}

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store' }
  })
}

export async function handleConsultations(
  request: Request,
  env: Env,
  studentId: string
): Promise<Response> {
  const url = new URL(request.url)
  const base = '/api/student/requests'
  const collection = url.pathname === base
  const rawId = url.pathname.slice(base.length + 1)
  const id = Number(rawId)

  if (!collection && (
    !/^[1-9][0-9]*$/.test(rawId) ||
    !Number.isSafeInteger(id)
  )) {
    return json({ error: 'Invalid consultation ID.' }, 400)
  }

  if (collection && request.method === 'GET') {
    const { results } = await env.DB.prepare(`
      SELECT id,
             degree_program AS degreeProgram,
             year_level AS yearLevel,
             purpose, concerns, status,
             created_at AS createdAt,
             updated_at AS updatedAt,
             version
      FROM consultations
      WHERE student_id = ? AND deleted_at IS NULL
      ORDER BY created_at DESC, id DESC
    `).bind(studentId).all<ConsultationRow>()

    return json({
      requests: results.map(row => ({
        ...row,
        concerns: JSON.parse(row.concerns)
      }))
    })
  }

  const creating = collection && request.method === 'POST'
  const editing = !collection && id && request.method === 'PATCH'
  const removing = !collection && id && request.method === 'DELETE'

  if (!creating && !editing && !removing) {
    return json({ error: 'Not found.' }, 404)
  }

  const body = await request.json().catch(() => null) as {
    degreeProgram?: unknown
    yearLevel?: unknown
    purpose?: unknown
    concerns?: unknown
    version?: unknown
  } | null

  if (!body) {
    return json({ error: 'Invalid request.' }, 400)
  }

  const version = body.version

  if (!creating && (
    typeof version !== 'number' ||
    !Number.isSafeInteger(version) ||
    version < 1
  )) {
    return json({ error: 'Invalid request version.' }, 400)
  }

  if (removing) {
    const result = await env.DB.prepare(`
      UPDATE consultations
      SET deleted_at = unixepoch(),
          deleted_by = 'Student',
          version = version + 1,
          updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
      WHERE id = ? AND student_id = ?
        AND deleted_at IS NULL
        AND version = ?
        AND status IN ('Pending', 'Approved', 'Rejected')
    `).bind(id, studentId, version).run()

    if (result.meta.changes !== 1) {
      return json({
        error: 'Request changed or cannot be removed. Refresh and try again.'
      }, 409)
    }

    return json({ success: true })
  }

  const validation = validateConsultation(body)

  if (!validation.ok) {
    return json({ error: validation.error }, 400)
  }

  const { degreeProgram, yearLevel, purpose, concerns } = validation.data

  const owner = await env.DB.prepare(`
    SELECT s.student_number AS studentNumber,
           s.full_name AS fullName,
           c.created_at AS createdAt
    FROM students s
    LEFT JOIN consultations c
      ON c.student_id = s.id AND c.id = ?
    WHERE s.id = ?
  `).bind(creating ? null : id, studentId).first<{
    studentNumber: string
    fullName: string
    createdAt: string | null
  }>()

  if (!owner) {
    return json({ error: 'Student profile not found.' }, 401)
  }

  const createdAt = owner.createdAt ?? new Date().toISOString()

  const searchText = buildSearchText({
    ...owner,
    createdAt,
    degreeProgram,
    yearLevel,
    purpose,
    concerns
  })

  if (creating) {
    await env.DB.prepare(`
      INSERT INTO consultations (
        student_id, degree_program, year_level,
        purpose, concerns, created_at, updated_at, search_text
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      studentId,
      degreeProgram,
      yearLevel,
      purpose,
      JSON.stringify(concerns),
      createdAt,
      createdAt,
      searchText
    ).run()

    return json({ success: true }, 201)
  }

  const result = await env.DB.prepare(`
    UPDATE consultations
    SET degree_program = ?,
        year_level = ?,
        purpose = ?,
        concerns = ?,
        search_text = ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
        version = version + 1
    WHERE id = ? AND student_id = ?
      AND status = 'Pending' AND version = ? AND deleted_at IS NULL
  `).bind(
    degreeProgram,
    yearLevel,
    purpose,
    JSON.stringify(concerns),
    searchText,
    id,
    studentId,
    version
  ).run()

  if (result.meta.changes !== 1) {
    return json({
      error: 'Request changed or is no longer Pending. Refresh and try again.'
    }, 409)
  }

  return json({ success: true })
}
