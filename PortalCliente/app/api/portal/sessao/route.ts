import { clearPortalSession, json, portalCredential, requestBackend, safePortalError } from '@/lib/server';
import { normalizePortalSession } from '@/lib/portal-contract';

export async function GET() {
  const credential = await portalCredential();
  if (!credential) return json({ message: 'Entre na sua conta para continuar.' }, 401);

  const response = await requestBackend('/v1/portal/sessao', { token: credential });
  if (response.status !== 200) {
    const result = json({ message: safePortalError(response.status) }, response.status);
    return response.status === 401 ? clearPortalSession(result) : result;
  }

  const session = normalizePortalSession(response.data);
  if (!session) return json({ message: 'A API retornou uma sessão inválida.' }, 502);
  return json(session);
}
