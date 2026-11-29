const ddds = new Set(
  '11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 41 42 43 44 45 46 47 48 49 51 53 54 55 61 62 63 64 65 66 67 68 69 71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 91 92 93 94 95 96 97 98 99'.split(' '),
);

export function normalizarNome(valor: string) {
  return valor.trim().replace(/\s+/g, ' ');
}

function telefoneNacional(valor: string) {
  const digitos = valor.replace(/\D/g, '');
  return /^55\d{10,11}$/.test(digitos) ? digitos.slice(2) : digitos;
}

export function formatarTelefone(valor: string) {
  if (!/^[+\d().\s-]*$/.test(valor)) return valor;
  const digitos = telefoneNacional(valor);
  if (digitos.length > 11) return valor;
  if (digitos.length <= 2) return digitos;
  const numero = digitos.slice(2);
  const prefixo = numero.length === 9 ? 5 : 4;
  const sufixo = numero.slice(prefixo);
  return `(${digitos.slice(0, 2)}) ${numero.slice(0, prefixo)}${sufixo ? '-' + sufixo : ''}`;
}

export function telefoneValido(valor: string) {
  if (!/^[+\d().\s-]+$/.test(valor)) return false;
  const numero = telefoneNacional(valor);
  return ddds.has(numero.slice(0, 2)) && /^(?:[2-5]\d{7}|9\d{8})$/.test(numero.slice(2));
}

function documentoLimpo(valor: string) {
  return valor.replace(/[./\s-]/g, '').toUpperCase();
}

export function formatarDocumento(valor: string) {
  if (!/^[a-zA-Z0-9./\s-]*$/.test(valor)) return valor;
  const documento = documentoLimpo(valor);
  if (!/^[A-Z0-9]{0,14}$/.test(documento)) return valor;
  if (/^[0-9]{0,11}$/.test(documento)) {
    return documento.replace(/^(\d{3})(?=\d)/, '$1.')
      .replace(/^(\d{3}\.\d{3})(?=\d)/, '$1.')
      .replace(/^(\d{3}\.\d{3}\.\d{3})(?=\d)/, '$1-');
  }
  return documento.replace(/^(\w{2})(?=\w)/, '$1.')
    .replace(/^(\w{2}\.\w{3})(?=\w)/, '$1.')
    .replace(/^(\w{2}\.\w{3}\.\w{3})(?=\w)/, '$1/')
    .replace(/^(\w{2}\.\w{3}\.\w{3}\/\w{4})(?=\w)/, '$1-');
}

function digitoVerificador(base: string, pesos: number[]) {
  const soma = [...base].reduce((total, caractere, indice) =>
    total + (caractere.charCodeAt(0) - 48) * pesos[indice], 0);
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

export function documentoValido(valor: string) {
  if (!/^[a-zA-Z0-9./\s-]+$/.test(valor)) return false;
  const documento = documentoLimpo(valor);
  if (/^\d{11}$/.test(documento) && !/^(\d)\1+$/.test(documento)) {
    const base = documento.slice(0, 9);
    const primeiro = digitoVerificador(base, [10, 9, 8, 7, 6, 5, 4, 3, 2]);
    const segundo = digitoVerificador(base + primeiro, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
    return documento.endsWith(`${primeiro}${segundo}`);
  }
  if (!/^[A-Z0-9]{12}\d{2}$/.test(documento)) return false;
  const base = documento.slice(0, 12);
  if (new Set(base).size === 1) return false;
  const primeiro = digitoVerificador(base, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const segundo = digitoVerificador(base + primeiro, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return documento.endsWith(`${primeiro}${segundo}`);
}
