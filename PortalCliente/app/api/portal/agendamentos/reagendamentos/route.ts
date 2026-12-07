import { NextRequest } from 'next/server';
import { clearPortalSession, json, portalCredential, requestBackend, safePortalError, validId } from '@/lib/server';
import { normalizePortalReagendamentos } from '@/lib/portal-contract';

export async function GET(req: NextRequest) {
  const credential = await portalCredential();
  if (!credential) return json({ message: 'Entre na sua conta para consultar seus agendamentos.' }, 401);
  const vinculoId = req.headers.get('X-Portal-Vinculo');
  if (!vinculoId || !validId(vinculoId)) return json({ message: 'Selecione uma oficina válida.' }, 400);
  const response = await requestBackend('/v1/portal/agendamentos/reagendamentos', { token: credential, vinculoId });
  if (response.status !== 200) {
    const result = json({ message: safePortalError(response.status) }, response.status);
    return response.status === 401 ? clearPortalSession(result) : result;
  }
  const pedidos = normalizePortalReagendamentos(response.data);
  if (!pedidos) return json({ message: 'A API retornou solicitações de reagendamento inválidas.' }, 502);
  return json(pedidos);
}
