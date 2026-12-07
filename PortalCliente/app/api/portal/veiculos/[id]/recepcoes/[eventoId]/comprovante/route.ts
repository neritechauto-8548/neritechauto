import { NextRequest, NextResponse } from 'next/server';
import { clearPortalSession, json, portalCredential, requestBackendPdf, safePortalError, validId } from '@/lib/server';

export async function GET(req: NextRequest, context: { params: Promise<{ id: string; eventoId: string }> }) {
  const credential = await portalCredential();
  if (!credential) return json({ message: 'Entre na sua conta para baixar este comprovante.' }, 401);

  const vinculoId = req.nextUrl.searchParams.get('vinculo');
  if (!vinculoId || !validId(vinculoId)) return json({ message: 'Selecione uma oficina válida.' }, 400);
  const { id, eventoId } = await context.params;
  if (!validId(id) || !validId(eventoId)) return json({ message: 'Comprovante inválido.' }, 400);

  const response = await requestBackendPdf(
    `/v1/portal/veiculos/${id}/recepcoes/${eventoId}/comprovante.pdf`, { token: credential, vinculoId },
  );
  if (response.status !== 200 || !response.data) {
    const result = json({ message: safePortalError(response.status) }, response.status);
    return response.status === 401 ? clearPortalSession(result) : result;
  }

  return new NextResponse(Buffer.from(response.data), {
    status: 200,
    headers: {
      'Cache-Control': 'no-store, private',
      'X-Content-Type-Options': 'nosniff',
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="comprovante-entrada-${eventoId}.pdf"`,
    },
  });
}
