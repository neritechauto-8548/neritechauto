import { NextRequest, NextResponse } from 'next/server';
import { clearPortalSession, json, portalCredential, requestBackendPdf, safePortalError, validId } from '@/lib/server';

const validReceipt = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

export async function GET(req: NextRequest, context: { params: Promise<{ recibo: string }> }) {
  const credential = await portalCredential();
  if (!credential) return json({ message: 'Entre na sua conta para baixar este comprovante.' }, 401);
  const vinculoId = req.headers.get('X-Portal-Vinculo');
  if (!vinculoId || !validId(vinculoId)) return json({ message: 'Selecione uma oficina válida.' }, 400);
  const { recibo } = await context.params;
  if (!validReceipt(recibo)) return json({ message: 'Comprovante inválido.' }, 400);
  const response = await requestBackendPdf(`/v1/portal/orcamentos/recibos/${encodeURIComponent(recibo)}/pdf`, {
    token: credential, vinculoId,
  });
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
      'Content-Disposition': `attachment; filename="comprovante-orcamento-${recibo}.pdf"`,
    },
  });
}
