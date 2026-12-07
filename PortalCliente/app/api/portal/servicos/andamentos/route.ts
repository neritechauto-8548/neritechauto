import { NextRequest } from 'next/server';
import { clearPortalSession, json, portalCredential, requestBackend, safePortalError, validId } from '@/lib/server';
import { normalizePortalServicosAndamentos } from '@/lib/portal-contract';

export async function GET(req: NextRequest) {
  const credential = await portalCredential();
  if (!credential) return json({ message: 'Entre na sua conta para consultar seus serviços.' }, 401);
  const vinculoId = req.headers.get('X-Portal-Vinculo');
  if (!vinculoId || !validId(vinculoId)) return json({ message: 'Selecione uma oficina válida.' }, 400);

  const response = await requestBackend('/v1/portal/servicos/andamentos', { token: credential, vinculoId });
  if (response.status !== 200) {
    const result = json({ message: safePortalError(response.status) }, response.status);
    return response.status === 401 ? clearPortalSession(result) : result;
  }
  const andamentos = normalizePortalServicosAndamentos(response.data);
  if (!andamentos) return json({ message: 'A API retornou etapas de serviço inválidas.' }, 502);
  return json(andamentos);
}
