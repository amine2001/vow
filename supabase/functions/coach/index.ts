// VOW coach: relays chat requests to Groq with the server's key, so users never see or enter a key.
// Secret: GROQ_API_KEY (Supabase > Edge Functions > Secrets). Optional: COACH_DAILY_LIMIT (default 150).
// Deploy: supabase functions deploy coach --no-verify-jwt   (the user is verified below with auth.getUser)
import { createClient } from 'npm:@supabase/supabase-js@2';

const GROQ = 'https://api.groq.com/openai/v1';
// Groq calls per member per day. One chat message uses 1 to 4 calls (tools), so 150 ≈ 40-60 messages.
const DAILY_LIMIT = Number(Deno.env.get('COACH_DAILY_LIMIT') ?? 150);
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (body: string, status = 200) => new Response(body, { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const fail = (message: string, status: number, code?: string) => reply(JSON.stringify({ error: { message, code } }), status);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return fail('POST only', 405);
  const key = Deno.env.get('GROQ_API_KEY');
  if (!key) return fail('Le coach n\'est pas encore configuré (GROQ_API_KEY manquante).', 500);

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return fail('Connecte-toi pour parler au coach.', 401);

  const raw = await req.text();
  if (raw.length > 300_000) return fail('Requête trop longue.', 413);
  let p: { action?: string; body?: Record<string, unknown> };
  try { p = JSON.parse(raw); } catch { return fail('JSON invalide.', 400); }

  if (p.action === 'models') {
    const r = await fetch(`${GROQ}/models`, { headers: { Authorization: `Bearer ${key}` } });
    return reply(await r.text(), r.status);
  }

  const { data: n, error } = await sb.rpc('vow_ai_hit');
  if (error) return fail(`Compteur indisponible : ${error.message}`, 500);
  if (n > DAILY_LIMIT) return fail(`Tu as atteint la limite du jour (${DAILY_LIMIT} requêtes). Reviens demain !`, 429, 'daily_limit');

  // Only the fields the app uses are forwarded; output size is capped.
  const b = p.body ?? {};
  const body: Record<string, unknown> = {
    model: String(b.model ?? ''),
    messages: b.messages,
    temperature: Math.min(1, Math.max(0, Number(b.temperature ?? 0.6))),
    max_tokens: Math.min(1500, Number(b.max_tokens) || 1000),
  };
  if (b.tools) { body.tools = b.tools; body.tool_choice = 'auto'; }
  if (b.response_format) body.response_format = { type: 'json_object' };
  const r = await fetch(`${GROQ}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
  });
  return reply(await r.text(), r.status);
});
