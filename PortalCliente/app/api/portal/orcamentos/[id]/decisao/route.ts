import { NextRequest } from 'next/server';
import { clearPortalSession, json, portalCredential, requestBackend, safePortalError, sameOrigin, validId } from '@/lib/server';

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return json({ message: 'Requisição não autorizada.' }, 403);
  const credential = await portalCredential();
  if (!credential) return json({ message: 'Entre na sua conta para responder a este orçamento.' }, 401);
  const vinculoId = req.headers.get('X-Portal-Vinculo');
  if (!vinculoId || !validId(vinculoId)) return json({ message: 'Selecione uma oficina válida.' }, 400);
  const { id } = await context.params;
  if (!validId(id)) return json({ message: 'Orçamento inválido.' }, 400);
  const idempotencyKey = req.headers.get('Idempotency-Key');
  if (!idempotencyKey || !/^[A-Za-z0-9._:-]{8,80}$/.test(idempotencyKey)) {
    return json({ message: 'Não foi possível identificar a confirmação. Atualize a página e tente novamente.' }, 400);
  }
  const source = await req.json().catch(() => null);
  if (!source || typeof source !== 'object' || Array.isArray(source) ||
      !Number.isSafeInteger(source.numeroRevisao) || source.numeroRevisao < 1 ||
      !Array.isArray(source.itens) || source.itens.length < 1 || source.itens.length > 200) {
    return json({ message: 'Confira as respostas dos itens e tente novamente.' }, 422);
  }
  const itens: Array<{ itemId: string; decisao: string; motivoRecusa?: string }> = [];
  for (const item of source.itens) {
    if (!item || typeof item !== 'object' || Array.isArray(item) || !validId(String(item.itemId ?? '')) ||
        (item.decisao !== 'APROVAR' && item.decisao !== 'RECUSAR') ||
        (item.motivoRecusa !== undefined && (typeof item.motivoRecusa !== 'string' || item.motivoRecusa.length > 1000))) {
      return json({ message: 'Confira as respostas dos itens e tente novamente.' }, 422);
    }
    itens.push({ itemId: String(item.itemId), decisao: item.decisao,
      ...(typeof item.motivoRecusa === 'string' ? { motivoRecusa: item.motivoRecusa } : {}) });
  }
  const response = await requestBackend(`/v1/portal/orcamentos/${id}/decisao`, {
    method: 'POST', token: credential, vinculoId, idempotencyKey,
    body: { numeroRevisao: source.numeroRevisao, itens },
  });
  if (response.status !== 200) {
    const result = json({ message: safePortalError(response.status) }, response.status);
    return response.status === 401 ? clearPortalSession(result) : result;
  }
  return json(response.data);
}
