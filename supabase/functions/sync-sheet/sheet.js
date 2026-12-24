// Writes every registration to the "Registrations" tab of a Google Sheet, through the Sheets API.

const COLUMNS = [
  ['Registered', 'registered'], ['Status', 'status'], ['Name', 'name'], ['Email', 'email'], ['School', 'school'],
  ['Grade', 'grade'], ['Hackathons before', 'experience'], ['Shirt', 'shirt'], ['Dietary needs', 'dietary'],
  ['Team', 'team'], ['Emergency contact', 'contact_name'], ['Emergency phone', 'contact_phone'],
]
const EXPERIENCE = { first: 'None', some: '1 or 2', many: '3 or more' }

export const toRows = (people) => [
  COLUMNS.map(([title]) => title),
  ...people.map((p) => COLUMNS.map(([, key]) => (key === 'experience' ? EXPERIENCE[p[key]] : p[key]))),
]

const base64url = (bytes) =>
  btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
const text = (value) => new TextEncoder().encode(value)

async function check(response, what) {
  if (!response.ok) throw new Error(`${what}: ${response.status} ${await response.text()}`)
  return response.json()
}

// Trade the service account's key for a short-lived access token.
export async function accessToken({ client_email, private_key }, now = Math.floor(Date.now() / 1000)) {
  const der = Uint8Array.from(atob(private_key.replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0))
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign'])
  const aud = 'https://oauth2.googleapis.com/token'
  const claims = { iss: client_email, scope: 'https://www.googleapis.com/auth/spreadsheets', aud, iat: now, exp: now + 3600 }
  const unsigned = [{ alg: 'RS256', typ: 'JWT' }, claims].map((part) => base64url(text(JSON.stringify(part)))).join('.')
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, text(unsigned))
  const assertion = `${unsigned}.${base64url(new Uint8Array(signature))}`
  const body = new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion })
  return (await check(await fetch(aud, { method: 'POST', body }), 'Google sign-in')).access_token
}

export async function writeSheet(token, sheetId, rows) {
  const root = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/`
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
  // RAW keeps anything a student types as plain text, so it can't run as a formula.
  const range = `Registrations!A1:L${rows.length}`
  await check(await fetch(`${root}${encodeURIComponent(range)}?valueInputOption=RAW`, {
    method: 'PUT', headers, body: JSON.stringify({ range, majorDimension: 'ROWS', values: rows }),
  }), 'Write sheet')
  // Clear rows left over from cancelled registrations.
  const rest = `Registrations!A${rows.length + 1}:L`
  await check(await fetch(`${root}${encodeURIComponent(rest)}:clear`, { method: 'POST', headers, body: '{}' }), 'Clear sheet')
}

// Write, then look again: if someone registered meanwhile, write the newer list too.
export async function sync(load, write) {
  let people = await load()
  for (let i = 0; i < 4; i++) {
    await write(toRows(people))
    const latest = await load()
    if (JSON.stringify(latest) === JSON.stringify(people)) return people.length
    people = latest
  }
  return people.length
}
