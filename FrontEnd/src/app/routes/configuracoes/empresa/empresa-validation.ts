const DDD_BRASILEIROS = new Set([
  '11', '12', '13', '14', '15', '16', '17', '18', '19',
  '21', '22', '24', '27', '28',
  '31', '32', '33', '34', '35', '37', '38',
  '41', '42', '43', '44', '45', '46', '47', '48', '49',
  '51', '53', '54', '55', '61', '62', '63', '64', '65', '66', '67', '68', '69',
  '71', '73', '74', '75', '77', '79',
  '81', '82', '83', '84', '85', '86', '87', '88', '89',
  '91', '92', '93', '94', '95', '96', '97', '98', '99'
]);

export function normalizarEmailEmpresa(valor: string | null | undefined): string | null {
  const email = valor?.trim().toLowerCase() ?? '';
  return email || null;
}

export function emailEmpresaValido(valor: string | null | undefined, tamanhoMaximo = 160): boolean {
  if (valor == null || valor.trim() === '') return true;
  const email = valor.trim();
  if (email.length > tamanhoMaximo || /\s/.test(email)) return false;
  const arroba = email.indexOf('@');
  if (arroba <= 0 || arroba !== email.lastIndexOf('@') || arroba === email.length - 1) return false;
  const local = email.slice(0, arroba);
  const dominio = email.slice(arroba + 1);
  return !local.startsWith('.') && !local.endsWith('.') && !local.includes('..')
    && !dominio.startsWith('.') && !dominio.endsWith('.') && !dominio.includes('..');
}

export function normalizarTelefoneBrasil(valor: string | null | undefined): string | null {
  const texto = valor?.trim() ?? '';
  if (!texto) return null;
  if (!/^[+\d().\s-]+$/.test(texto)) return null;

  let digitos = texto.replace(/\D/g, '');
  if ((digitos.length === 12 || digitos.length === 13) && digitos.startsWith('55')) {
    digitos = digitos.slice(2);
  }
  if (digitos.length !== 10 && digitos.length !== 11) return null;
  if (!DDD_BRASILEIROS.has(digitos.slice(0, 2))) return null;

  const assinante = digitos.slice(2);
  if (assinante.length === 8 && !/^[2-5]\d{7}$/.test(assinante)) return null;
  if (assinante.length === 9 && !/^9\d{8}$/.test(assinante)) return null;
  return digitos;
}

export function formatarTelefoneBrasil(valor: string | null | undefined): string {
  let digitos = (valor ?? '').replace(/\D/g, '');
  if ((digitos.length === 12 || digitos.length === 13) && digitos.startsWith('55')) digitos = digitos.slice(2);
  digitos = digitos.slice(0, 11);
  if (digitos.length <= 2) return digitos;

  const ddd = digitos.slice(0, 2);
  const assinante = digitos.slice(2);
  if (assinante.length <= 4) return `(${ddd}) ${assinante}`;
  if (digitos.length <= 10) return `(${ddd}) ${assinante.slice(0, 4)}-${assinante.slice(4)}`;
  return `(${ddd}) ${assinante.slice(0, 5)}-${assinante.slice(5)}`;
}

export function normalizarCepBrasil(valor: string | null | undefined): string | null {
  const texto = valor?.trim() ?? '';
  if (!texto) return null;
  if (!/^\d{5}-?\d{3}$/.test(texto)) return null;
  return texto.replace('-', '');
}

export function formatarCepBrasil(valor: string | null | undefined): string {
  const digitos = (valor ?? '').replace(/\D/g, '').slice(0, 8);
  return digitos.length > 5 ? `${digitos.slice(0, 5)}-${digitos.slice(5)}` : digitos;
}

export function siteHttpValido(valor: string | null | undefined): boolean {
  if (valor == null || valor.trim() === '') return true;
  try {
    const url = new URL(valor.trim());
    return (url.protocol === 'http:' || url.protocol === 'https:')
      && !!url.hostname && !url.username && !url.password;
  } catch {
    return false;
  }
}
