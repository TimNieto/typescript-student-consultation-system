export const YEAR_LEVELS = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  'Other'
]

export const CONSULTATION_PURPOSES = [
  'Academic concern',
  'Thesis consultation',
  'Project consultation',
  'Document signing',
  'Other'
]

type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string }

export function validateIdentity(
  rawNumber: unknown,
  rawName: unknown
): ValidationResult<{
  studentNumber: string
  fullName: string
}> {
  const studentNumber = typeof rawNumber === 'string'
    ? rawNumber.trim() : ''

  const fullName = typeof rawName === 'string'
    ? rawName.normalize('NFC').trim().replace(/\p{Zs}+/gu, ' ')
    : ''

  if (!/^[0-9]{9}$/.test(studentNumber)) {
    return {
      ok: false,
      error: 'Student number must contain exactly nine digits.'
    }
  }

  if (!fullName) {
    return { ok: false, error: 'Full name is required.' }
  }

  if (fullName.length > 150) {
    return { ok: false, error: 'Full name is too long.' }
  }

  if (!/^[\p{L}\p{M} .'\u2019\u2010\u2011-]+$/u.test(fullName) ||
      !/\p{L}/u.test(fullName)) {
    return {
      ok: false,
      error: 'Full name contains invalid characters.'
    }
  }

  return {
    ok: true,
    data: { studentNumber, fullName }
  }
}

export function validateConsultation(input: {
  degreeProgram?: unknown
  yearLevel?: unknown
  purpose?: unknown
  concerns?: unknown
}): ValidationResult<{
  degreeProgram: string
  yearLevel: string | null
  purpose: string
  concerns: string[]
}> {
  const degreeProgram = typeof input.degreeProgram === 'string'
    ? input.degreeProgram.trim() : ''

  const purpose = typeof input.purpose === 'string'
    ? input.purpose.trim() : ''

  if (!degreeProgram) {
    return { ok: false, error: 'Degree program is required.' }
  }

  if (degreeProgram.length > 150) {
    return { ok: false, error: 'Degree program is too long.' }
  }

  if (input.yearLevel != null &&
      typeof input.yearLevel !== 'string') {
    return { ok: false, error: 'Invalid year level.' }
  }

  const yearLevel = typeof input.yearLevel === 'string'
    ? input.yearLevel.trim() || null : null

  if (yearLevel !== null && !YEAR_LEVELS.includes(yearLevel)) {
    return { ok: false, error: 'Select a valid year level.' }
  }

  if (!CONSULTATION_PURPOSES.includes(purpose)) {
    return { ok: false, error: 'Select a consultation purpose.' }
  }

  const rawConcerns = input.concerns ?? []

  if (!Array.isArray(rawConcerns) ||
      !rawConcerns.every(value => typeof value === 'string')) {
    return { ok: false, error: 'Invalid concern details.' }
  }

  const concerns: string[] = rawConcerns
    .map(value => value.trim())
    .filter(Boolean)

  if (concerns.length > 20) {
    return { ok: false, error: 'Too many concerns.' }
  }

  if (concerns.some(value => value.length > 2000)) {
    return {
      ok: false,
      error: 'Each concern must not exceed 2,000 characters.'
    }
  }

  return {
    ok: true,
    data: { degreeProgram, yearLevel, purpose, concerns }
  }
}
