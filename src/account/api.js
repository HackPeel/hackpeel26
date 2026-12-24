import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_KEY

// An expired or used email link comes back with an error in the address. Read it before the client clears it.
export const linkFailed = new URLSearchParams(location.hash.slice(1)).has('error')
if (linkFailed) history.replaceState(null, '', location.pathname)

// Null until the site is connected to Supabase. See the README.
export const supabase = url && key ? createClient(url, key) : null

const OFFLINE = 'Unable to reach the server. Check your connection and try again.'

// Runs one of the database functions in supabase/migrations.
export async function call(name, args) {
  const { data, error } = await supabase.rpc(name, args)
  if (!error) return data
  // P0001 marks messages written for students.
  throw new Error(error.code === 'P0001' ? error.message : OFFLINE)
}

export async function sendLink(email) {
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${location.origin}/dashboard/` },
  })
  if (!error) return
  if (error.status === 429) throw new Error('Too many emails sent. Wait a few minutes, then try again.')
  if (error.code === 'email_address_invalid') throw new Error('Unable to send to that address. Check it for typos.')
  throw new Error(OFFLINE)
}

export async function checkCode(email, token) {
  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' })
  if (error) throw new Error(error.status ? 'That code is wrong or has expired. Check it, or send a new email.' : OFFLINE)
}
