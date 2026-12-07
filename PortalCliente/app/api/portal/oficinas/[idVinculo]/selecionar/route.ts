import { NextRequest } from 'next/server';
import { clearPortalSession, json, portalCredential, requestBackend, safePortalError, sameOrigin, validId } from '@/lib/server';

export async function POST(req: NextRequest, context: { params: Promise<{ idVinculo: string }> }) {
  if (!sameOrigin(req)) return json({ message: 'Requisição não autorizada.' }, 403);
  const { idVinculo } = await context.params;
  if (!validId(idVinculo)) return json({ message: 'Vínculo inválido.' }, 400);
  const credential = await portalCredential();
  if (!credential) return json({ message: 'Entre na sua conta para selecionar uma oficina.' }, 401);

  const response = await requestBackend(`/v1/portal/oficinas/${idVinculo}/selecionar`, {
    method: 'POST',
    token: credential,
  });
  if (response.status !== 200) {
    const result = json({ message: safePortalError(response.status) }, response.status);
    return response.status === 401 ? clearPortalSession(result) : result;
  }

  const selected = response.data as Record<string, unknown> | null;
  if (selected?.vinculoId !== idVinculo || typeof selected.nome !== 'string' ||
      selected.nome.length < 1 || selected.nome.length > 255 || selected.estado !== 'ATIVO') {
    return json({ message: 'A API retornou um vínculo inválido.' }, 502);
  }
  return json({ vinculoId: idVinculo, nome: selected.nome, estado: 'ATIVO' });
}
