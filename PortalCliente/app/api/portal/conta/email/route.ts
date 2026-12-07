import { NextRequest } from 'next/server';
import { json, portalCredential, requestBackend, sameOrigin } from '@/lib/server';

const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) {
    return json({ message: 'Requisição não autorizada.' }, 403);
  }
  const credential = await portalCredential();
  if (!credential) return json({ message: 'Entre novamente para alterar o e-mail.' }, 401);

  const body = await req.json().catch(() => null);
  const novoEmail = typeof body?.novoEmail === 'string' ? body.novoEmail.trim().toLowerCase() : '';
  const senhaAtual = typeof body?.senhaAtual === 'string' ? body.senhaAtual : '';
  if (novoEmail.length > 254 || !emailValido.test(novoEmail) || !senhaAtual || senhaAtual.length > 128) {
    return json({ message: 'Informe um novo e-mail válido e sua senha atual.' }, 422);
  }

  const response = await requestBackend('/v1/portal/auth/alteracao-email/solicitar', {
    method: 'POST', token: credential, body: { novoEmail, senhaAtual },
  });
  if (response.status === 202) return json({
    message: 'Solicitação registrada. O novo endereço só passa a valer após a confirmação pelo link de verificação.',
  }, 202);
  if (response.status === 401) return json({ message: 'Sua sessão expirou. Entre novamente.' }, 401);
  if (response.status === 403) return json({ message: 'A senha atual não confere.' }, 403);
  if (response.status === 409) return json({ message: 'Este e-mail já está associado a outra conta.' }, 409);
  if (response.status === 422) return json({ message: 'Informe um e-mail diferente do endereço atual.' }, 422);
  return json({ message: 'Não foi possível registrar a alteração agora. Tente novamente mais tarde.' }, 503);
}
