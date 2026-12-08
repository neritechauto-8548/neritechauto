import { NextRequest, NextResponse } from 'next/server';
import { clearPortalSession, json, portalCredential, requestBackend, safePortalError, sameOrigin, validId } from '@/lib/server';

type RouteContext = { params: Promise<{ id: string }> };

function statusSeguro(status: number) {
  return [400, 401, 403, 404, 409, 422, 429].includes(status) ? status : 503;
}

export async function POST(req: NextRequest, { params }: RouteContext) {
  if (!sameOrigin(req)) return json({ message: 'Requisição não autorizada.' }, 403);
  const credential = await portalCredential();
  if (!credential) return json({ message: 'Entre novamente para marcar a notificação como lida.' }, 401);

  const { id } = await params;
  if (!validId(id)) return json({ message: 'Notificação inválida.' }, 400);
  const vinculoId = req.headers.get('X-Portal-Vinculo');
  if (!vinculoId) return json({ message: 'Selecione uma oficina para continuar.' }, 400);
  if (!validId(vinculoId)) return json({ message: 'Vínculo inválido.' }, 400);

  const response = await requestBackend(`/v1/portal/notificacoes/${id}/ler`, {
    method: 'POST', token: credential, vinculoId,
  });
  if (response.status !== 204) {
    const status = statusSeguro(response.status);
    const result = json({ message: safePortalError(status) }, status);
    return response.status === 401 ? clearPortalSession(result) : result;
  }
  return new NextResponse(null, { status: 204, headers: { 'Cache-Control': 'no-store, private', 'X-Content-Type-Options': 'nosniff' } });
}
