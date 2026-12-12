// `npm run seed`: resets the local database file to the sample data. Never Supabase.
// `npm run seed -- --large` loads the performance data instead.
// `npm run seed -- --today 2026-12-05` dates the data from another day.
import { spawnSync } from 'node:child_process'
import { localEnv } from './localEnv.mjs'

const args = ['run', 'python', '-m', 'accountable.seed', ...process.argv.slice(2)]
const result = spawnSync('uv', args, { stdio: 'inherit', env: localEnv() })
process.exit(result.status ?? 1)
