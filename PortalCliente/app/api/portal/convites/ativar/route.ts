import { NextRequest } from 'next/server';
import { COOKIE_NAME, json, requestBackend, safeInviteError, sameOrigin, sessionAge } from '@/lib/server';
import { normalizePortalSession } from '@/lib/portal-contract';

const validToken = (token: unknown): token is string =>
  typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token);

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return json({ message: 'Requisição não autorizada.' }, 403);
  const body = await req.json().catch(() => null);
  const nome = typeof body?.nome === 'string' ? body.nome.trim() : '';
  const senha = typeof body?.senha === 'string' ? body.senha : '';
  if (!validToken(body?.token) || nome.length < 1 || nome.length > 255 ||
      senha.length < 15 || senha.length > 128 || body?.aceite !== true) {
    return json({ message: 'Confira nome, senha e confirmação do convite.' }, 422);
  }

  const response = await requestBackend('/v1/portal/auth/ativar', {
    method: 'POST', body: { token: body.token, nome, senha, aceite: true },
  });
  if (response.status !== 200) {
    return json({ message: safeInviteError(response.status) }, response.status || 503);
  }
  const data = response.data as Record<string, unknown> | null;
  const credential = data?.credencial;
  const session = normalizePortalSession(data?.sessao);
  const maxAge = session ? sessionAge(session.expiraEm) : 0;
  if (typeof credential !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(credential) || !session || maxAge < 1) {
    return json({ message: 'A oficina não retornou uma sessão válida.' }, 502);
  }

  const result = json({ sessao: session });
  result.cookies.set(COOKIE_NAME, credential, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge,
  });
  return result;
}
