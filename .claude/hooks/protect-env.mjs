// Claude Code PreToolUse hook: blocks any edit to a `.env` file, where the local secrets live.
// File tools are blocked when their path is a `.env`. A shell can't be read reliably for
// writes, so a shell command that names `.env` at all is blocked too.
import { readFileSync } from 'node:fs'

const input = JSON.parse(readFileSync(0, 'utf8') || '{}')
const toolInput = input.tool_input ?? {}

const isEnvFile = (path) => typeof path === 'string' && path.split(/[\\/]/).pop() === '.env'
// `.env` on its own, not `.env.example` or `x.env`
const NAMES_ENV = /(^|[\s'"=/\\:;|&(<>])\.env(?![\w.-])/

const paths = [toolInput.file_path, toolInput.notebook_path, toolInput.path]
const command = typeof toolInput.command === 'string' ? toolInput.command : ''

if (paths.some(isEnvFile) || NAMES_ENV.test(command)) {
  process.stderr.write(
    '.env is protected: it holds the local secrets, and only the person who owns them changes it. ' +
      'Ask them to make the change themselves.\n',
  )
  process.exit(2)
}
process.exit(0)
