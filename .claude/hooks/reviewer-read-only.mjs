// Claude Code PreToolUse hook for the reviewer subagent: lets its shell run only commands that read.
// Claude Code can't limit a subagent's shell to some commands through its tool list, so this hook
// refuses anything it doesn't know to be read-only: an unknown command, a write to a file, or a
// command substitution, which could run anything.
import { readFileSync } from 'node:fs'

class Refusal extends Error {}

const TOKEN = new RegExp(
  [
    String.raw`(?<space>[ \t\r]+)`,
    String.raw`(?<single>'[^']*')`,
    String.raw`(?<double>"(?:\\.|[^"\\])*")`,
    String.raw`(?<escaped>\\.)`,
    String.raw`(?<redirect>\d*(?:&>>?|>>?)[ \t]*(?<target>&?[^\s;|&<>()'"]*))`,
    String.raw`(?<input><(?![<(])[ \t]*[^\s;|&<>()]*)`,
    String.raw`(?<separator>&&|\|\||[;|&\n])`,
    String.raw`(?<plain>[^\s'"\\;|&<>$\x60]+|\$(?!\())`,
    String.raw`(?<other>[\s\S])`,
  ].join('|'),
  'gy',
)

const HARMLESS_TARGETS = new Set(['/dev/null', '&1', '&2'])

// Splits a shell command into its simple commands, each a list of words with the quotes taken off.
function splitCommand(command) {
  const segments = [[]]
  let word = null
  const endWord = () => {
    if (word !== null) segments.at(-1).push(word)
    word = null
  }
  for (const { groups } of command.matchAll(TOKEN)) {
    const [kind, text] = Object.entries(groups).find(([, value]) => value !== undefined)
    if (kind === 'space' || kind === 'input') endWord()
    else if (kind === 'separator') {
      endWord()
      segments.push([])
    } else if (kind === 'redirect') {
      endWord()
      if (!HARMLESS_TARGETS.has(groups.target)) throw new Refusal(`it writes to a file (${text})`)
    } else if (kind === 'other') throw new Refusal(`the shell syntax ${JSON.stringify(text)}`)
    else word = (word ?? '') + wordText(kind, text)
  }
  endWord()
  return segments.filter((segment) => segment.length > 0)
}

function wordText(kind, text) {
  if (kind === 'single') return text.slice(1, -1)
  if (kind === 'escaped') return text.slice(1)
  if (kind === 'double') {
    if (/\$\(|`/.test(text)) throw new Refusal('a command substitution inside quotes')
    return text.slice(1, -1).replace(/\\(.)/g, '$1')
  }
  return text
}

const refuseOptions = (pattern) => (args) => {
  const found = args.find((arg) => pattern.test(arg))
  return found ? `${found} can write a file or run another program` : null
}

const anyArgs = () => null

const GIT_READ_SUBCOMMANDS = new Set([
  'blame',
  'cat-file',
  'describe',
  'diff',
  'grep',
  'log',
  'ls-files',
  'ls-tree',
  'merge-base',
  'name-rev',
  'rev-list',
  'rev-parse',
  'shortlog',
  'show',
  'status',
])
const GIT_BRANCH_LISTING_OPTIONS = new Set([
  '-a',
  '-r',
  '-v',
  '-vv',
  '--all',
  '--remotes',
  '--verbose',
  '--list',
  '--show-current',
])
const gitUnsafeOptions = refuseOptions(/^(--output|-O|--open-files-in-pager)/)

// `git branch` only lists branches: with listing options, or with names after --list.
function gitBranch(args) {
  const options = args.filter((arg) => arg.startsWith('-'))
  if (options.some((option) => !GIT_BRANCH_LISTING_OPTIONS.has(option))) {
    return 'git branch may only list branches'
  }
  const namesBranches = options.length < args.length
  return namesBranches && !options.includes('--list') ? 'git branch may only list branches' : null
}

function git(args) {
  let rest = args
  while (rest[0] === '--no-pager' || rest[0] === '-P' || rest[0] === '-C') {
    rest = rest.slice(rest[0] === '-C' ? 2 : 1)
  }
  const [subcommand, ...subArgs] = rest
  if (subcommand === 'branch') return gitBranch(subArgs)
  if (!GIT_READ_SUBCOMMANDS.has(subcommand)) {
    return `git ${subcommand ?? ''} isn't one of the git commands that only read`
  }
  return gitUnsafeOptions(subArgs)
}

const RULES = {
  basename: anyArgs,
  cat: anyArgs,
  cd: anyArgs,
  cut: anyArgs,
  diff: anyArgs,
  dirname: anyArgs,
  echo: anyArgs,
  file: anyArgs,
  find: refuseOptions(/^-(exec|execdir|ok|okdir|delete|fprint|fprint0|fprintf|fls)$/),
  git,
  grep: anyArgs,
  head: anyArgs,
  ls: anyArgs,
  pwd: anyArgs,
  realpath: anyArgs,
  rg: refuseOptions(/^--pre/),
  sort: refuseOptions(/^(-o|--output)/),
  stat: anyArgs,
  tail: anyArgs,
  tr: anyArgs,
  wc: anyArgs,
}

function refusalFor(command) {
  try {
    for (const [name, ...args] of splitCommand(command)) {
      const rule = Object.hasOwn(RULES, name) ? RULES[name] : null
      const reason = rule ? rule(args) : `${name} isn't one of the commands that only read`
      if (reason) return reason
    }
    return null
  } catch (error) {
    if (error instanceof Refusal) return error.message
    throw error
  }
}

const input = JSON.parse(readFileSync(0, 'utf8') || '{}')
const command = typeof input.tool_input?.command === 'string' ? input.tool_input.command : ''
const reason = refusalFor(command)

if (reason) {
  process.stderr.write(
    `The reviewer only reads, so this command was refused: ${reason}. ` +
      'Its shell can run git diff, git log, git show, git status, git grep, git branch, grep, rg, ' +
      'ls, cat, head, tail, wc and find, or it can read files with its Read, Grep and Glob tools.\n',
  )
  process.exit(2)
}
process.exit(0)
