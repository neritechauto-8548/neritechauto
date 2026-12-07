import { NextRequest } from 'next/server';
import { json, requestBackend, safeInviteError, sameOrigin } from '@/lib/server';

const validToken = (token: unknown): token is string =>
  typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token);

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return json({ message: 'Requisição não autorizada.' }, 403);
  const body = await req.json().catch(() => null);
  if (!validToken(body?.token)) return json({ message: 'O link do convite está incompleto ou inválido.' }, 422);

  const response = await requestBackend('/v1/portal/auth/convite/validar', {
    method: 'POST', body: { token: body.token },
  });
  if (response.status !== 200) {
    return json({ message: safeInviteError(response.status) }, response.status || 503);
  }

  const data = response.data as Record<string, unknown> | null;
  if (!data || !['ATIVAR', 'AUTENTICAR'].includes(String(data.modo)) ||
      typeof data.expiraEm !== 'string' || !Number.isFinite(Date.parse(data.expiraEm))) {
    return json({ message: 'A oficina retornou dados inválidos para este convite.' }, 502);
  }
  return json({ modo: data.modo, expiraEm: data.expiraEm });
}
