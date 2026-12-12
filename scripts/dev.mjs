// `npm run dev`: starts the backend and the frontend together and prints the address to open.
// Plain Node, so it works the same on Mac, Linux and Windows. It signs in locally as the made-up
// teammates, on the local database file, and never touches Supabase.
import concurrently from 'concurrently'
import { localEnv } from './localEnv.mjs'
import { freePort } from './ports.mjs'

const apiPort = await freePort(Number(process.env.ACCOUNTABLE_API_PORT ?? 8000))
const webPort = await freePort(Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173), [apiPort])
const env = localEnv({ ACCOUNTABLE_API_PORT: String(apiPort) })

const url = `http://127.0.0.1:${webPort}/`

// Say where to go once the backend answers (a new database is filled with sample data first).
async function announce() {
  for (let i = 0; i < 240; i++) {
    try {
      const response = await fetch(`http://127.0.0.1:${apiPort}/api/health`)
      if (response.ok) {
        console.log('')
        console.log('  Accountable is running.')
        console.log(`  Open ${url} in Chrome or Edge.`)
        console.log('  Press Ctrl+C to stop.')
        console.log('')
        return
      }
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
}
announce()

const { result } = concurrently(
  [
    {
      name: 'api',
      command: `uv run uvicorn accountable.main:app --host 127.0.0.1 --port ${apiPort}`,
      env,
      prefixColor: 'cyan',
    },
    {
      name: 'web',
      command: `npm run dev --workspace frontend -- --port ${webPort} --strictPort`,
      env,
      prefixColor: 'green',
    },
  ],
  { killOthersOn: ['failure', 'success'], prefix: 'name' },
)

result.then(
  () => process.exit(0),
  () => process.exit(1),
)
