// Runs gitleaks with the arguments given, such as `git` or `dir .`, with secrets redacted from
// its output. When gitleaks isn't installed, it says how to install it and fails.
import { spawnSync } from 'node:child_process'

const run = spawnSync('gitleaks', [...process.argv.slice(2), '--redact', '--no-banner'], { stdio: 'inherit' })
if (run.error) {
  console.error(`gitleaks isn't installed, so the secrets check can't run. Install it, then run this again:
  Windows: winget install Gitleaks.Gitleaks
  Mac:     brew install gitleaks
  Linux:   download it from https://github.com/gitleaks/gitleaks/releases`)
  process.exit(1)
}
process.exit(run.status ?? 1)
