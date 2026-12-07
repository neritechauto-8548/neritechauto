import { NextRequest } from 'next/server';
import { json, requestBackend, sameOrigin } from '@/lib/server';

const mensagemNeutra = 'Se houver uma conta ativa associada a este e-mail, enviaremos instruções para recuperar o acesso. Verifique sua caixa de entrada e o spam.';

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return json({ message: 'Requisição não autorizada.' }, 403);
  const body = await req.json().catch(() => null);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ message: 'Informe um e-mail válido.' }, 422);
  }
  const response = await requestBackend('/v1/portal/auth/recuperar', {
    method: 'POST', body: { email },
  });
  if (response.status === 202) return json({ message: mensagemNeutra }, 202);
  return json({ message: 'Não foi possível processar a solicitação agora. Tente novamente mais tarde.' }, 503);
}
