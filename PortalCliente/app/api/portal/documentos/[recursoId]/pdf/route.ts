import { NextRequest, NextResponse } from 'next/server';
import { clearPortalSession, json, portalCredential, requestBackendPdf, safePortalError, validId } from '@/lib/server';

const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function backendPath(recursoId: string): { path: string; fileName: string } | null {
  const approval = /^A-([0-9a-f-]{36})$/i.exec(recursoId);
  if (approval && uuidV4.test(approval[1])) {
    return { path: `/v1/portal/orcamentos/recibos/${approval[1]}/pdf`, fileName: `comprovante-aprovacao-${approval[1]}.pdf` };
  }
  const reception = /^R-([1-9]\d{0,18})-([1-9]\d{0,18})$/.exec(recursoId);
  if (reception && validId(reception[1]) && validId(reception[2])) {
    return { path: `/v1/portal/veiculos/${reception[1]}/recepcoes/${reception[2]}/comprovante.pdf`, fileName: `comprovante-entrada-${reception[2]}.pdf` };
  }
  const delivery = /^E-([1-9]\d{0,18})-([1-9]\d{0,18})$/.exec(recursoId);
  if (delivery && validId(delivery[1]) && validId(delivery[2])) {
    return { path: `/v1/portal/veiculos/${delivery[1]}/entregas/${delivery[2]}/comprovante.pdf`, fileName: `comprovante-entrega-${delivery[2]}.pdf` };
  }
  const publishedQuote = /^V-([1-9]\d{0,18})$/.exec(recursoId);
  if (publishedQuote && validId(publishedQuote[1])) {
    return { path: `/v1/portal/documentos/revisoes/${publishedQuote[1]}/pdf`, fileName: `orcamento-versao-${publishedQuote[1]}.pdf` };
  }
  const payment = /^P-([1-9]\d{0,18})$/.exec(recursoId);
  if (payment && validId(payment[1])) {
    return { path: `/v1/portal/documentos/pagamentos/${payment[1]}/pdf`, fileName: `comprovante-pagamento-${payment[1]}.pdf` };
  }
  return null;
}

export async function GET(req: NextRequest, context: { params: Promise<{ recursoId: string }> }) {
  const credential = await portalCredential();
  if (!credential) return json({ message: 'Entre na sua conta para consultar este documento.' }, 401);
  const vinculoId = req.headers.get('X-Portal-Vinculo') ?? req.nextUrl.searchParams.get('vinculo');
  if (!vinculoId || !validId(vinculoId)) return json({ message: 'Selecione uma oficina válida.' }, 400);
  const { recursoId } = await context.params;
  const recurso = backendPath(recursoId);
  if (!recurso) return json({ message: 'Documento inválido.' }, 400);

  const response = await requestBackendPdf(recurso.path, { token: credential, vinculoId });
  if (response.status !== 200 || !response.data) {
    const result = json({ message: safePortalError(response.status) }, response.status);
    return response.status === 401 ? clearPortalSession(result) : result;
  }
  const baixar = req.nextUrl.searchParams.get('download') === '1';
  return new NextResponse(Buffer.from(response.data), {
    status: 200,
    headers: {
      'Cache-Control': 'no-store, private',
      'X-Content-Type-Options': 'nosniff',
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${baixar ? 'attachment' : 'inline'}; filename="${recurso.fileName}"`,
    },
  });
}
