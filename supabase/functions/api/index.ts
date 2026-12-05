// The portfolio's contact endpoint on Supabase Edge Functions. It answers POST /api/contact with the
// same request and response as the FastAPI route (backend/app/routers/contact.py), so the frontend
// only needs VITE_API_URL=https://<project-ref>.supabase.co/functions/v1 to use it.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const ALLOWED = ['https://gilbertanderson.com', 'https://www.gilbertanderson.com', 'http://localhost:5173', 'http://localhost:4173'];
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const LIMIT = 5; // messages per address per hour

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

function cors(origin: string | null): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin && ALLOWED.includes(origin) ? origin : ALLOWED[0],
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type',
    Vary: 'Origin',
  };
}

const json = (body: unknown, status: number, headers: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json' } });

async function hash(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  const headers = cors(req.headers.get('origin'));
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  const path = new URL(req.url).pathname.replace(/^\/(functions\/v1\/)?api/, '');
  if (req.method !== 'POST' || path !== '/contact') return json({ detail: 'Not found' }, 404, headers);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ detail: 'Send JSON with name, email and message.' }, 422, headers);
  }
  const name = String(body.name ?? '').trim();
  const email = String(body.email ?? '').trim();
  const message = String(body.message ?? '').trim();
  if (!name || name.length > 200 || !EMAIL.test(email) || email.length > 320 || !message || message.length > 5000) {
    return json({ detail: 'Check your name, email and message.' }, 422, headers);
  }

  // Store a hash of the address, never the address itself, just to slow down floods.
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown';
  const ip_hash = await hash(ip + (Deno.env.get('IP_SALT') ?? ''));
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count, error: countError } = await db.from('contact_messages').select('id', { count: 'exact', head: true }).eq('ip_hash', ip_hash).gte('created_at', since);
  // Without the count there is no limit, so don't accept the message.
  if (countError) return json({ detail: 'Could not save your message.' }, 500, headers);
  if ((count ?? 0) >= LIMIT) return json({ detail: 'Too many messages; try again later.' }, 429, headers);

  const { error } = await db.from('contact_messages').insert({ name, email, message, ip_hash });
  if (error) return json({ detail: 'Could not save your message.' }, 500, headers);
  return json({ ok: true, detail: 'Thanks — message sent.' }, 200, headers);
});
