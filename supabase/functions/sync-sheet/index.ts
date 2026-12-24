import { accessToken, sync, writeSheet } from './sheet.js'

const env = (name: string) => {
  const value = Deno.env.get(name)
  if (!value) throw new Error(`Missing ${name}`)
  return value
}

// Supabase provides these. Older projects only have the service role key.
const secretKey = () => {
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS')
  return (keys && JSON.parse(keys).default) || env('SUPABASE_SERVICE_ROLE_KEY')
}

async function load() {
  const key = secretKey()
  const headers: Record<string, string> = { apikey: key, 'Content-Type': 'application/json' }
  // Only the older keys are tokens.
  if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`
  const response = await fetch(`${env('SUPABASE_URL')}/rest/v1/rpc/export_registrations`, { method: 'POST', headers, body: '{}' })
  if (!response.ok) throw new Error(`Read registrations: ${response.status} ${await response.text()}`)
  return response.json()
}

const digest = async (value: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))
async function same(a: string, b: string) {
  const [x, y] = await Promise.all([digest(a), digest(b)])
  return x.reduce((diff, byte, i) => diff | (byte ^ y[i]), 0) === 0
}

Deno.serve(async (request) => {
  try {
    if (!(await same(request.headers.get('x-sync-secret') ?? '', env('SYNC_SECRET')))) {
      return new Response('Not allowed', { status: 401 })
    }
    const token = await accessToken(JSON.parse(env('GOOGLE_SERVICE_ACCOUNT')))
    const count = await sync(load, (rows: unknown[][]) => writeSheet(token, env('SHEET_ID'), rows))
    return Response.json({ count })
  } catch (error) {
    console.error(error)
    return new Response('Sync failed. See the function log.', { status: 500 })
  }
})
