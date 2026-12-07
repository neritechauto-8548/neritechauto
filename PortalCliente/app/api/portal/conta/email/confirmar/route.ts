import { NextRequest, NextResponse } from 'next/server';
import { clearPortalSession, json, requestBackend, sameOrigin } from '@/lib/server';

const validToken = (token: unknown): token is string =>
  typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token);

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return json({ message: 'Requisição não autorizada.' }, 403);
  const body = await req.json().catch(() => null);
  if (!validToken(body?.token)) return json({ message: 'O link de confirmação é inválido ou expirou.' }, 410);

  const response = await requestBackend('/v1/portal/auth/alteracao-email/confirmar', {
    method: 'POST', body: { token: body.token },
  });
  if (response.status === 204) {
    return clearPortalSession(new NextResponse(null, { status: 204, headers: { 'Cache-Control': 'no-store, private' } }));
  }
  if (response.status === 410) return json({ message: 'O link de confirmação é inválido ou expirou.' }, 410);
  if (response.status === 409) return json({ message: 'Este e-mail já está associado a outra conta.' }, 409);
  return json({ message: 'Não foi possível confirmar o e-mail agora. Tente novamente mais tarde.' }, 503);
}
