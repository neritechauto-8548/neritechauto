import { NextRequest } from 'next/server';
import { json, requestBackend, sameOrigin } from '@/lib/server';

const validToken = (token: unknown): token is string =>
  typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token);

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return json({ message: 'Requisição não autorizada.' }, 403);
  const body = await req.json().catch(() => null);
  const novaSenha = typeof body?.novaSenha === 'string' ? body.novaSenha : '';
  if (!validToken(body?.token) || novaSenha.length < 15 || novaSenha.length > 128) {
    return json({ message: 'Confira o link e a senha informados.' }, 422);
  }
  const response = await requestBackend('/v1/portal/auth/redefinir', {
    method: 'POST', body: { token: body.token, novaSenha },
  });
  if (response.status === 204) return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store, private' } });
  if (response.status === 410) return json({ message: 'O link de recuperação é inválido ou expirou. Solicite um novo.' }, 410);
  if (response.status === 422) return json({ message: 'A nova senha deve ser diferente da senha atual.' }, 422);
  return json({ message: 'Não foi possível atualizar a senha agora. Tente novamente mais tarde.' }, 503);
}
