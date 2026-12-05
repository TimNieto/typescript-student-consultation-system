import { randomBytes, createHmac, pbkdf2Sync } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

const pepper = process.env.ADMIN_PASSWORD_PEPPER

if (!pepper || pepper.length < 64) {
  throw new Error('Password pepper not configured')
}

const email = 'professor@example.invalid'
const password = randomBytes(24).toString('base64url')
const salt = randomBytes(16)

const prehash = createHmac('sha256', pepper)
  .update(password).digest()

const hash = pbkdf2Sync(prehash, salt, 100000, 32, 'sha256')

const stored = [
  'pbkdf2-sha256',
  '100000',
  salt.toString('hex'),
  hash.toString('hex')
].join('$')

const sql = `
  INSERT INTO administrators (id, email, password_hash)
  VALUES (1, '${email}', '${stored}')
  ON CONFLICT(id) DO UPDATE SET
    email = excluded.email,
    password_hash = excluded.password_hash,
    login_attempts = 0,
    login_window_expires_at = NULL;

  DELETE FROM admin_sessions WHERE administrator_id = 1;
`

const result = spawnSync(
  process.execPath,
  [
    resolve('node_modules/wrangler/bin/wrangler.js'),
    'd1', 'execute', 'DB', '--local', '--command', sql
  ],
  { stdio: 'inherit' }
)

if (result.status !== 0) {
  throw new Error('Unable to provision local administrator')
}

console.log('\nLocal professor account created.')
console.log('Email:', email)
console.log('Password:', password)
