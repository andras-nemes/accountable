// The environment for anything that runs locally: `npm run dev` and `npm run seed`. Local sign-in
// as the made-up teammates, on the local database file, with the Supabase settings taken out, so a
// shell that has them set still never reaches Supabase.
export const SUPABASE_SETTINGS = ['DATABASE_URL', 'SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY']

export function localEnv(extra = {}) {
  const env = { ...process.env, ACCOUNTABLE_AUTH: 'local', ...extra }
  for (const name of [...SUPABASE_SETTINGS, 'ACCOUNTABLE_STATIC']) delete env[name]
  return env
}
