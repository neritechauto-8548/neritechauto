export type LinhaCsv = { valores: string[]; numero: number };
export type CampoCsv = { nome: string; tipo: string; obrigatorio?: boolean; detalhe?: string };

export function validarArquivoSelecionadoCsv(arquivo: Pick<File, 'name' | 'size'>, tamanhoMaximo: number): string | null {
  if (!arquivo.name.toLocaleLowerCase('pt-BR').endsWith('.csv')) return 'Selecione um arquivo com extensão .csv.';
  if (arquivo.size === 0) return 'O arquivo está vazio.';
  if (arquivo.size > tamanhoMaximo) return `O arquivo excede o limite de ${Math.floor(tamanhoMaximo / (1024 * 1024))} MB.`;
  return null;
}

export function protegerFormulaCsv(valor: string): string {
  return /^[\s\u0000-\u001f]*[=+\-@]/.test(valor) ? `'${valor}` : valor;
}

export function normalizarCabecalhoCsv(valor: string): string {
  return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');
}

export function compararCabecalhoCsv(cabecalho: string[], campos: CampoCsv[]): string[] {
  const erros: string[] = [];
  const maior = Math.max(cabecalho.length, campos.length);
  for (let indice = 0; indice < maior; indice++) {
    const esperado = campos[indice]?.nome;
    const recebido = cabecalho[indice];
    if (!esperado) erros.push(`Coluna ${indice + 1}: coluna extra “${recebido}”.`);
    else if (recebido === undefined) erros.push(`Coluna ${indice + 1}: esperada “${esperado}”, mas está ausente.`);
    else if (normalizarCabecalhoCsv(recebido) !== normalizarCabecalhoCsv(esperado)) {
      erros.push(`Coluna ${indice + 1}: esperada “${esperado}”, recebida “${recebido}”.`);
    }
  }
  return erros;
}

function cpfValido(valor: string): boolean {
  const digitos = valor.replace(/\D/g, '');
  if (digitos.length !== 11 || /^(\d)\1{10}$/.test(digitos)) return false;
  const calcular = (tamanho: number): number => {
    const soma = [...digitos.slice(0, tamanho)].reduce((total, digito, indice) => total + Number(digito) * (tamanho + 1 - indice), 0);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return calcular(9) === Number(digitos[9]) && calcular(10) === Number(digitos[10]);
}

function cnpjValido(valor: string): boolean {
  const digitos = valor.replace(/\D/g, '');
  if (digitos.length !== 14 || /^(\d)\1{13}$/.test(digitos)) return false;
  const calcular = (base: string, pesos: number[]): number => {
    const resto = [...base].reduce((total, digito, indice) => total + Number(digito) * pesos[indice], 0) % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  const primeiro = calcular(digitos.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const segundo = calcular(digitos.slice(0, 12) + primeiro, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return primeiro === Number(digitos[12]) && segundo === Number(digitos[13]);
}

function dataValida(valor: string): boolean {
  const partes = valor.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!partes) return false;
  const [, dia, mes, ano] = partes;
  const data = new Date(Number(ano), Number(mes) - 1, Number(dia));
  return data.getFullYear() === Number(ano) && data.getMonth() === Number(mes) - 1 && data.getDate() === Number(dia);
}

/** Valida formato e regras declaradas no catálogo; não substitui as regras do servidor. */
export function validarValorCampoCsv(campo: CampoCsv, valor: string): string | null {
  const conteudo = valor.trim();
  if (campo.obrigatorio && !conteudo) return 'Campo obrigatório não informado.';
  if (!conteudo) return null;

  const limite = campo.tipo.match(/até\s+(\d+)\s+caracteres/i);
  if (limite && valor.length > Number(limite[1])) return `Máximo de ${limite[1]} caracteres.`;
  if (/^email\b/i.test(campo.tipo) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(conteudo)) {
    return 'Informe um email válido.';
  }
  if (/^CEP\b/i.test(campo.tipo) && !/^\d{5}-?\d{3}$/.test(conteudo)) {
    return 'Informe um CEP válido com 8 dígitos.';
  }

  if (/CPF ou CNPJ/i.test(campo.tipo)) {
    if (!cpfValido(conteudo) && !cnpjValido(conteudo)) return 'Informe um CPF ou CNPJ válido.';
  } else if (/\bCPF\b/i.test(campo.nome) || /CPF · 11 dígitos/i.test(campo.tipo)) {
    if (!cpfValido(conteudo)) return 'Informe um CPF válido com 11 dígitos.';
  } else if (/\bCNPJ\b/i.test(campo.nome) || /CNPJ · 14 dígitos/i.test(campo.tipo)) {
    if (!cnpjValido(conteudo)) return 'Informe um CNPJ válido com 14 dígitos.';
  }

  const quantidadeDigitos = campo.tipo.match(/(?:dígitos|código) · (\d+) dígitos/i);
  if (quantidadeDigitos && !new RegExp(`^\\d{${quantidadeDigitos[1]}}$`).test(conteudo)) {
    return `Informe exatamente ${quantidadeDigitos[1]} dígitos.`;
  }
  if (/\bdata\b/i.test(campo.tipo) && !dataValida(conteudo)) return 'Use uma data válida no formato DD/MM/AAAA.';
  if (/número inteiro/i.test(campo.tipo) && !/^-?\d+$/.test(conteudo)) return 'Informe um número inteiro.';
  if (/número decimal/i.test(campo.tipo) && !/^-?\d+(?:[.,]\d+)?$/.test(conteudo)) return 'Informe um número decimal sem separador de milhar.';

  const permitidos = campo.detalhe?.match(/Aceita:\s*(.+)$/i)?.[1]
    .split(',').map(item => normalizarCabecalhoCsv(item.replace(/[.;]$/, ''))).filter(Boolean);
  if (permitidos?.length && !permitidos.includes(normalizarCabecalhoCsv(conteudo))) {
    return `Valor não permitido. Opções: ${campo.detalhe?.match(/Aceita:\s*(.+)$/i)?.[1]}.`;
  }
  return null;
}

/** Lê registros sem carregar o arquivo inteiro na memória. Os modelos do centro usam ponto e vírgula. */
export async function percorrerCsv(
  arquivo: File,
  aoLerLinha: (linha: LinhaCsv) => void | boolean,
): Promise<void> {
  const leitor = arquivo.stream().getReader();
  const decodificador = new TextDecoder('utf-8');
  let restante = '';
  let campo = '';
  let colunas: string[] = [];
  let entreAspas = false;
  let aposAspas = false;
  let ignorarLf = false;
  let primeiraCaracter = true;
  let numeroLinha = 1;
  let inicioRegistro = 1;
  let registroTemConteudo = false;
  let pararLeitura = false;

  const concluirRegistro = (): void => {
    colunas.push(campo);
    campo = '';
    if (aoLerLinha({ valores: colunas, numero: inicioRegistro }) === false) pararLeitura = true;
    colunas = [];
    registroTemConteudo = false;
    inicioRegistro = numeroLinha + 1;
  };

  try {
    while (true) {
      const { value, done } = await leitor.read();
      restante += decodificador.decode(value ?? new Uint8Array(), { stream: !done });
      let indice = 0;

      while (indice < restante.length && !pararLeitura) {
        const caractere = restante[indice];
        if (primeiraCaracter) {
          primeiraCaracter = false;
          if (caractere === '\uFEFF') { indice++; continue; }
        }

        if (ignorarLf) {
          ignorarLf = false;
          if (caractere === '\n') { indice++; continue; }
        }

        if (entreAspas) {
          if (caractere === '"') {
            if (indice + 1 >= restante.length && !done) break;
            if (restante[indice + 1] === '"') {
              campo += '"';
              indice += 2;
              continue;
            }
            entreAspas = false;
            aposAspas = true;
            indice++;
            continue;
          }
          campo += caractere;
          if (caractere === '\n') numeroLinha++;
          indice++;
          continue;
        }

        if (aposAspas && caractere !== ';' && caractere !== '\r' && caractere !== '\n') {
          if (caractere === ' ' || caractere === '\t') { indice++; continue; }
          throw new Error(`Caractere inesperado após aspas na linha ${numeroLinha}.`);
        }

        if (caractere === '"') {
          if (campo.trim() !== '') throw new Error(`Aspas fora do início do campo na linha ${numeroLinha}.`);
          campo = '';
          entreAspas = true;
          aposAspas = false;
          registroTemConteudo = true;
          indice++;
        } else if (caractere === ';') {
          colunas.push(campo);
          campo = '';
          aposAspas = false;
          registroTemConteudo = true;
          indice++;
        } else if (caractere === '\r' || caractere === '\n') {
          if (caractere === '\r') ignorarLf = true;
          if (registroTemConteudo || campo !== '' || colunas.length > 0) concluirRegistro();
          numeroLinha++;
          inicioRegistro = numeroLinha;
          aposAspas = false;
          indice++;
        } else {
          campo += caractere;
          if (caractere.trim() !== '') registroTemConteudo = true;
          aposAspas = false;
          indice++;
        }
      }

      restante = restante.slice(indice);
      if (pararLeitura) {
        await leitor.cancel();
        break;
      }
      if (done) break;
      // O limite por chunk permite que a interface atualize durante arquivos grandes.
      await new Promise<void>(resolver => setTimeout(resolver, 0));
    }

    if (!pararLeitura && entreAspas) throw new Error(`Aspas não foram fechadas antes do fim do arquivo (linha ${numeroLinha}).`);
    if (!pararLeitura && (registroTemConteudo || campo !== '' || colunas.length > 0)) concluirRegistro();
  } catch (erro) {
    await leitor.cancel(erro).catch(() => undefined);
    throw erro;
  } finally {
    leitor.releaseLock();
  }
}
