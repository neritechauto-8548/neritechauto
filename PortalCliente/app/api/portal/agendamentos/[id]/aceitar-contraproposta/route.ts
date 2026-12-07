import { NextRequest } from 'next/server';
import { clearPortalSession, json, portalCredential, requestBackend, safePortalError, sameOrigin, validId } from '@/lib/server';
import { normalizePortalPedidoAgendamento } from '@/lib/portal-contract';

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return json({ message: 'Origem da solicitação inválida.' }, 403);
  const credential = await portalCredential();
  if (!credential) return json({ message: 'Entre na sua conta para responder à contraproposta.' }, 401);
  const vinculoId = req.headers.get('X-Portal-Vinculo');
  if (!vinculoId || !validId(vinculoId)) return json({ message: 'Selecione uma oficina válida.' }, 400);
  const { id } = await context.params;
  if (!validId(id)) return json({ message: 'Pedido de agendamento inválido.' }, 400);
  const source: unknown = await req.json().catch(() => null);
  if (!source || typeof source !== 'object' || Array.isArray(source) ||
      Object.keys(source).some((field) => field !== 'versaoProposta') ||
      !Number.isSafeInteger((source as Record<string, unknown>).versaoProposta) ||
      Number((source as Record<string, unknown>).versaoProposta) < 1) {
    return json({ message: 'Atualize a contraproposta antes de responder.' }, 422);
  }
  const versaoProposta = Number((source as Record<string, unknown>).versaoProposta);
  const response = await requestBackend(`/v1/portal/agendamentos/solicitacoes/${id}/aceitar-contraproposta`, {
    method: 'POST', token: credential, vinculoId, body: { versaoProposta },
  });
  if (response.status !== 200) {
    const result = json({ message: safePortalError(response.status) }, response.status);
    return response.status === 401 ? clearPortalSession(result) : result;
  }
  const pedido = normalizePortalPedidoAgendamento(response.data);
  if (!pedido) return json({ message: 'A API retornou um pedido de agendamento inválido.' }, 502);
  return json(pedido);
}
