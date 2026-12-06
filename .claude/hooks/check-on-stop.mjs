// Claude Code Stop hook: runs `npm run check:quick` when Claude finishes a turn. If a check
// fails, it blocks the stop once and sends what failed back to Claude to fix. When Claude is
// already carrying on because of this hook (`stop_hook_active`), it lets Claude stop, so it
// can never loop.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const LINES_PER_STEP = 60

const input = JSON.parse(readFileSync(0, 'utf8') || '{}')
if (input.stop_hook_active) process.exit(0)

const run = spawnSync('npm run check:quick', {
  cwd: process.env.CLAUDE_PROJECT_DIR ?? input.cwd,
  shell: true,
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
})
if (run.status === 0) process.exit(0)

// Without the terminal's colour codes
const output = `${run.stdout}${run.stderr}`.replace(/\x1b\[[0-9;]*m/g, '')
const failed = [...output.matchAll(/^FAIL {2}(.+) \(\d+s\)$/gm)].map((m) => m[1])

/** The end of a failed step's own output, which is where its errors are. */
function stepOutput(name) {
  const start = output.indexOf(`=== ${name} ===`)
  if (start < 0) return ''
  const rest = output.slice(start)
  const end = rest.indexOf('\n=== ', 1)
  const lines = (end < 0 ? rest : rest.slice(0, end)).trimEnd().split('\n')
  return lines.slice(-LINES_PER_STEP).join('\n')
}

const details = failed.length
  ? failed.map(stepOutput).join('\n\n')
  : output.split('\n').slice(-LINES_PER_STEP).join('\n')
process.stderr.write(
  `npm run check:quick failed${failed.length ? `: ${failed.join(', ')}` : ''}. Fix it before finishing, ` +
    `without loosening a rule.\n\n${details}\n`,
)
process.exit(2)
