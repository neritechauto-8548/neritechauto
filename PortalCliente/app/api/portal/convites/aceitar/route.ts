import { NextRequest } from 'next/server';
import { clearPortalSession, json, portalCredential, requestBackend, safeInviteError, sameOrigin } from '@/lib/server';

const validToken = (token: unknown): token is string =>
  typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token);

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return json({ message: 'Requisição não autorizada.' }, 403);
  const credential = await portalCredential();
  if (!credential) return json({ message: 'Entre na sua conta para aceitar este convite.' }, 401);
  const body = await req.json().catch(() => null);
  if (!validToken(body?.token)) return json({ message: 'O link do convite está incompleto ou inválido.' }, 422);

  const response = await requestBackend('/v1/portal/convites/aceitar', {
    method: 'POST', token: credential, body: { token: body.token },
  });
  if (response.status === 200 || response.status === 204) return json({ ok: true });
  const result = json({ message: safeInviteError(response.status) }, response.status || 503);
  return response.status === 401 ? clearPortalSession(result) : result;
}
