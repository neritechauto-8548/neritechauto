import { isValidCnpj, isValidCpf } from './validators';

function cnpjComDigitos(base: string): string {
  const calcular = (valor: string, pesos: number[]): number => {
    const soma = [...valor].reduce((total, caractere, indice) => {
      const numero = /\d/.test(caractere) ? Number(caractere) : caractere.charCodeAt(0) - 48;
      return total + numero * pesos[indice];
    }, 0);
    const resto = soma % 11;
    const digito = 11 - resto;
    return digito >= 10 ? 0 : digito;
  };
  const primeiro = calcular(base, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const segundo = calcular(base + primeiro, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return `${base}${primeiro}${segundo}`;
}

describe('validadores de documentos brasileiros', () => {
  it('aceita CPF válido e rejeita DV errado, repetição e formato incompleto', () => {
    expect(isValidCpf('529.982.247-25')).toBeTrue();
    expect(isValidCpf('529.982.247-26')).toBeFalse();
    expect(isValidCpf('111.111.111-11')).toBeFalse();
    expect(isValidCpf('529.982')).toBeFalse();
    expect(isValidCpf('529x982x247-25')).toBeFalse();
  });

  it('aceita CNPJ numérico e alfanumérico válidos e rejeita DV ou formato inválido', () => {
    const cnpjAlfanumerico = cnpjComDigitos('AB12CD34EF56');
    expect(isValidCnpj('11.222.333/0001-81')).toBeTrue();
    expect(isValidCnpj(`${cnpjAlfanumerico.slice(0, 2)}.${cnpjAlfanumerico.slice(2, 5)}.${cnpjAlfanumerico.slice(5, 8)}/${cnpjAlfanumerico.slice(8, 12)}-${cnpjAlfanumerico.slice(12)}`)).toBeTrue();
    expect(isValidCnpj(`${cnpjAlfanumerico.slice(0, 13)}9`)).toBeFalse();
    expect(isValidCnpj('00.000.000/0000-00')).toBeFalse();
    expect(isValidCnpj('AB12CD34EF5')).toBeFalse();
    expect(isValidCnpj('AB12@D34EF5600')).toBeFalse();
  });
});
