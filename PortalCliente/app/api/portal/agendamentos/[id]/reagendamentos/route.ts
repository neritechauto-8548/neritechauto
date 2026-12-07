import { NextRequest } from 'next/server';
import { clearPortalSession, json, portalCredential, requestBackend, safePortalError, sameOrigin, validId } from '@/lib/server';
import { normalizePortalReagendamentos } from '@/lib/portal-contract';

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return json({ message: 'Origem da solicitação inválida.' }, 403);
  const credential = await portalCredential();
  if (!credential) return json({ message: 'Entre na sua conta para solicitar um reagendamento.' }, 401);
  const vinculoId = req.headers.get('X-Portal-Vinculo');
  if (!vinculoId || !validId(vinculoId)) return json({ message: 'Selecione uma oficina válida.' }, 400);
  const { id } = await context.params;
  if (!validId(id)) return json({ message: 'Agendamento inválido.' }, 400);
  const source: unknown = await req.json().catch(() => null);
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    return json({ message: 'Confira a data, o horário e o motivo do reagendamento.' }, 422);
  }
  const body = source as Record<string, unknown>;
  const fields = Object.keys(body);
  const date = typeof body.dataPreferida === 'string' ? body.dataPreferida : '';
  const time = typeof body.horaPreferida === 'string' ? body.horaPreferida : '';
  const parsedDate = new Date(`${date}T00:00:00Z`);
  if (!fields.every((field) => ['dataPreferida', 'horaPreferida', 'motivo', 'observacoes'].includes(field)) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== date || !/^\d{2}:\d{2}$/.test(time) ||
      Number(time.slice(0, 2)) > 23 || Number(time.slice(3, 5)) > 59 ||
      typeof body.motivo !== 'string' || body.motivo.trim().length < 1 || body.motivo.trim().length > 1000 ||
      (body.observacoes !== undefined && (typeof body.observacoes !== 'string' || body.observacoes.length > 2000))) {
    return json({ message: 'Confira a data, o horário e o motivo do reagendamento.' }, 422);
  }
  const response = await requestBackend(`/v1/portal/agendamentos/${id}/reagendamentos`, {
    method: 'POST', token: credential, vinculoId,
    body: { dataPreferida: date, horaPreferida: time, motivo: body.motivo.trim(),
      observacoes: typeof body.observacoes === 'string' ? body.observacoes.trim() || null : null },
  });
  if (response.status !== 200) {
    const result = json({ message: safePortalError(response.status) }, response.status);
    return response.status === 401 ? clearPortalSession(result) : result;
  }
  const pedido = normalizePortalReagendamentos([response.data])?.[0];
  if (!pedido) return json({ message: 'A API retornou uma solicitação de reagendamento inválida.' }, 502);
  return json(pedido);
}
