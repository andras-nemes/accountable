// `npm start`: builds the frontend and runs Accountable on this computer the way Render runs it:
// one server for the built frontend and the API, signed in with Supabase, with the data in
// Supabase's Postgres. The three Supabase settings come from the `.env` file in this folder.
// The backend runs the migrations as it starts.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { SUPABASE_SETTINGS } from './localEnv.mjs'
import { freePort } from './ports.mjs'

const settingsFile = path.resolve('.env')
if (existsSync(settingsFile)) process.loadEnvFile(settingsFile)

const missing = SUPABASE_SETTINGS.filter((name) => !process.env[name])
if (missing.length) {
  console.error(`npm start signs in with Supabase and needs these settings in .env: ${missing.join(', ')}.`)
  process.exit(1)
}

const build = spawnSync('npm run build --workspace frontend', { stdio: 'inherit', shell: true })
if (build.status !== 0) process.exit(build.status ?? 1)

const port = Number(process.env.PORT ?? (await freePort(8000)))
const env = { ...process.env, ACCOUNTABLE_STATIC: path.resolve('frontend/dist') }
delete env.ACCOUNTABLE_AUTH // never local sign-in here

const server = spawn('uv', ['run', 'uvicorn', 'accountable.main:app', '--host', '127.0.0.1', '--port', String(port)], {
  env,
  stdio: 'inherit',
})
server.on('exit', (code) => process.exit(code ?? 0))

const url = `http://127.0.0.1:${port}/`
for (let i = 0; i < 240; i++) {
  try {
    if ((await fetch(`${url}api/health`)).ok) {
      console.log('')
      console.log('  Accountable is running against Supabase.')
      console.log(`  Open ${url} in Chrome or Edge.`)
      console.log('  Press Ctrl+C to stop.')
      console.log('')
      break
    }
  } catch {
    // not up yet
  }
  await new Promise((resolve) => setTimeout(resolve, 500))
}
