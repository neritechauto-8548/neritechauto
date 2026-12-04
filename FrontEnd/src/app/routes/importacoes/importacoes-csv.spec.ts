import { compararCabecalhoCsv, percorrerCsv, protegerFormulaCsv, validarArquivoSelecionadoCsv, validarValorCampoCsv } from './importacoes-csv';

describe('leitor CSV de Importações', () => {
  it('percorre UTF-8 com BOM, campo escapado e quebra de linha entre aspas', async () => {
    const arquivo = new File([
      '\uFEFF"Código";"Descrição"\r\n' +
      'S-1;"Freio; revisão"\r\n' +
      'S-2;"Linha 1\r\nLinha 2"\r\n' +
      'S-3;"Aspas ""duplas"""',
    ], 'servicos.csv', { type: 'text/csv' });
    const lidas: Array<{ valores: string[]; numero: number }> = [];

    await percorrerCsv(arquivo, linha => { lidas.push(linha); });

    expect(lidas).toEqual([
      { valores: ['Código', 'Descrição'], numero: 1 },
      { valores: ['S-1', 'Freio; revisão'], numero: 2 },
      { valores: ['S-2', 'Linha 1\r\nLinha 2'], numero: 3 },
      { valores: ['S-3', 'Aspas "duplas"'], numero: 5 },
    ]);
  });

  it('rejeita aspas soltas, texto depois de fechar campo e aspas sem fechamento', async () => {
    const casos = [
      'A;va"lor\r\n',
      'A;"valor"x\r\n',
      'A;"valor sem fechamento',
    ];

    for (const conteudo of casos) {
      const arquivo = new File([conteudo], 'invalido.csv', { type: 'text/csv' });
      await expectAsync(percorrerCsv(arquivo, () => undefined)).toBeRejected();
    }
  });

  it('interrompe a leitura quando a validação pede parada após o cabeçalho', async () => {
    const arquivo = new File(['Código;Nome\n1;A\n2;B'], 'clientes.csv');
    const lidas: number[] = [];

    await percorrerCsv(arquivo, linha => {
      lidas.push(linha.numero);
      return false;
    });

    expect(lidas).toEqual([1]);
  });
});

describe('validação local de CSV de Importações', () => {
  it('recusa extensões incorretas, arquivos vazios e arquivos acima do limite inclusivo', () => {
    const limite = 200 * 1024 * 1024;
    expect(validarArquivoSelecionadoCsv({ name: 'clientes.txt', size: 10 }, limite)).toContain('.csv');
    expect(validarArquivoSelecionadoCsv({ name: 'vazio.csv', size: 0 }, limite)).toContain('vazio');
    expect(validarArquivoSelecionadoCsv({ name: 'limite.csv', size: limite }, limite)).toBeNull();
    expect(validarArquivoSelecionadoCsv({ name: 'grande.csv', size: limite + 1 }, limite)).toContain('200 MB');
  });

  it('neutraliza valores controlados pelo arquivo que poderiam virar fórmulas em planilhas', () => {
    expect(protegerFormulaCsv('=1+1')).toBe("'=1+1");
    expect(protegerFormulaCsv('  @SUM(A1:A2)')).toBe("'  @SUM(A1:A2)");
    expect(protegerFormulaCsv('texto')).toBe('texto');
  });

  it('compara cabeçalhos sem diferenciar caixa, acentos e espaços excedentes', () => {
    const campos = [{ nome: 'Código do Cliente', tipo: 'texto', obrigatorio: true }, { nome: 'Nome Fantasia', tipo: 'texto' }];
    expect(compararCabecalhoCsv([' codigo do cliente ', 'NOME   FANTASIA'], campos)).toEqual([]);
    expect(compararCabecalhoCsv(['Nome', 'Código'], campos)).toEqual([
      'Coluna 1: esperada “Código do Cliente”, recebida “Nome”.',
      'Coluna 2: esperada “Nome Fantasia”, recebida “Código”.',
    ]);
  });

  it('valida campos obrigatórios, limites, datas, documentos e valores enumerados', () => {
    expect(validarValorCampoCsv({ nome: 'Nome', tipo: 'texto · até 3 caracteres', obrigatorio: true }, '')).toBe('Campo obrigatório não informado.');
    expect(validarValorCampoCsv({ nome: 'Nome', tipo: 'texto · até 3 caracteres' }, 'quatro')).toBe('Máximo de 3 caracteres.');
    expect(validarValorCampoCsv({ nome: 'Data', tipo: 'data' }, '31/02/2026')).toBe('Use uma data válida no formato DD/MM/AAAA.');
    expect(validarValorCampoCsv({ nome: 'CPF', tipo: 'CPF · 11 dígitos' }, '52998224725')).toBeNull();
    expect(validarValorCampoCsv({ nome: 'CPF', tipo: 'CPF · 11 dígitos' }, '11111111111')).toContain('CPF válido');
    expect(validarValorCampoCsv({ nome: 'Email', tipo: 'email · até 255 caracteres' }, 'inválido')).toContain('email válido');
    expect(validarValorCampoCsv({ nome: 'Email', tipo: 'email · até 255 caracteres' }, 'qa@example.com')).toBeNull();
    expect(validarValorCampoCsv({ nome: 'CEP', tipo: 'CEP · 8 dígitos' }, '50000000')).toBeNull();
    expect(validarValorCampoCsv({ nome: 'CEP', tipo: 'CEP · 8 dígitos' }, '50000-000')).toBeNull();
    expect(validarValorCampoCsv({ nome: 'CEP', tipo: 'CEP · 8 dígitos' }, '5000')).toContain('CEP válido');
    expect(validarValorCampoCsv({ nome: 'Status', tipo: 'texto', detalhe: 'Aceita: L, A' }, 'P')).toContain('Valor não permitido');
  });
});
