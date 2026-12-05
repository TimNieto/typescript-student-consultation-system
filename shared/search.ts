export function normalizeSearch(value: string) {
  return value.normalize('NFC')
    .toLowerCase()
    .split('\u0000').join(' ')
    .replace(/\s+/gu, ' ')
    .trim()
}

export function buildSearchText(input: {
  studentNumber: string
  fullName: string
  degreeProgram: string
  yearLevel: string | null
  purpose: string
  concerns: string[]
  createdAt: string
}) {
  const local = new Date(
    Date.parse(input.createdAt) + 8 * 60 * 60 * 1000
  )

  const iso = local.toISOString()
  const month = local.getUTCMonth() + 1
  const day = local.getUTCDate()
  const year = local.getUTCFullYear()
  const hour = local.getUTCHours()
  const clock = iso.slice(14, 19)
  const meridiem = hour >= 12 ? 'PM' : 'AM'

  const displayDate = `${month}/${day}/${year}`
  const displayTime = `${hour % 12 || 12}:${clock} ${meridiem}`

  return normalizeSearch([
    input.studentNumber,
    input.fullName,
    input.degreeProgram,
    input.yearLevel ?? 'Not specified',
    input.purpose,
    ...input.concerns,
    displayDate,
    `${displayDate}, ${displayTime}`,
    iso.slice(0, 10),
    iso.slice(11, 19),
    input.createdAt
  ].join(' '))
}

