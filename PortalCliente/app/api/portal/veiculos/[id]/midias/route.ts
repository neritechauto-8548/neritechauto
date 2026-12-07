import { NextRequest } from 'next/server';
import { clearPortalSession, json, portalCredential, requestBackend, safePortalError, validId } from '@/lib/server';
import { normalizePortalMidias } from '@/lib/portal-contract';

export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const credential = await portalCredential();
  if (!credential) return json({ message: 'Entre na sua conta para consultar as mídias do veículo.' }, 401);
  const vinculoId = req.headers.get('X-Portal-Vinculo');
  if (!vinculoId || !validId(vinculoId)) return json({ message: 'Selecione uma oficina válida.' }, 400);
  const { id } = await context.params;
  if (!validId(id)) return json({ message: 'Veículo inválido.' }, 400);

  const response = await requestBackend(`/v1/portal/veiculos/${id}/midias`, { token: credential, vinculoId });
  if (response.status !== 200) {
    const result = json({ message: safePortalError(response.status) }, response.status);
    return response.status === 401 ? clearPortalSession(result) : result;
  }
  const midias = normalizePortalMidias(response.data);
  if (!midias) return json({ message: 'A API retornou mídias compartilhadas inválidas.' }, 502);
  return json(midias);
}
