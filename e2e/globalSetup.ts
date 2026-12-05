import { execSync } from 'node:child_process'

/**
 * Builds the frontend once for the whole run: a production build, as fast as the app can be,
 * type-checked on the way. Each worker then serves it with its own `vite preview`.
 */
export default function globalSetup() {
  execSync('npm run build --workspace frontend', { stdio: 'inherit' })
}
