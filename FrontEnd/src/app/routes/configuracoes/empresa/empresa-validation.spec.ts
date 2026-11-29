import {
  emailEmpresaValido,
  formatarCepBrasil,
  formatarTelefoneBrasil,
  normalizarCepBrasil,
  normalizarEmailEmpresa,
  normalizarTelefoneBrasil,
  siteHttpValido
} from './empresa-validation';

describe('validações da tela Empresa', () => {
  it('normaliza e valida e-mails sem exigir um TLD público', () => {
    expect(normalizarEmailEmpresa('  Contato+Oficina@Exemplo.Local  ')).toBe('contato+oficina@exemplo.local');
    expect(emailEmpresaValido(' contato@oficina.com.br ')).toBeTrue();
    expect(emailEmpresaValido('contato@localhost')).toBeTrue();
    expect(emailEmpresaValido('contato@@oficina.com')).toBeFalse();
    expect(emailEmpresaValido('contato oficina@oficina.com')).toBeFalse();
    expect(emailEmpresaValido(`a${'x'.repeat(160)}@oficina.com`)).toBeFalse();
    expect(emailEmpresaValido(`a${'x'.repeat(120)}@oficina.com`, 120)).toBeFalse();
  });

  it('aceita telefone fixo, celular e prefixo brasileiro e mascara sem truncar a edição', () => {
    expect(normalizarTelefoneBrasil('(85) 3244-1010')).toBe('8532441010');
    expect(normalizarTelefoneBrasil('+55 (85) 99999-1010')).toBe('85999991010');
    expect(normalizarTelefoneBrasil('(00) 99999-1010')).toBeNull();
    expect(normalizarTelefoneBrasil('(85) 1234-5678')).toBeNull();
    expect(normalizarTelefoneBrasil('(85) 99999-10101')).toBeNull();
    expect(formatarTelefoneBrasil('85999991010')).toBe('(85) 99999-1010');
    expect(formatarTelefoneBrasil('8532441010')).toBe('(85) 3244-1010');
  });

  it('normaliza CEP para oito dígitos e aceita preenchimento manual', () => {
    expect(normalizarCepBrasil('60000-001')).toBe('60000001');
    expect(normalizarCepBrasil('60000001')).toBe('60000001');
    expect(normalizarCepBrasil('6000-001')).toBeNull();
    expect(normalizarCepBrasil('60000/001')).toBeNull();
    expect(formatarCepBrasil('60000001')).toBe('60000-001');
  });

  it('aceita somente URL HTTP(S) com host e sem credenciais embutidas', () => {
    expect(siteHttpValido(' https://oficina.local/empresa ')).toBeTrue();
    expect(siteHttpValido('http://localhost:4200')).toBeTrue();
    expect(siteHttpValido('javascript:alert(1)')).toBeFalse();
    expect(siteHttpValido('https://usuario:senha@oficina.com')).toBeFalse();
    expect(siteHttpValido('https://')).toBeFalse();
  });
});
