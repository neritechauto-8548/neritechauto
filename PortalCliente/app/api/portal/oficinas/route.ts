import { clearPortalSession, json, portalCredential, requestBackend, safePortalError } from '@/lib/server';
import { normalizePortalOffices } from '@/lib/portal-contract';

export async function GET() {
  const credential = await portalCredential();
  if (!credential) return json({ message: 'Entre na sua conta para consultar as oficinas.' }, 401);

  const response = await requestBackend('/v1/portal/oficinas', { token: credential });
  if (response.status !== 200) {
    const result = json({ message: safePortalError(response.status) }, response.status);
    return response.status === 401 ? clearPortalSession(result) : result;
  }

  const offices = normalizePortalOffices(response.data);
  if (!offices) return json({ message: 'A API retornou vínculos inválidos.' }, 502);
  return json(offices);
}
