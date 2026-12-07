import { NextRequest } from 'next/server';
import { clearPortalSession, json, portalCredential, requestBackend, safePortalError, sameOrigin, validId } from '@/lib/server';
import { normalizePortalReagendamentos } from '@/lib/portal-contract';

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return json({ message: 'Origem da solicitação inválida.' }, 403);
  const credential = await portalCredential();
  if (!credential) return json({ message: 'Entre na sua conta para confirmar o novo horário.' }, 401);
  const vinculoId = req.headers.get('X-Portal-Vinculo');
  if (!vinculoId || !validId(vinculoId)) return json({ message: 'Selecione uma oficina válida.' }, 400);
  const { id } = await context.params;
  if (!validId(id)) return json({ message: 'Solicitação de reagendamento inválida.' }, 400);
  const source: unknown = await req.json().catch(() => null);
  if (!source || typeof source !== 'object' || Array.isArray(source) ||
      Object.keys(source).some((field) => field !== 'versaoProposta') ||
      !Number.isSafeInteger((source as Record<string, unknown>).versaoProposta) ||
      ((source as Record<string, number>).versaoProposta < 1)) {
    return json({ message: 'Atualize a opção antes de confirmar.' }, 422);
  }
  const response = await requestBackend(`/v1/portal/agendamentos/reagendamentos/${id}/aceitar`, {
    method: 'POST', token: credential, vinculoId,
    body: { versaoProposta: (source as Record<string, number>).versaoProposta },
  });
  if (response.status !== 200) {
    const result = json({ message: safePortalError(response.status) }, response.status);
    return response.status === 401 ? clearPortalSession(result) : result;
  }
  const pedido = normalizePortalReagendamentos([response.data])?.[0];
  if (!pedido) return json({ message: 'A API retornou uma solicitação de reagendamento inválida.' }, 502);
  return json(pedido);
}
