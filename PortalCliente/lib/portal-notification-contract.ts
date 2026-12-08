export type PortalNotificacao = {
  id: string;
  titulo: string;
  mensagem: string;
  criadaEm: string;
  lida: boolean;
  recursoTipo: string | null;
  recursoId: string | null;
};

export type PortalNotificacoesPagina = {
  items: PortalNotificacao[];
  page: number;
  size: number;
  total: number;
};

function inteiroSeguro(valor: unknown, minimo: number, maximo: number): valor is number {
  return typeof valor === 'number' && Number.isSafeInteger(valor) && valor >= minimo && valor <= maximo;
}

export function normalizePortalNotificationsPage(value: unknown): PortalNotificacoesPagina | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const page = value as Record<string, unknown>;
  if (!Array.isArray(page.items) || !inteiroSeguro(page.page, 0, 2_147_483_647) ||
      !inteiroSeguro(page.size, 1, 50) || !inteiroSeguro(page.total, 0, Number.MAX_SAFE_INTEGER)) return null;

  const items: PortalNotificacao[] = [];
  for (const valueItem of page.items) {
    if (!valueItem || typeof valueItem !== 'object' || Array.isArray(valueItem)) return null;
    const item = valueItem as Record<string, unknown>;
    if (typeof item.id !== 'string' || !/^[1-9]\d{0,18}$/.test(item.id) ||
        typeof item.titulo !== 'string' || item.titulo.length < 1 || item.titulo.length > 160 ||
        typeof item.mensagem !== 'string' || item.mensagem.length < 1 || item.mensagem.length > 1000 ||
        typeof item.criadaEm !== 'string' || !Number.isFinite(Date.parse(item.criadaEm)) ||
        typeof item.lida !== 'boolean' ||
        (item.recursoTipo !== null && (typeof item.recursoTipo !== 'string' || item.recursoTipo.length > 60)) ||
        (item.recursoId !== null && (typeof item.recursoId !== 'string' || item.recursoId.length > 80))) return null;
    items.push({
      id: item.id,
      titulo: item.titulo,
      mensagem: item.mensagem,
      criadaEm: item.criadaEm,
      lida: item.lida,
      recursoTipo: item.recursoTipo as string | null,
      recursoId: item.recursoId as string | null,
    });
  }
  return { items, page: page.page, size: page.size, total: page.total };
}
