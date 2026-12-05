import { spawnSync } from 'node:child_process'
import { resolve, join } from 'node:path'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { buildSearchText } from '../shared/search.ts'

function execute(args) {
  const result = spawnSync(process.execPath, [
    resolve('node_modules/wrangler/bin/wrangler.js'),
    'd1', 'execute', 'DB', '--local', ...args
  ], {
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024
  })

  if (result.status !== 0) {
    throw Error(result.stderr || result.stdout || 'D1 command failed.')
  }

  return result.stdout
}

const directory = mkdtempSync('.wrangler/search-backfill-')
const file = join(directory, 'update.sql')
let updated = 0

try {
  while (true) {
    const output = execute(['--json', '--command', `
      SELECT c.id,
             s.student_number AS studentNumber,
             s.full_name AS fullName,
             c.degree_program AS degreeProgram,
             c.year_level AS yearLevel,
             c.purpose, c.concerns,
             c.created_at AS createdAt
      FROM consultations c
      JOIN students s ON s.id = c.student_id
      WHERE c.search_text = ''
      ORDER BY c.id
      LIMIT 50
    `])

    const rows = JSON.parse(output)[0].results

    if (!rows.length) break

    const sql = rows.map(row => {
      if (!Number.isSafeInteger(row.id)) {
        throw Error('Invalid consultation ID.')
      }

      const text = buildSearchText({
        ...row,
        concerns: JSON.parse(row.concerns)
      }).replace(/'/g, "''")

      return `UPDATE consultations SET search_text = '${text}'
        WHERE id = ${row.id} AND search_text = '';`
    }).join('\n')

    writeFileSync(file, sql, 'utf8')
    execute(['--file', file])

    updated += rows.length
  }

  console.log(`Search data populated for ${updated} existing requests.`)
} finally {
  rmSync(directory, { recursive: true, force: true })
}
