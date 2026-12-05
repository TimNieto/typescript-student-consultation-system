import { spawnSync } from 'node:child_process'
import { readFileSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'

function run(args, env = process.env) {
    const result = spawnSync(process.execPath, args, {
        stdio: 'inherit',
        env
    })

    if (result.status !== 0) {
        throw new Error('Command failed')
    }
}

run([process.env.npm_execpath, 'run', 'build'], {
    ...process.env,
    CLOUDFLARE_ENV: 'production'
})

const config = resolve('dist/student_consultation_system/wrangler.json')
const cfg = JSON.parse(readFileSync(config, 'utf8'))

if (cfg.name !== 'student-consultation-system-production' ||
    cfg.vars?.APP_ENV !== 'production' ||
    cfg.d1_databases?.[0]?.database_name !== 'student-consultation-production') {
    throw new Error('Incorrect production configuration')
}

rmSync(resolve('dist/student_consultation_system/.dev.vars'), {
    force: true
})

run([
    resolve('node_modules/wrangler/bin/wrangler.js'),
    'deploy', '--config', config
])
