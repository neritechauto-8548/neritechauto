import { NextRequest } from 'next/server';
import { clearPortalSession, json, portalCredential, requestBackend, safePortalError, validId } from '@/lib/server';
import { normalizePortalQuoteDetail } from '@/lib/portal-contract';

export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const credential = await portalCredential();
  if (!credential) return json({ message: 'Entre na sua conta para consultar este orçamento.' }, 401);

  const vinculoId = req.headers.get('X-Portal-Vinculo');
  if (!vinculoId) return json({ message: 'Selecione uma oficina para consultar seus orçamentos.' }, 400);
  if (!validId(vinculoId)) return json({ message: 'Vínculo inválido.' }, 400);

  const { id } = await context.params;
  if (!validId(id)) return json({ message: 'Orçamento inválido.' }, 400);
  const response = await requestBackend(`/v1/portal/orcamentos/${id}`, { token: credential, vinculoId });
  if (response.status !== 200) {
    const result = json({ message: safePortalError(response.status) }, response.status);
    return response.status === 401 ? clearPortalSession(result) : result;
  }
  const quote = normalizePortalQuoteDetail(response.data);
  if (!quote) return json({ message: 'A API retornou um orçamento inválido.' }, 502);
  return json(quote);
}
