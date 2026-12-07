import { NextRequest } from 'next/server';
import { clearPortalSession, json, portalCredential, requestBackend, safePortalError, sameOrigin, validId } from '@/lib/server';
import { normalizePortalCancelamentos } from '@/lib/portal-contract';

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return json({ message: 'Origem da solicitação inválida.' }, 403);
  const credential = await portalCredential();
  if (!credential) return json({ message: 'Entre na sua conta para solicitar o cancelamento.' }, 401);
  const vinculoId = req.headers.get('X-Portal-Vinculo');
  if (!vinculoId || !validId(vinculoId)) return json({ message: 'Selecione uma oficina válida.' }, 400);
  const { id } = await context.params;
  if (!validId(id)) return json({ message: 'Agendamento inválido.' }, 400);
  const source: unknown = await req.json().catch(() => null);
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    return json({ message: 'Confira a observação do pedido de cancelamento.' }, 422);
  }
  const body = source as Record<string, unknown>;
  if (Object.keys(body).some((field) => field !== 'observacao') ||
      (body.observacao !== undefined && (typeof body.observacao !== 'string' || body.observacao.length > 1000))) {
    return json({ message: 'Confira a observação do pedido de cancelamento.' }, 422);
  }
  const response = await requestBackend(`/v1/portal/agendamentos/${id}/cancelamentos`, {
    method: 'POST', token: credential, vinculoId,
    body: { observacao: typeof body.observacao === 'string' ? body.observacao.trim() || null : null },
  });
  if (response.status !== 200) {
    const result = json({ message: safePortalError(response.status) }, response.status);
    return response.status === 401 ? clearPortalSession(result) : result;
  }
  const pedido = normalizePortalCancelamentos([response.data])?.[0];
  if (!pedido) return json({ message: 'A API retornou uma solicitação de cancelamento inválida.' }, 502);
  return json(pedido);
}
