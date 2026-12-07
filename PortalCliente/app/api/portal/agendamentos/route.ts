import { NextRequest } from 'next/server';
import { clearPortalSession, json, portalCredential, requestBackend, safePortalError, sameOrigin, validId } from '@/lib/server';
import { normalizePortalPedidoAgendamento, normalizePortalPedidosAgendamento } from '@/lib/portal-contract';

const endpoint = '/v1/portal/agendamentos/solicitacoes';
const validIdempotencyKey = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function erroBackend(status: number) {
  const response = json({ message: safePortalError(status) }, status);
  return status === 401 ? clearPortalSession(response) : response;
}

function dadosValidos(value: unknown): value is {
  veiculoId: string;
  servicoDesejado: string;
  dataPreferida: string;
  periodoPreferido: 'MANHA' | 'TARDE';
  observacoes?: string;
} {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const body = value as Record<string, unknown>;
  const fields = Object.keys(body);
  const data = typeof body.dataPreferida === 'string' ? body.dataPreferida : '';
  const date = new Date(`${data}T00:00:00Z`);
  const observacoes = body.observacoes;
  return fields.every((field) => ['veiculoId', 'servicoDesejado', 'dataPreferida', 'periodoPreferido', 'observacoes'].includes(field)) &&
    typeof body.veiculoId === 'string' && validId(body.veiculoId) &&
    typeof body.servicoDesejado === 'string' && body.servicoDesejado.trim().length > 0 && body.servicoDesejado.trim().length <= 500 &&
    /^\d{4}-\d{2}-\d{2}$/.test(data) && Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === data &&
    (body.periodoPreferido === 'MANHA' || body.periodoPreferido === 'TARDE') &&
    (observacoes === undefined || (typeof observacoes === 'string' && observacoes.length <= 2000));
}

export async function GET(req: NextRequest) {
  const credential = await portalCredential();
  if (!credential) return json({ message: 'Entre na sua conta para consultar seus agendamentos.' }, 401);
  const vinculoId = req.headers.get('X-Portal-Vinculo');
  if (!vinculoId || !validId(vinculoId)) return json({ message: 'Selecione uma oficina válida.' }, 400);
  const response = await requestBackend(endpoint, { token: credential, vinculoId });
  if (response.status !== 200) return erroBackend(response.status);
  const pedidos = normalizePortalPedidosAgendamento(response.data);
  if (!pedidos) return json({ message: 'A API retornou pedidos de agendamento inválidos.' }, 502);
  return json(pedidos);
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return json({ message: 'Origem da solicitação inválida.' }, 403);
  const credential = await portalCredential();
  if (!credential) return json({ message: 'Entre na sua conta para solicitar um agendamento.' }, 401);
  const vinculoId = req.headers.get('X-Portal-Vinculo');
  if (!vinculoId || !validId(vinculoId)) return json({ message: 'Selecione uma oficina válida.' }, 400);
  const idempotencyKey = req.headers.get('Idempotency-Key');
  if (!idempotencyKey || !validIdempotencyKey.test(idempotencyKey)) {
    return json({ message: 'Atualize o pedido e tente novamente.' }, 400);
  }
  const body: unknown = await req.json().catch(() => null);
  if (!dadosValidos(body)) return json({ message: 'Confira o veículo, o serviço, a data e o período informados.' }, 422);

  const response = await requestBackend(endpoint, {
    method: 'POST', token: credential, vinculoId, idempotencyKey,
    body: {
      veiculoId: body.veiculoId,
      servicoDesejado: body.servicoDesejado.trim(),
      dataPreferida: body.dataPreferida,
      periodoPreferido: body.periodoPreferido,
      observacoes: body.observacoes?.trim() || null,
    },
  });
  if (response.status !== 201 && response.status !== 200) return erroBackend(response.status);
  const pedido = normalizePortalPedidoAgendamento(response.data);
  if (!pedido) return json({ message: 'A API retornou um pedido de agendamento inválido.' }, 502);
  return json(pedido, response.status);
}
