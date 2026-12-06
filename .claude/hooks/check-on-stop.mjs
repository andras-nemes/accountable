// Claude Code Stop hook: runs `npm run check:quick` when Claude finishes a turn. If a check
// fails, it blocks the stop once and sends what failed back to Claude to fix. When Claude is
// already carrying on because of this hook (`stop_hook_active`), it lets Claude stop, so it
// can never loop.
//
// It skips the checks when no file has changed since they last ran, so a turn that only
// answered a question ends at once, and a failure already reported isn't reported again.
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

const LINES_PER_STEP = 60

const input = JSON.parse(readFileSync(0, 'utf8') || '{}')
if (input.stop_hook_active) process.exit(0)

const cwd = process.env.CLAUDE_PROJECT_DIR ?? input.cwd
const git = (args, env = process.env) => execFileSync('git', args, { cwd, env, encoding: 'utf8' }).trim()
const gitPath = (name) => git(['rev-parse', '--path-format=absolute', '--git-path', name])

/**
 * The project's files as git sees them, ignored files left out, as one hash: the tree git
 * would write if every change were staged. It uses a copy of the index, so the real one is
 * never touched, and a commit that changes no file doesn't change the hash.
 */
function fingerprint() {
  const index = gitPath('claude-check-on-stop.index')
  copyFileSync(gitPath('index'), index)
  try {
    const env = { ...process.env, GIT_INDEX_FILE: index }
    git(['add', '--all'], env)
    return git(['write-tree'], env)
  } finally {
    rmSync(index, { force: true })
  }
}

const lastChecked = gitPath('claude-check-on-stop')
const now = fingerprint()
if (existsSync(lastChecked) && readFileSync(lastChecked, 'utf8') === now) process.exit(0)

// One stream, so each tool's errors stay under its own heading (gitleaks writes to stderr)
const run = spawnSync('npm run check:quick 2>&1', {
  cwd,
  shell: true,
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
})
writeFileSync(lastChecked, now)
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
