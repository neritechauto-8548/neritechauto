function digito(modulo: number, pesos: number[], valores: number[]): number {
  const soma = valores.reduce((total, valor, indice) => total + valor * pesos[indice], 0);
  const resto = soma % modulo;
  return modulo - resto < 2 ? 0 : modulo - resto;
}

export function criarCpfSintetico(semente = Math.floor(Math.random() * 1_000_000_000)): string {
  const base = String(semente).padStart(9, '0').slice(-9).split('').map(Number);
  const primeiro = digito(11, [10, 9, 8, 7, 6, 5, 4, 3, 2], base);
  const segundo = digito(11, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2], [...base, primeiro]);
  return [...base, primeiro, segundo].join('');
}

export function criarCnpjSintetico(semente = Math.floor(Math.random() * 100_000_000)): string {
  const base = `${String(semente).padStart(8, '0').slice(-8)}0001`.split('').map(Number);
  const primeiro = digito(11, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2], base);
  const segundo = digito(11, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2], [...base, primeiro]);
  return [...base, primeiro, segundo].join('');
}

export function criarChaveExecucao(prefixo = 'TESTE_MVP'): string {
  const aleatorio = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefixo}_${Date.now()}_${aleatorio}`;
}

export function criarPlacaSintetica(): string {
  return `TST${String(Date.now()).slice(-4)}`;
}

export const fabricaDadosQa = {
  empresa: () => ({ nome: criarChaveExecucao('Empresa QA'), cnpj: criarCnpjSintetico() }),
  usuario: () => ({ nome: criarChaveExecucao('Usuario QA'), email: `${criarChaveExecucao('qa').toLowerCase()}@neritech.test` }),
  funcionario: () => ({ nome: criarChaveExecucao('Funcionario QA'), cpf: criarCpfSintetico() }),
  clientePessoaFisica: () => ({ nome: criarChaveExecucao('Cliente QA'), cpf: criarCpfSintetico() }),
  clientePessoaJuridica: () => ({ nome: criarChaveExecucao('Cliente PJ QA'), cnpj: criarCnpjSintetico() }),
  veiculo: () => ({ placa: criarPlacaSintetica(), chassi: criarChaveExecucao('CHASSI').slice(0, 17) }),
  produto: () => ({ descricao: criarChaveExecucao('Produto QA') }),
  fornecedor: () => ({ nome: criarChaveExecucao('Fornecedor QA'), cnpj: criarCnpjSintetico() }),
  seguradora: () => ({ nome: criarChaveExecucao('Seguradora QA'), cnpj: criarCnpjSintetico() }),
  transportadora: () => ({ nome: criarChaveExecucao('Transportadora QA'), cnpj: criarCnpjSintetico() }),
  orcamento: () => ({ referencia: criarChaveExecucao('Orcamento QA') }),
  ordemServico: () => ({ referencia: criarChaveExecucao('OS QA') }),
  compra: () => ({ referencia: criarChaveExecucao('Compra QA') }),
  venda: () => ({ referencia: criarChaveExecucao('Venda QA') }),
  movimentacaoFinanceira: () => ({ referencia: criarChaveExecucao('Movimento QA') }),
};
