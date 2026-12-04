import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AfterViewInit, Component, inject, OnDestroy, ViewChild } from '@angular/core';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { CdkPortal } from '@angular/cdk/portal';
import { ActivatedRoute, Router } from '@angular/router';

type TipoImportacao = {
  nome: string;
  subtitulo: string;
  icone: string;
  limite: string;
  campos: { nome: string; tipo: string; obrigatorio?: boolean; detalhe?: string }[];
  orientacoes?: string[];
};

@Component({
  selector: 'app-importacoes-visual',
  standalone: true,
  imports: [CommonModule, FormsModule, CdkPortal],
  templateUrl: './importacoes-visual.html',
  styleUrl: './importacoes-visual.scss',
})
export class ImportacoesVisual implements AfterViewInit, OnDestroy {
  private readonly rota = inject(ActivatedRoute);
  private readonly roteador = inject(Router);
  private readonly sobreposicao = inject(Overlay);
  readonly referenciaTela = this.rota.snapshot.queryParamMap.get('ref') ?? '';
  private referenciaSobreposicao?: OverlayRef;
  private rotaAoFechar = '/home';

  @ViewChild(CdkPortal) private portalImportacoes!: CdkPortal;

  readonly tipos: TipoImportacao[] = [
    { nome: 'Clientes', subtitulo: 'Importe cadastros de clientes em massa', icone: 'group', limite: 'Até 50.000 linhas', campos: [
      { nome: 'Código do Cliente', tipo: 'texto · até 50 caracteres', obrigatorio: true }, { nome: 'Nome', tipo: 'texto · até 115 caracteres', obrigatorio: true },
      { nome: 'Nome Fantasia', tipo: 'texto · até 100 caracteres' }, { nome: 'CPF/CNPJ', tipo: 'CPF ou CNPJ', obrigatorio: true },
      { nome: 'RG', tipo: 'texto · até 25 caracteres' }, { nome: 'Inscrição Estadual', tipo: 'texto · até 25 caracteres' },
      { nome: 'Celular', tipo: 'telefone · até 100 caracteres' }, { nome: 'Telefone', tipo: 'telefone · até 100 caracteres' },
      { nome: 'Descrição do Endereço', tipo: 'texto · até 100 caracteres' }, { nome: 'CEP', tipo: 'CEP · 8 dígitos' },
      { nome: 'Logradouro', tipo: 'texto · até 100 caracteres' }, { nome: 'Número', tipo: 'texto · até 60 caracteres' },
      { nome: 'Complemento', tipo: 'texto · até 100 caracteres' }, { nome: 'Bairro', tipo: 'texto · até 100 caracteres' },
      { nome: 'Cidade', tipo: 'texto · até 35 caracteres' }, { nome: 'UF', tipo: 'UF · até 2 caracteres', detalhe: 'Aceita AC, AL, AM, AP, BA, CE, DF, ES, GO, MA, MG, MS, MT, PA, PB, PE, PI, PR, RJ, RN, RO, RR, RS, SC, SE, SP, TO' },
      { nome: 'Data de Cadastro', tipo: 'data' }, { nome: 'Data de Aniversário', tipo: 'data' }, { nome: 'Observações', tipo: 'texto' },
    ] },
    { nome: 'Fornecedores', subtitulo: 'Importe cadastros de fornecedores em massa', icone: 'store', limite: 'Até 50.000 linhas', campos: [
      { nome: 'Nome', tipo: 'texto · até 255 caracteres', obrigatorio: true }, { nome: 'Nome Fantasia', tipo: 'texto · até 255 caracteres' },
      { nome: 'CPF', tipo: 'CPF · 11 dígitos' }, { nome: 'CNPJ', tipo: 'CNPJ · 14 dígitos' }, { nome: 'Inscrição Estadual', tipo: 'texto · até 30 caracteres' },
      { nome: 'Celular', tipo: 'telefone · até 100 caracteres' }, { nome: 'Telefone', tipo: 'telefone · até 100 caracteres' }, { nome: 'CEP', tipo: 'CEP · 8 dígitos' },
      { nome: 'Logradouro', tipo: 'texto · até 255 caracteres' }, { nome: 'Número', tipo: 'texto · até 60 caracteres' }, { nome: 'Complemento', tipo: 'texto · até 255 caracteres' },
      { nome: 'Bairro', tipo: 'texto · até 100 caracteres' }, { nome: 'Cidade', tipo: 'texto · até 35 caracteres' }, { nome: 'UF', tipo: 'UF · até 2 caracteres' }, { nome: 'Observações', tipo: 'texto · até 500 caracteres' },
    ] },
    { nome: 'Veículos', subtitulo: 'Importe cadastros de veículos em massa', icone: 'directions_car', limite: 'Até 50.000 linhas', campos: [
      { nome: 'Código do Cliente', tipo: 'texto · até 50 caracteres', obrigatorio: true }, { nome: 'Placa', tipo: 'texto · até 7 caracteres', obrigatorio: true },
      { nome: 'Marca', tipo: 'texto · até 30 caracteres', obrigatorio: true }, { nome: 'Modelo', tipo: 'texto · até 255 caracteres', obrigatorio: true },
      { nome: 'Ano de Fabricação', tipo: 'número inteiro · 4 dígitos', obrigatorio: true }, { nome: 'Ano do Modelo', tipo: 'número inteiro · 4 dígitos', obrigatorio: true },
      { nome: 'Cor', tipo: 'texto', obrigatorio: true, detalhe: 'Aceita: Branco, Preto, Vermelho, Azul, Amarelo, Prata, Bege, Cinza, Dourado, Laranja, Marrom, Rosa, Roxo, Verde, Indefinida, Fantasia, Grená' },
      { nome: 'Combustível', tipo: 'texto · até 20 caracteres', obrigatorio: true },
    ] },
    { nome: 'Serviços', subtitulo: 'Importe o catálogo de serviços em massa', icone: 'build', limite: 'Até 50.000 linhas', campos: [
      { nome: 'Código do Serviço', tipo: 'texto · até 50 caracteres', obrigatorio: true }, { nome: 'Descrição', tipo: 'texto · até 200 caracteres', obrigatorio: true },
      { nome: 'Unidade', tipo: 'texto · até 5 caracteres', obrigatorio: true }, { nome: 'Área', tipo: 'texto · até 200 caracteres' },
      { nome: 'Subárea', tipo: 'texto · até 200 caracteres' }, { nome: 'Tempo', tipo: 'número decimal' }, { nome: 'Código Temporário (Referência)', tipo: 'texto · até 200 caracteres' }, { nome: 'Observação', tipo: 'texto · até 700 caracteres' },
    ], orientacoes: ['Código do Serviço, Descrição e Unidade são obrigatórios.', 'O Código do Serviço é o código do sistema de origem; é por ele que os preços encontram o serviço, e reenviar um código já importado e ativo falha.', 'Unidade aceita até 5 caracteres; use as siglas da tabela: Hr, Horas, Mi, Minutos, D, Dias, Sm, Semanas, Me ou Meses para a unidade aparecer no cadastro.', 'Área e Subárea são nomes, criadas se não existirem; subárea em branco recebe o nome da área; as duas em branco viram “PADRÃO”, e um nome que só existe inativo é recusado.', 'Tempo é opcional, em horas decimais com até 2 casas (1,5 = uma hora e meia).', 'Vida útil e Km de manutenção ficam em branco.', 'Para importar os preços junto, valide os serviços e, na Revisão, envie o arquivo de preços antes de confirmar.'] },
    { nome: 'Peças', subtitulo: 'Importe o catálogo de peças em massa', icone: 'inventory_2', limite: 'Até 50.000 linhas', campos: [
      { nome: 'Código do Produto', tipo: 'texto · até 50 caracteres', obrigatorio: true }, { nome: 'Nome', tipo: 'texto · até 200 caracteres', obrigatorio: true }, { nome: 'Código de Barras', tipo: 'texto · até 50 caracteres', obrigatorio: true }, { nome: 'Unidade (Sigla)', tipo: 'texto · até 20 caracteres', obrigatorio: true },
      { nome: 'Grupo', tipo: 'texto · até 200 caracteres' }, { nome: 'Subgrupo', tipo: 'texto · até 200 caracteres' }, { nome: 'Fabricante', tipo: 'texto · até 200 caracteres' }, { nome: 'Código de Fabricante', tipo: 'texto · até 50 caracteres' },
      { nome: 'Ncm', tipo: 'dígitos · 8 dígitos' }, { nome: 'CFOP', tipo: 'dígitos · 4 dígitos' }, { nome: 'Código ANP', tipo: 'texto · até 9 caracteres' }, { nome: 'Descrição ANP', tipo: 'texto · até 95 caracteres' }, { nome: 'Observações', tipo: 'texto · até 1000 caracteres' }, { nome: 'Origem da Mercadoria', tipo: 'texto', detalhe: 'Aceita os códigos da origem da mercadoria' },
    ], orientacoes: ['Código do Produto, Nome, Código de Barras e Unidade (Sigla) são obrigatórios.', 'O Código do Produto é o código do sistema de origem; é por ele que os preços encontram a peça, e reenviar um código já importado e ativo falha. Peças cadastradas pela tela não são comparadas.', 'Sem código de barras real, digite SEM GTIN (pode se repetir). Outro código de barras não pode se repetir no arquivo.', 'Unidade (Sigla) aceita até 20 caracteres (UN, PC, LT, KG...).', 'Grupo, Subgrupo e Fabricante são nomes; grupos novos são criados; subgrupo em branco recebe o nome do grupo, os dois em branco viram “PADRÃO”, fabricante em branco vira “OUTROS”, e um nome que só existe inativo é recusado. Um fabricante novo passa a valer para todas as matrizes.', 'NCM com 8 dígitos, cadastrado e ativo nesta matriz; CFOP com 4 dígitos, existente na tabela.', 'Origem da Mercadoria aceita só os valores da lista (o texto oficial ou só o dígito).', 'Para importar preços e estoque junto, valide as peças e, na Revisão, envie o arquivo de preços antes de confirmar.'] },
    { nome: 'NCM', subtitulo: 'Importe e atualize códigos fiscais de mercadorias', icone: '123', limite: 'Até 5.000 linhas', campos: [
      { nome: 'NCM', tipo: 'dígitos · 8 dígitos', obrigatorio: true }, { nome: 'Descrição', tipo: 'texto · até 300 caracteres' }, { nome: 'Cest', tipo: 'dígitos · 7 dígitos' }, { nome: 'Cst_icms', tipo: 'código · 2 dígitos', detalhe: 'Aceita: 00, 10, 20, 30, 40, 41, 50, 51, 60, 70, 90' },
      { nome: 'Alíquota_ICMS', tipo: 'número decimal' }, { nome: 'Cst_icms_entrada', tipo: 'código · 2 dígitos', detalhe: 'Aceita: 00, 10, 20, 30, 40, 41, 50, 51, 60, 70, 90' }, { nome: 'Csosn_icms', tipo: 'código · 3 dígitos', detalhe: 'Aceita: 101, 102, 103, 201, 202, 203, 300, 400, 500, 900' }, { nome: 'Cst_pis', tipo: 'código · 2 dígitos', detalhe: 'Aceita: 01, 02, 03, 04, 05, 06, 07, 08, 09, 49, 50, 51, 52, 53, 54, 55, 56, 60, 61, 62, 63, 64, 65, 66, 67, 70, 71, 72, 73, 74, 75, 98, 99' },
      { nome: 'Alíquota_PIS', tipo: 'número decimal' }, { nome: 'Cst_pis_entrada', tipo: 'código · 2 dígitos', detalhe: 'Aceita: 01, 02, 03, 04, 05, 06, 07, 08, 09, 49, 50, 51, 52, 53, 54, 55, 56, 60, 61, 62, 63, 64, 65, 66, 67, 70, 71, 72, 73, 74, 75, 98, 99' }, { nome: 'Cst_cofins', tipo: 'código · 2 dígitos', detalhe: 'Aceita: 01, 02, 03, 04, 05, 06, 07, 08, 09, 49, 50, 51, 52, 53, 54, 55, 56, 60, 61, 62, 63, 64, 65, 66, 67, 70, 71, 72, 73, 74, 75, 98, 99' }, { nome: 'Alíquota_COFINS', tipo: 'número decimal' },
      { nome: 'Cst_cofins_entrada', tipo: 'código · 2 dígitos', detalhe: 'Aceita: 01, 02, 03, 04, 05, 06, 07, 08, 09, 49, 50, 51, 52, 53, 54, 55, 56, 60, 61, 62, 63, 64, 65, 66, 67, 70, 71, 72, 73, 74, 75, 98, 99' }, { nome: 'Cst_ipi', tipo: 'código · 2 dígitos', detalhe: 'Aceita: 00, 01, 02, 03, 04, 05, 49, 50, 51, 52, 53, 54, 55, 99' }, { nome: 'Cst_ipi_entrada', tipo: 'código · 2 dígitos', detalhe: 'Aceita: 00, 01, 02, 03, 04, 05, 49, 50, 51, 52, 53, 54, 55, 99' }, { nome: 'CST IBS/CBS', tipo: 'dígitos · 3 dígitos' },
      { nome: 'Classificação Tributária IBS/CBS', tipo: 'dígitos · 6 dígitos' }, { nome: 'Alíquota Padrão do IBS por UF', tipo: 'número decimal' }, { nome: 'Alíquota da CBS', tipo: 'número decimal' },
    ] },
    { nome: 'Plano de contas', subtitulo: 'Importe contas pai e filhas do plano de contas em massa', icone: 'account_tree', limite: 'Até 5.000 linhas', campos: [
      { nome: 'Código', tipo: 'texto · até 9 caracteres', obrigatorio: true }, { nome: 'Descrição', tipo: 'texto · até 255 caracteres', obrigatorio: true }, { nome: 'Receita/Despesa', tipo: 'texto', detalhe: 'Aceita: R, D', obrigatorio: true },
    ], orientacoes: ['O código segue uma de duas máscaras: conta pai (1000.) ou conta filha (1000.0001). Receita/Despesa aceita só a letra R ou D. Cada conta filha precisa da conta pai no mesmo arquivo, em qualquer ordem, ou já cadastrada e ativa nesta matriz.'] },
    { nome: 'Financeiro', subtitulo: 'Importe o histórico de contas a pagar e a receber em massa', icone: 'receipt', limite: 'Até 100.000 linhas', campos: [
      { nome: 'Código do Lançamento', tipo: 'número inteiro', obrigatorio: true }, { nome: 'Código da Empresa', tipo: 'número inteiro', obrigatorio: true }, { nome: 'CNPJ da Empresa Responsável', tipo: 'texto · até 14 caracteres', obrigatorio: true }, { nome: 'Usuário/Funcionário', tipo: 'texto · até 255 caracteres' },
      { nome: 'Cliente/Fornecedor', tipo: 'texto · até 255 caracteres' }, { nome: 'Centro de Custo', tipo: 'texto · até 255 caracteres' }, { nome: 'Plano de Contas', tipo: 'texto · até 255 caracteres' }, { nome: 'Tipo de Lançamento', tipo: 'texto', detalhe: 'Aceita: PAGAR, RECEBER', obrigatorio: true },
      { nome: 'Número da Parcela', tipo: 'número inteiro', obrigatorio: true }, { nome: 'Descrição do Lançamento', tipo: 'texto · até 255 caracteres' }, { nome: 'Número do Documento', tipo: 'texto · até 255 caracteres' }, { nome: 'Tipo de Documento', tipo: 'texto · até 255 caracteres' },
      { nome: 'Status', tipo: 'texto · L, A', obrigatorio: true }, { nome: 'Valor', tipo: 'número decimal', obrigatorio: true }, { nome: 'Juros', tipo: 'número decimal' }, { nome: 'Multa', tipo: 'número decimal' }, { nome: 'Desconto', tipo: 'número decimal' }, { nome: 'Valor Pago/Recebido', tipo: 'número decimal' },
      { nome: 'Data de Emissão', tipo: 'data', obrigatorio: true }, { nome: 'Data de Vencimento', tipo: 'data' }, { nome: 'Data de Pagamento/Recebimento', tipo: 'data' }, { nome: 'Conta Bancária', tipo: 'texto · até 255 caracteres' }, { nome: 'Observação', tipo: 'texto · até 8000 caracteres' },
    ], orientacoes: ['Cada linha é uma parcela. O lançamento repete o Código do Lançamento e os mesmos dados em todas as suas parcelas.', 'Tipo de Lançamento aceita PAGAR ou RECEBER.', 'Status L (liquidado) exige data de pagamento; A (aberto) fica sem data de pagamento.', 'Valor, Juros, Multa e Desconto com até 2 casas e sem separador de milhar. O desconto é em reais, não em percentual.', 'Datas no formato DD/MM/AAAA.', '“Código da Empresa” é o código de uma empresa ativa no sistema (veja no bloco “Códigos das empresas”), e o CNPJ da Empresa Responsável, com os 14 caracteres sem ponto, barra ou traço, só confere o código.', 'Valor Pago/Recebido é opcional; se preenchido, precisa ser igual a Valor + Juros + Multa - Desconto.', 'Para importar o histórico em vários arquivos, mantenha todas as parcelas de um lançamento no mesmo arquivo.'] },
    { nome: 'Ordens de serviço', subtitulo: 'Importe o histórico de ordens de serviço em massa', icone: 'assignment', limite: 'Até 100.000 linhas', campos: [
      { nome: 'Código da OS', tipo: 'número inteiro', obrigatorio: true }, { nome: 'Código da Empresa', tipo: 'número inteiro', obrigatorio: true }, { nome: 'Empresa Responsável', tipo: 'texto · até 255 caracteres' }, { nome: 'CNPJ da Empresa Responsável', tipo: 'texto · até 14 caracteres', obrigatorio: true },
      { nome: 'Orçamentista/Vendedor', tipo: 'texto · até 100 caracteres' }, { nome: 'Nome do Cliente', tipo: 'texto · até 115 caracteres' }, { nome: 'Seguradora', tipo: 'texto · até 115 caracteres' }, { nome: 'Placa', tipo: 'texto · até 7 caracteres' }, { nome: 'Modelo', tipo: 'texto · até 8000 caracteres' }, { nome: 'Marca/Fabricante', tipo: 'texto · até 8000 caracteres' },
      { nome: 'Km', tipo: 'número decimal' }, { nome: 'Data de Entrada', tipo: 'data', obrigatorio: true }, { nome: 'Data de Autorização', tipo: 'data' }, { nome: 'Data de Fechamento', tipo: 'data' }, { nome: 'Status da OS', tipo: 'texto', detalhe: 'Aceita: aberto, aprovado, finalizado, cancelado', obrigatorio: true },
      { nome: 'Descrição do Item', tipo: 'texto · até 120 caracteres' }, { nome: 'Tipo de Item', tipo: 'texto', detalhe: 'Aceita: PEÇA, SERVIÇO', obrigatorio: true }, { nome: 'Técnico/Responsável', tipo: 'texto · até 100 caracteres' }, { nome: 'Quantidade', tipo: 'número decimal' }, { nome: 'Valor Unitário (R$)', tipo: 'número decimal' }, { nome: 'Valor Custo (R$)', tipo: 'número decimal' },
      { nome: 'Desconto do Item (%)', tipo: 'número decimal' }, { nome: 'Desconto do Item (R$)', tipo: 'número decimal' }, { nome: 'Código do Fabricante', tipo: 'texto · até 50 caracteres' }, { nome: 'Valor Bruto do Item (R$)', tipo: 'número decimal' }, { nome: 'Valor Total do Item (R$)', tipo: 'número decimal' }, { nome: 'Valor Bruto da OS (R$)', tipo: 'número decimal' }, { nome: 'Desconto da OS (R$)', tipo: 'número decimal' }, { nome: 'Valor Líquido da OS (R$)', tipo: 'número decimal' }, { nome: 'Observação', tipo: 'texto · até 8000 caracteres' },
    ], orientacoes: ['Cada linha é um item da OS. A OS repete o Código da OS e os mesmos dados, inclusive a Observação, em todas as suas linhas.', 'Status da OS aceita aberto, aprovado, finalizado ou cancelado: aprovado exige a Data de Autorização e finalizado, a Data de Fechamento.', 'Tipo de Item aceita PEÇA ou SERVIÇO.', 'O desconto do item é em percentual ou em reais, nunca os dois. Zero conta como vazio.', 'Valores sem separador de milhar. Datas no formato DD/MM/AAAA.', '“Código da Empresa” é o código de uma empresa ativa no sistema (veja no bloco “Códigos das empresas”), e o CNPJ da Empresa Responsável, com os 14 caracteres sem ponto, barra ou traço, só confere o código.', 'Valor Bruto e Valor Total do Item e Valor Bruto, Desconto e Valor Líquido da OS são opcionais e não são gravados; se preenchidos, precisam bater com os itens.', 'Para importar o histórico em vários arquivos, mantenha todos os itens de uma OS no mesmo arquivo.'] },
  ];

  readonly passos = ['Arquivo', 'Validação', 'Revisão', 'Conclusão'];
  tipoSelecionado = this.tipos[0];
  termoBusca = '';
  estado = this.rota.snapshot.queryParamMap.get('estado') ?? 'inicio';
  mostrarCampos = true;
  filtrosAbertos = false;
  readonly passosIcones = ['cloud_upload', 'assignment_turned_in', 'checklist', 'settings'];
  readonly descricoesPassos = ['Selecionar CSV', 'Conferir dados', 'Confirmar alterações', 'Gravar cadastros'];
  readonly historico = [
    { tipo: 'Fornecedores', numero: 36, data: '31/10/2026 às 20:53', fim: '31/10/2026 às 20:54', estado: 'detalhe-sucesso' },
    { tipo: 'Fornecedores', numero: 35, data: '31/10/2026 às 20:51', fim: '31/10/2026 às 20:51', estado: 'detalhe-falha' },
    { tipo: 'Clientes', numero: 32, data: '31/10/2026 às 20:43', fim: '31/10/2026 às 20:43', estado: 'erro-cabecalho' },
    { tipo: 'Serviços', numero: 31, data: '30/10/2026 às 16:15', fim: '30/10/2026 às 16:16', estado: 'detalhe-sucesso' },
    { tipo: 'Peças', numero: 30, data: '29/10/2026 às 09:10', fim: '29/10/2026 às 09:11', estado: 'detalhe-sucesso' },
  ];

  constructor() {
    const rotaAnterior = this.roteador.getCurrentNavigation()?.previousNavigation?.finalUrl?.toString();
    if (rotaAnterior && rotaAnterior !== this.roteador.url) this.rotaAoFechar = rotaAnterior;

    const nome = this.rota.snapshot.queryParamMap.get('tipo');
    if (nome) this.tipoSelecionado = this.tipos.find(t => t.nome.toLowerCase() === nome.toLowerCase()) ?? this.tipoSelecionado;
    const referencia = this.rota.snapshot.queryParamMap.get('ref');
    if (referencia) {
      const estados: Record<string, string> = {
        '01.1': 'fila', '01.2': 'erro-cabecalho', '01.3': 'arquivo-selecionado', '01.4': 'erro-linhas', '01.5': 'revisao', '01.6': 'sucesso', '01.7': 'historico', '01.8': 'detalhe-sucesso', '01.9': 'detalhe-falha',
        inicio: 'inicio', fila: 'fila', 'erro-cabecalho': 'erro-cabecalho', 'arquivo-selecionado': 'arquivo-selecionado', 'erro-linhas': 'erro-linhas', revisao: 'revisao', sucesso: 'sucesso', historico: 'historico', 'detalhe-sucesso': 'detalhe-sucesso', 'detalhe-falha': 'detalhe-falha',
      };
      this.estado = estados[referencia] ?? 'inicio';
      const tipoPorReferencia: Record<string, string> = { '01.3': 'Fornecedores', '01.4': 'Fornecedores', '01.5': 'Fornecedores', '01.6': 'Fornecedores', '01.7': 'Histórico', '01.8': 'Histórico', '01.9': 'Histórico', '02': 'Clientes', '03': 'Fornecedores', '04': 'Veículos', '05': 'Serviços', '05.1': 'Serviços', '06': 'Peças', '06.1': 'Peças', '07': 'NCM', '08': 'Plano de contas', '08.1': 'Plano de contas', '09': 'Financeiro', '10': 'Ordens de serviço', 'arquivo-selecionado': 'Fornecedores', 'erro-linhas': 'Fornecedores', revisao: 'Fornecedores', sucesso: 'Fornecedores' };
      const categoria = tipoPorReferencia[referencia];
      if (categoria && categoria !== 'Histórico') this.tipoSelecionado = this.tipos.find(t => t.nome === categoria) ?? this.tipoSelecionado;
    }
  }

  ngAfterViewInit(): void {
    this.referenciaSobreposicao = this.sobreposicao.create({
      hasBackdrop: true,
      backdropClass: 'nt-importacoes-fullscreen-backdrop',
      panelClass: 'nt-importacoes-fullscreen-pane',
      width: '100vw',
      height: '100dvh',
      maxWidth: '100vw',
      positionStrategy: this.sobreposicao.position().global().top('0').left('0'),
      scrollStrategy: this.sobreposicao.scrollStrategies.block(),
      disposeOnNavigation: true,
    });
    this.referenciaSobreposicao.attach(this.portalImportacoes);
    const posicaoAlvo: Record<string, { seletor: string; topo: number }> = {
      '04': { seletor: '.duplicados', topo: 46 }, '05.1': { seletor: '.duplicados', topo: 22 },
      '06.1': { seletor: '.campos', topo: -40 }, '08.1': { seletor: '.duplicados', topo: 216 },
    };
    const posicao = posicaoAlvo[this.referenciaTela];
    if (posicao) requestAnimationFrame(() => {
      const corpo = document.querySelector<HTMLElement>('.nt-importacoes-fullscreen-pane .corpo');
      const alvo = corpo?.querySelector<HTMLElement>(posicao.seletor);
      if (corpo && alvo) corpo.scrollTop += alvo.getBoundingClientRect().top - corpo.getBoundingClientRect().top - posicao.topo;
    });
  }

  ngOnDestroy(): void {
    this.referenciaSobreposicao?.dispose();
  }

  fechar(): void {
    void this.roteador.navigateByUrl(this.rotaAoFechar);
  }

  get exibeHistorico(): boolean { return ['historico', 'detalhe-sucesso', 'detalhe-falha'].includes(this.estado); }
  get janelaComMargem(): boolean { return ['arquivo-selecionado', 'erro-linhas', 'revisao', 'sucesso', 'historico', 'detalhe-sucesso', 'detalhe-falha'].includes(this.estado); }
  get vistaCamposLonga(): boolean { return ['02', '03', '07', '09', '10'].includes(this.referenciaTela); }
  get opcaoDuplicadoUnica(): boolean { return ['04', '05.1', '06.1', '08.1'].includes(this.referenciaTela); }
  get exibeOpcaoIgnorar(): boolean { return !this.opcaoDuplicadoUnica; }
  get indicePasso(): number {
    if (this.estado === 'sucesso') return 4;
    if (['revisao', 'detalhe-sucesso', 'detalhe-falha'].includes(this.estado)) return 2;
    if (['fila', 'erro-cabecalho', 'erro-linhas'].includes(this.estado)) return 1;
    return 0;
  }
  get legendaPasso(): string {
    const legendas: Record<string, string> = { inicio: 'Selecione o arquivo CSV para começar', fila: 'Na fila', 'erro-cabecalho': 'Não foi possível importar', 'erro-linhas': 'Não foi possível importar', revisao: 'Confira o resultado e confirme para gravar', sucesso: 'Importação concluída', 'arquivo-selecionado': 'Selecione o arquivo CSV para começar' };
    return legendas[this.estado] ?? 'Importação concluída';
  }
  get obrigatorios(): number { return this.tipoSelecionado.campos.filter(c => c.obrigatorio).length; }

  get tiposFiltrados(): TipoImportacao[] {
    const termo = this.termoBusca.trim().toLocaleLowerCase('pt-BR');
    return this.tipos.filter(t => t.nome.toLocaleLowerCase('pt-BR').includes(termo));
  }

  baixarModeloCsv(): void {
    const cabecalho = this.tipoSelecionado.campos
      .map(campo => `"${campo.nome.replaceAll('"', '""')}"`)
      .join(';');
    const arquivo = new Blob([`\uFEFF${cabecalho}\r\n`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(arquivo);
    const link = document.createElement('a');
    link.href = url;
    link.download = `modelo-${this.tipoSelecionado.nome
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}.csv`;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  selecionar(tipo: TipoImportacao): void { this.tipoSelecionado = tipo; this.estado = 'inicio'; }
  selecionarEstado(estado: string): void { this.estado = estado; }
  icone(tipo: TipoImportacao): string { return tipo.icone; }
}
