import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AfterViewInit, Component, ElementRef, inject, OnDestroy, ViewChild } from '@angular/core';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { CdkPortal } from '@angular/cdk/portal';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { FornecedorService, LinhaImportacaoFornecedor } from '../fornecedor/fornecedor.service';
import { LinhaImportacaoPlanoConta, PlanoContaService } from '../financeiro/plano-contas/plano-conta.service';
import { LinhaServicoImportacao, RecursosApi } from '../produtos-servicos/servicos/recursos-api.service';
import { ExecucaoImportacao, HistoricoImportacao, ImportacaoExecucaoService, TipoExecucaoImportacao } from './importacao-execucao.service';
import { compararCabecalhoCsv, percorrerCsv, protegerFormulaCsv, validarArquivoSelecionadoCsv, validarValorCampoCsv } from './importacoes-csv';

type TipoImportacao = {
  nome: string;
  subtitulo: string;
  icone: string;
  limite: string;
  campos: { nome: string; tipo: string; obrigatorio?: boolean; detalhe?: string }[];
  orientacoes?: string[];
};

type ErroImportacaoCsv = { arquivo: string; linha: number; coluna: string; erro: string; valor: string };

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
  private readonly recursosApi = inject(RecursosApi);
  private readonly fornecedoresApi = inject(FornecedorService);
  private readonly planoContasApi = inject(PlanoContaService);
  private readonly historicoApi = inject(ImportacaoExecucaoService);
  private readonly confirmacoes = inject(ConfirmationService);
  private readonly mensagens = inject(MessageService);
  private readonly tamanhoMaximoCsv = 200 * 1024 * 1024;
  readonly referenciaTela = this.rota.snapshot.queryParamMap.get('ref') ?? '';
  private referenciaSobreposicao?: OverlayRef;
  private rotaAoFechar = '/home';

  @ViewChild(CdkPortal) private portalImportacoes!: CdkPortal;
  @ViewChild('seletorCsv') private seletorCsv?: ElementRef<HTMLInputElement>;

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
    { nome: 'Fornecedores', subtitulo: 'Importe cadastros de fornecedores em massa', icone: 'store', limite: 'Até 500 linhas', campos: [
      { nome: 'Tipo de Pessoa', tipo: 'texto', detalhe: 'Aceita: FISICA, JURIDICA', obrigatorio: true },
      { nome: 'Nome', tipo: 'texto · até 255 caracteres', obrigatorio: true }, { nome: 'Nome Fantasia', tipo: 'texto · até 255 caracteres' },
      { nome: 'Email', tipo: 'email · até 255 caracteres' }, { nome: 'CPF', tipo: 'CPF · 11 dígitos' }, { nome: 'CNPJ', tipo: 'CNPJ · 14 dígitos' },
      { nome: 'Inscrição Estadual', tipo: 'texto · até 20 caracteres' }, { nome: 'Celular', tipo: 'telefone · até 20 caracteres' },
      { nome: 'Telefone', tipo: 'telefone · até 20 caracteres' }, { nome: 'CEP', tipo: 'CEP · 8 dígitos' },
      { nome: 'Logradouro', tipo: 'texto · até 255 caracteres' }, { nome: 'Número', tipo: 'texto · até 30 caracteres' },
      { nome: 'Complemento', tipo: 'texto · até 255 caracteres' }, { nome: 'Bairro', tipo: 'texto · até 120 caracteres' },
      { nome: 'Cidade', tipo: 'texto · até 100 caracteres' }, { nome: 'UF', tipo: 'UF · até 2 caracteres', detalhe: 'Aceita: AC, AL, AM, AP, BA, CE, DF, ES, GO, MA, MG, MS, MT, PA, PB, PE, PI, PR, RJ, RN, RO, RR, RS, SC, SE, SP, TO' },
      { nome: 'Classificação', tipo: 'texto', detalhe: 'Aceita: OUTROS, A, B, C, D, E' }, { nome: 'Observações', tipo: 'texto · até 500 caracteres' },
    ], orientacoes: ['Tipo de Pessoa é obrigatório e aceita FISICA ou JURIDICA.', 'CPF e CNPJ são opcionais; informe somente o documento compatível com o tipo escolhido. Se informado, precisa ser válido e único na empresa.', 'Email, telefone, endereço, inscrição estadual, classificação e observações são persistidos no cadastro. Classificação vazia usa OUTROS.', 'A importação aceita até 500 fornecedores. O servidor aplica permissão, tenant autenticado e transação; qualquer conflito rejeita o lote.'] },
    { nome: 'Veículos', subtitulo: 'Importe cadastros de veículos em massa', icone: 'directions_car', limite: 'Até 50.000 linhas', campos: [
      { nome: 'Código do Cliente', tipo: 'texto · até 50 caracteres', obrigatorio: true }, { nome: 'Placa', tipo: 'texto · até 7 caracteres', obrigatorio: true },
      { nome: 'Marca', tipo: 'texto · até 30 caracteres', obrigatorio: true }, { nome: 'Modelo', tipo: 'texto · até 255 caracteres', obrigatorio: true },
      { nome: 'Ano de Fabricação', tipo: 'número inteiro · 4 dígitos', obrigatorio: true }, { nome: 'Ano do Modelo', tipo: 'número inteiro · 4 dígitos', obrigatorio: true },
      { nome: 'Cor', tipo: 'texto', obrigatorio: true, detalhe: 'Aceita: Branco, Preto, Vermelho, Azul, Amarelo, Prata, Bege, Cinza, Dourado, Laranja, Marrom, Rosa, Roxo, Verde, Indefinida, Fantasia, Grená' },
      { nome: 'Combustível', tipo: 'texto · até 20 caracteres', obrigatorio: true },
    ] },
    { nome: 'Serviços', subtitulo: 'Importe o catálogo de serviços em massa', icone: 'build', limite: 'Até 1.000 linhas', campos: [
      { nome: 'Código do Serviço', tipo: 'texto · até 50 caracteres', obrigatorio: true }, { nome: 'Descrição', tipo: 'texto · até 200 caracteres', obrigatorio: true },
      { nome: 'Unidade', tipo: 'texto · até 5 caracteres', obrigatorio: true }, { nome: 'Área', tipo: 'texto · até 200 caracteres' },
      { nome: 'Subárea', tipo: 'texto · até 200 caracteres' }, { nome: 'Tempo', tipo: 'número decimal' }, { nome: 'Código Temporário (Referência)', tipo: 'texto · até 200 caracteres' }, { nome: 'Observação', tipo: 'texto · até 700 caracteres' },
    ], orientacoes: ['Código do Serviço, Descrição e Unidade são obrigatórios.', 'O Código do Serviço identifica o cadastro; códigos já ativos rejeitam o lote inteiro. Não há opção para ignorar duplicados.', 'Unidade aceita até 5 caracteres; use as siglas da tabela: Hr, Horas, Mi, Minutos, D, Dias, Sm, Semanas, Me ou Meses para a unidade aparecer no cadastro.', 'Área e Subárea são nomes; novas classificações exigem permissão de configuração. Subárea em branco fica sem vínculo; as duas em branco usam “PADRÃO”. Nomes existentes somente inativos são recusados.', 'Tempo é opcional, em horas decimais positivas com até 2 casas; vazio assume 1 hora.', 'Observação é persistida no cadastro. Código Temporário (Referência) não possui destino de persistência neste contrato e precisa ficar vazio.', 'A importação envia um lote de até 1.000 serviços; o servidor aplica a permissão do catálogo, tenant e transação.'] },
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
    ], orientacoes: ['O código segue uma de duas máscaras: conta pai (1000.) ou conta filha (1000.0001). Receita/Despesa aceita só a letra R ou D. Cada conta filha precisa da conta pai no mesmo arquivo, em qualquer ordem, ou já cadastrada e ativa nesta empresa. Código duplicado ou vínculo inválido rejeita o lote inteiro.'] },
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

  readonly passos = ['Arquivo', 'Validação', 'Revisão', 'Gravação'];
  tipoSelecionado = this.tipos[0];
  termoBusca = '';
  estado = 'inicio';
  arquivoCsv: File | null = null;
  validandoCsv = false;
  mensagemErroCsv = '';
  errosCsv: ErroImportacaoCsv[] = [];
  quantidadeErrosCsv = 0;
  linhasLidasCsv = 0;
  linhasValidasCsv = 0;
  linhasIgnoradasCsv = 0;
  private linhasServicosCsv: LinhaServicoImportacao[] = [];
  private linhasFornecedoresCsv: LinhaImportacaoFornecedor[] = [];
  private linhasContasCsv: LinhaImportacaoPlanoConta[] = [];
  salvandoImportacao = false;
  quantidadeImportada = 0;
  idExecucaoImportacao: number | null = null;
  historico: HistoricoImportacao = { registros: [], total: 0 };
  historicoCarregando = false;
  erroHistorico = '';
  tipoFiltroHistorico: TipoExecucaoImportacao | '' = '';
  desdeHistorico = '';
  ateHistorico = '';
  execucaoSelecionada: ExecucaoImportacao | null = null;
  detalheCarregando = false;
  private requisicaoHistorico = 0;
  mostrarCampos = true;
  filtrosAbertos = false;
  readonly passosIcones = ['cloud_upload', 'assignment_turned_in', 'checklist', 'settings'];
  get descricoesPassos(): string[] {
    const final = this.tipoSelecionado.nome === 'Serviços' ? 'Gravar no catálogo'
      : this.tipoSelecionado.nome === 'Fornecedores' ? 'Gravar no cadastro'
        : this.tipoSelecionado.nome === 'Plano de contas' ? 'Gravar no plano de contas' : 'Integração indisponível';
    return ['Selecionar CSV', 'Conferir dados', 'Revisar dados', final];
  }
  readonly maximoDetalhesErroCsv = 5000;
  constructor() {
    const rotaAnterior = this.roteador.getCurrentNavigation()?.previousNavigation?.finalUrl?.toString();
    if (rotaAnterior && rotaAnterior !== this.roteador.url) this.rotaAoFechar = rotaAnterior;

    const nome = this.rota.snapshot.queryParamMap.get('tipo');
    if (nome) this.tipoSelecionado = this.tipos.find(t => t.nome.toLowerCase() === nome.toLowerCase()) ?? this.tipoSelecionado;
    const tipoPorReferencia: Record<string, string> = { '02': 'Clientes', '03': 'Fornecedores', '04': 'Veículos', '05': 'Serviços', '05.1': 'Serviços', '06': 'Peças', '06.1': 'Peças', '07': 'NCM', '08': 'Plano de contas', '08.1': 'Plano de contas', '09': 'Financeiro', '10': 'Ordens de serviço' };
    const categoria = tipoPorReferencia[this.referenciaTela];
    if (categoria) this.tipoSelecionado = this.tipos.find(t => t.nome === categoria) ?? this.tipoSelecionado;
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

  get exibeHistorico(): boolean { return this.estado === 'historico'; }
  get janelaComMargem(): boolean { return ['arquivo-selecionado', 'erro-linhas', 'erro-cabecalho', 'revisao', 'historico'].includes(this.estado); }
  get vistaCamposLonga(): boolean { return ['02', '03', '07', '09', '10'].includes(this.referenciaTela); }
  get opcaoDuplicadoUnica(): boolean { return ['04', '05.1', '06.1', '08.1'].includes(this.referenciaTela); }
  get exibeOpcaoIgnorar(): boolean { return !this.opcaoDuplicadoUnica; }
  get integracaoDisponivel(): boolean { return ['Serviços', 'Fornecedores', 'Plano de contas'].includes(this.tipoSelecionado.nome); }
  get textoBotaoImportar(): string {
    return this.tipoSelecionado.nome === 'Serviços' ? 'Importar serviços'
      : this.tipoSelecionado.nome === 'Fornecedores' ? 'Importar fornecedores'
        : this.tipoSelecionado.nome === 'Plano de contas' ? 'Importar contas' : 'Gravação indisponível';
  }
  get mensagemSucessoImportacao(): string {
    return this.tipoSelecionado.nome === 'Serviços'
      ? `${this.quantidadeImportada} serviço(s) foram gravados no catálogo da empresa autenticada.`
      : this.tipoSelecionado.nome === 'Fornecedores'
        ? `${this.quantidadeImportada} fornecedor(es) foram gravados no cadastro da empresa autenticada.`
        : `${this.quantidadeImportada} conta(s) foram gravadas no plano de contas da empresa autenticada.`;
  }
  get indicePasso(): number {
    if (this.estado === 'sucesso') return 3;
    if (this.estado === 'revisao') return 2;
    if (['erro-cabecalho', 'erro-linhas'].includes(this.estado)) return 1;
    return 0;
  }
  get legendaPasso(): string {
    const legendas: Record<string, string> = { inicio: 'Selecione o arquivo CSV para começar', 'erro-cabecalho': 'Não foi possível validar o arquivo', 'erro-linhas': 'Revise os erros encontrados', revisao: this.integracaoDisponivel ? 'Dados validados; revise e confirme para importar' : 'Dados conferidos localmente; gravação indisponível', sucesso: 'Lote gravado no cadastro autenticado', 'arquivo-selecionado': 'Arquivo selecionado para validação', historico: 'Histórico indisponível' };
    return legendas[this.estado] ?? 'Selecione o arquivo CSV para começar';
  }
  get obrigatorios(): number { return this.tipoSelecionado.campos.filter(c => c.obrigatorio).length; }
  get errosCsvExibidos(): ErroImportacaoCsv[] { return this.errosCsv.slice(0, 200); }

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

  get nomeArquivoCsv(): string { return this.arquivoCsv?.name ?? ''; }

  get tamanhoArquivoCsv(): string {
    if (!this.arquivoCsv) return '';
    if (this.arquivoCsv.size < 1024) return `${this.arquivoCsv.size} B`;
    if (this.arquivoCsv.size < 1024 * 1024) return `${(this.arquivoCsv.size / 1024).toFixed(1)} KB`;
    return `${(this.arquivoCsv.size / (1024 * 1024)).toFixed(1)} MB`;
  }

  get limiteLinhasCsv(): number {
    const limite = this.tipoSelecionado.limite.match(/[\d.]+/);
    return limite ? Number(limite[0].replaceAll('.', '')) : 5000;
  }

  selecionar(tipo: TipoImportacao): void {
    this.tipoSelecionado = tipo;
    this.mostrarCampos = true;
    this.limparImportacao();
  }

  aoSelecionarArquivo(evento: Event): void {
    const seletor = evento.target as HTMLInputElement;
    this.aceitarArquivo(seletor.files?.[0] ?? null);
    seletor.value = '';
  }

  aoSoltarArquivo(evento: DragEvent): void {
    evento.preventDefault();
    this.aceitarArquivo(evento.dataTransfer?.files[0] ?? null);
  }

  aoArrastarArquivo(evento: DragEvent): void { evento.preventDefault(); }

  abrirSeletorArquivo(): void { this.seletorCsv?.nativeElement.click(); }

  private aceitarArquivo(arquivo: File | null): void {
    this.mensagemErroCsv = '';
    if (!arquivo) return;
    const erroArquivo = validarArquivoSelecionadoCsv(arquivo, this.tamanhoMaximoCsv);
    if (erroArquivo) {
      this.arquivoCsv = null;
      this.estado = 'inicio';
      this.mensagemErroCsv = erroArquivo;
      return;
    }
    this.arquivoCsv = arquivo;
    this.estado = 'arquivo-selecionado';
    this.errosCsv = [];
    this.quantidadeErrosCsv = 0;
    this.linhasLidasCsv = 0;
    this.linhasValidasCsv = 0;
    this.linhasIgnoradasCsv = 0;
    this.linhasServicosCsv = [];
    this.linhasFornecedoresCsv = [];
    this.linhasContasCsv = [];
    this.quantidadeImportada = 0;
  }

  async validarArquivoCsv(): Promise<void> {
    const arquivo = this.arquivoCsv;
    if (!arquivo || this.validandoCsv) return;
    this.validandoCsv = true;
    this.mensagemErroCsv = '';
    this.errosCsv = [];
    this.quantidadeErrosCsv = 0;
    this.linhasLidasCsv = 0;
    this.linhasValidasCsv = 0;
    this.linhasIgnoradasCsv = 0;
    this.linhasServicosCsv = [];
    this.linhasFornecedoresCsv = [];
    this.linhasContasCsv = [];
    this.quantidadeImportada = 0;
    let leuCabecalho = false;
    let cabecalhoValido = false;
    const codigosServicos = new Set<string>();
    const documentosFornecedores = new Set<string>();
    const codigosPlanoContas = new Set<string>();

    const registrarErro = (erro: ErroImportacaoCsv): void => {
      this.quantidadeErrosCsv++;
      if (this.errosCsv.length < this.maximoDetalhesErroCsv) this.errosCsv.push(erro);
    };

    try {
      await percorrerCsv(arquivo, linha => {
        if (!leuCabecalho) {
          leuCabecalho = true;
          const divergencias = compararCabecalhoCsv(linha.valores, this.tipoSelecionado.campos);
          cabecalhoValido = divergencias.length === 0;
          for (const divergencia of divergencias) {
            const coluna = divergencia.match(/^Coluna (\d+)/)?.[1];
            registrarErro({ arquivo: arquivo.name, linha: linha.numero, coluna: coluna ? `Coluna ${coluna}` : 'Cabeçalho', erro: divergencia, valor: linha.valores[Number(coluna ?? 1) - 1] ?? '' });
          }
          return cabecalhoValido;
        }
        if (!cabecalhoValido) return false;

        this.linhasLidasCsv++;
        if (this.linhasLidasCsv > this.limiteLinhasCsv) {
          registrarErro({ arquivo: arquivo.name, linha: linha.numero, coluna: 'Arquivo', erro: `O limite é de ${this.limiteLinhasCsv} linhas de dados.`, valor: String(this.linhasLidasCsv) });
          return false;
        }
        let linhaValida = true;
        if (linha.valores.length !== this.tipoSelecionado.campos.length) {
          registrarErro({ arquivo: arquivo.name, linha: linha.numero, coluna: 'Colunas', erro: `Esperadas ${this.tipoSelecionado.campos.length} colunas; recebidas ${linha.valores.length}.`, valor: '' });
          linhaValida = false;
        }
        this.tipoSelecionado.campos.forEach((campo, indice) => {
          const valor = linha.valores[indice] ?? '';
          const erro = validarValorCampoCsv(campo, valor);
          if (erro) {
            registrarErro({ arquivo: arquivo.name, linha: linha.numero, coluna: campo.nome, erro, valor: valor.slice(0, 200) });
            linhaValida = false;
          }
        });
        if (this.tipoSelecionado.nome === 'Serviços') {
          const codigoTemporario = (linha.valores[6] ?? '').trim();
          if (codigoTemporario) {
            registrarErro({ arquivo: arquivo.name, linha: linha.numero, coluna: 'Código Temporário (Referência)', erro: 'Este contrato não possui campo para persistir a referência temporária. Deixe a coluna vazia para evitar perda de dados.', valor: codigoTemporario.slice(0, 200) });
            linhaValida = false;
          }
          const codigo = (linha.valores[0] ?? '').trim();
          const chaveCodigo = codigo.toLocaleLowerCase('pt-BR');
          if (codigo && codigosServicos.has(chaveCodigo)) {
            registrarErro({ arquivo: arquivo.name, linha: linha.numero, coluna: 'Código do Serviço', erro: 'Código repetido neste arquivo; cada código pode aparecer uma única vez.', valor: codigo.slice(0, 200) });
            linhaValida = false;
          }
          if (codigo) codigosServicos.add(chaveCodigo);
          const area = (linha.valores[3] ?? '').trim();
          const subarea = (linha.valores[4] ?? '').trim();
          if (subarea && !area) {
            registrarErro({ arquivo: arquivo.name, linha: linha.numero, coluna: 'Subárea', erro: 'Informe Área quando Subárea estiver preenchida.', valor: subarea.slice(0, 200) });
            linhaValida = false;
          }
          const tempoOriginal = linha.valores[5] ?? '';
          const tempoTexto = tempoOriginal.trim().replace(',', '.');
          if (tempoTexto) {
            const tempo = Number(tempoTexto);
            if (!Number.isFinite(tempo) || tempo <= 0 || tempo > 999999.99 || !/^\d+(?:[.,]\d{1,2})?$/.test(tempoOriginal.trim())) {
              registrarErro({ arquivo: arquivo.name, linha: linha.numero, coluna: 'Tempo', erro: 'Informe horas positivas, no máximo 999999,99 e com até 2 casas decimais.', valor: tempoOriginal.slice(0, 200) });
              linhaValida = false;
            }
          }
          if (linhaValida) {
            this.linhasServicosCsv.push({
              codigo,
              descricao: (linha.valores[1] ?? '').trim(),
              unidade: (linha.valores[2] ?? '').trim(),
              area,
              subarea,
              tempo: tempoTexto ? Number(tempoTexto) : 1,
              observacao: linha.valores[7] ?? '',
            });
          }
        }
        if (this.tipoSelecionado.nome === 'Fornecedores') {
          const obter = (campo: string): string => {
            const indice = this.tipoSelecionado.campos.findIndex(item => item.nome === campo);
            return indice < 0 ? '' : (linha.valores[indice] ?? '').trim();
          };
          const tipoOriginal = obter('Tipo de Pessoa').toLocaleUpperCase('pt-BR');
          const cpf = obter('CPF');
          const cnpj = obter('CNPJ');
          if (cpf && cnpj) {
            registrarErro({ arquivo: arquivo.name, linha: linha.numero, coluna: 'CPF/CNPJ', erro: 'Informe somente um documento por fornecedor.', valor: `${cpf} / ${cnpj}`.slice(0, 200) });
            linhaValida = false;
          }
          if (tipoOriginal === 'FISICA' && cnpj) {
            registrarErro({ arquivo: arquivo.name, linha: linha.numero, coluna: 'CNPJ', erro: 'CNPJ não é permitido para pessoa física.', valor: cnpj.slice(0, 200) });
            linhaValida = false;
          }
          if (tipoOriginal === 'JURIDICA' && cpf) {
            registrarErro({ arquivo: arquivo.name, linha: linha.numero, coluna: 'CPF', erro: 'CPF não é permitido para pessoa jurídica.', valor: cpf.slice(0, 200) });
            linhaValida = false;
          }
          const documento = (tipoOriginal === 'FISICA' ? cpf : cnpj).replace(/\D/g, '');
          const chaveDocumento = documento ? `${tipoOriginal}:${documento}` : '';
          if (chaveDocumento && documentosFornecedores.has(chaveDocumento)) {
            registrarErro({ arquivo: arquivo.name, linha: linha.numero, coluna: tipoOriginal === 'FISICA' ? 'CPF' : 'CNPJ', erro: 'Documento repetido neste arquivo; cada fornecedor pode aparecer uma única vez.', valor: (tipoOriginal === 'FISICA' ? cpf : cnpj).slice(0, 200) });
            linhaValida = false;
          }
          if (chaveDocumento) documentosFornecedores.add(chaveDocumento);
          if (linhaValida) {
            this.linhasFornecedoresCsv.push({
              tipoPessoa: tipoOriginal as 'FISICA' | 'JURIDICA',
              razaoSocial: obter('Nome'),
              nomeFantasia: obter('Nome Fantasia'),
              email: obter('Email'),
              cpf,
              cnpj,
              classificacao: obter('Classificação').toLocaleUpperCase('pt-BR') || 'OUTROS',
              inscricaoEstadual: obter('Inscrição Estadual'),
              celular: obter('Celular'),
              telefone: obter('Telefone'),
              cep: obter('CEP'),
              logradouro: obter('Logradouro'),
              numero: obter('Número'),
              complemento: obter('Complemento'),
              bairro: obter('Bairro'),
              cidade: obter('Cidade'),
              uf: obter('UF').toLocaleUpperCase('pt-BR'),
              observacoes: obter('Observações'),
            });
          }
        }
        if (this.tipoSelecionado.nome === 'Plano de contas') {
          const obter = (campo: string): string => {
            const indice = this.tipoSelecionado.campos.findIndex(item => item.nome === campo);
            return indice < 0 ? '' : (linha.valores[indice] ?? '').trim();
          };
          const codigo = obter('Código');
          if (!/^(?:\d{4}\.\d{4}|\d{4}\.)$/.test(codigo)) {
            registrarErro({ arquivo: arquivo.name, linha: linha.numero, coluna: 'Código', erro: 'Use o código de conta pai 0000. ou de conta filha 0000.0000.', valor: codigo.slice(0, 200) });
            linhaValida = false;
          }
          if (codigo && codigosPlanoContas.has(codigo)) {
            registrarErro({ arquivo: arquivo.name, linha: linha.numero, coluna: 'Código', erro: 'Código repetido neste arquivo; o lote não pode conter contas duplicadas.', valor: codigo.slice(0, 200) });
            linhaValida = false;
          }
          if (codigo) codigosPlanoContas.add(codigo);
          if (linhaValida) {
            this.linhasContasCsv.push({
              codigo,
              descricao: obter('Descrição'),
              receitaDespesa: obter('Receita/Despesa').toLocaleUpperCase('pt-BR') as 'R' | 'D',
            });
          }
        }
        if (linhaValida) this.linhasValidasCsv++;
        return true;
      });

      if (!leuCabecalho) {
        registrarErro({ arquivo: arquivo.name, linha: 1, coluna: 'Arquivo', erro: 'O arquivo não contém cabeçalho.', valor: '' });
      } else if (cabecalhoValido && this.linhasLidasCsv === 0) {
        registrarErro({ arquivo: arquivo.name, linha: 2, coluna: 'Arquivo', erro: 'O arquivo não contém linhas de dados.', valor: '' });
      }

      if (!cabecalhoValido) this.estado = 'erro-cabecalho';
      else if (this.quantidadeErrosCsv > 0) this.estado = 'erro-linhas';
      else this.estado = 'revisao';
    } catch (erro) {
      const detalhe = erro instanceof Error ? erro.message : 'Não foi possível ler o arquivo CSV.';
      registrarErro({ arquivo: arquivo.name, linha: 1, coluna: 'Arquivo', erro: detalhe, valor: '' });
      this.mensagemErroCsv = detalhe;
      this.estado = 'erro-cabecalho';
    } finally {
      this.validandoCsv = false;
    }
  }

  baixarRelatorioErrosCsv(): void {
    if (!this.errosCsv.length) return;
    const escapar = (valor: string): string => `"${protegerFormulaCsv(valor).replaceAll('"', '""')}"`;
    const linhas = [
      ['Arquivo', 'Linha', 'Coluna', 'Erro', 'Valor enviado'],
      ...this.errosCsv.map(erro => [erro.arquivo, String(erro.linha), erro.coluna, erro.erro, erro.valor]),
    ].map(linha => linha.map(escapar).join(';')).join('\r\n');
    const blob = new Blob([`\uFEFF${linhas}\r\n`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `relatorio-erros-${this.nomeArquivoCsv.replace(/\.csv$/i, '')}.csv`;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  limparImportacao(): void {
    this.arquivoCsv = null;
    this.estado = 'inicio';
    this.mensagemErroCsv = '';
    this.errosCsv = [];
    this.quantidadeErrosCsv = 0;
    this.linhasLidasCsv = 0;
    this.linhasValidasCsv = 0;
    this.linhasIgnoradasCsv = 0;
    this.linhasServicosCsv = [];
    this.linhasFornecedoresCsv = [];
    this.linhasContasCsv = [];
    this.quantidadeImportada = 0;
    this.idExecucaoImportacao = null;
    if (this.seletorCsv) this.seletorCsv.nativeElement.value = '';
  }

  selecionarEstado(estado: string): void {
    this.estado = estado;
    this.execucaoSelecionada = null;
    if (estado === 'historico') this.carregarHistorico();
  }

  carregarHistorico(): void {
    const requisicao = ++this.requisicaoHistorico;
    this.historicoCarregando = true;
    this.erroHistorico = '';
    this.execucaoSelecionada = null;
    this.historicoApi.listar({ tipo: this.tipoFiltroHistorico, desde: this.desdeHistorico, ate: this.ateHistorico }).subscribe({
      next: historico => {
        if (requisicao !== this.requisicaoHistorico) return;
        this.historico = historico;
        this.historicoCarregando = false;
      },
      error: () => {
        if (requisicao !== this.requisicaoHistorico) return;
        this.historicoCarregando = false;
        this.erroHistorico = 'Não foi possível carregar o histórico da empresa autenticada. Tente atualizar novamente.';
      },
    });
  }

  abrirExecucao(id: number): void {
    this.detalheCarregando = true;
    this.execucaoSelecionada = null;
    this.historicoApi.obter(id).subscribe({
      next: execucao => { this.execucaoSelecionada = execucao; this.detalheCarregando = false; },
      error: () => {
        this.detalheCarregando = false;
        this.erroHistorico = 'Não foi possível abrir esta execução. Atualize o histórico e tente novamente.';
      },
    });
  }

  nomeTipoHistorico(tipo: TipoExecucaoImportacao): string {
    return tipo === 'SERVICOS' ? 'Serviços' : tipo === 'FORNECEDORES' ? 'Fornecedores' : 'Plano de contas';
  }

  rotuloStatusHistorico(status: ExecucaoImportacao['status']): string {
    return status === 'CONCLUIDA' ? 'Concluída' : status === 'REJEITADA' ? 'Rejeitada' : 'Em andamento';
  }

  baixarResumoRejeicao(execucao: ExecucaoImportacao): void {
    if (execucao.status !== 'REJEITADA') return;
    const linhas = [
      ['ID da execução', 'Tipo', 'Arquivo', 'Status', 'Erro'],
      [String(execucao.id), this.nomeTipoHistorico(execucao.tipo), execucao.nomeArquivo,
        this.rotuloStatusHistorico(execucao.status), execucao.mensagem ?? 'Lote rejeitado.'],
    ];
    const csv = `\uFEFF${linhas.map(linha => linha.map(valor =>
      `"${protegerFormulaCsv(valor).replaceAll('"', '""')}"`).join(';')).join('\r\n')}\r\n`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `resumo-rejeicao-importacao-${execucao.id}.csv`;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }
  icone(tipo: TipoImportacao): string { return tipo.icone; }

  confirmarImportacao(): void {
    if (!this.integracaoDisponivel || this.salvandoImportacao || this.estado !== 'revisao') return;
    const tipo = this.tipoSelecionado.nome;
    const servicos = tipo === 'Serviços' ? this.linhasServicosCsv.map(linha => ({ ...linha })) : [];
    const fornecedores = tipo === 'Fornecedores' ? this.linhasFornecedoresCsv.map(linha => ({ ...linha })) : [];
    const contas = tipo === 'Plano de contas' ? this.linhasContasCsv.map(linha => ({ ...linha })) : [];
    const quantidade = tipo === 'Serviços' ? servicos.length : tipo === 'Fornecedores' ? fornecedores.length : contas.length;
    if (quantidade === 0 || quantidade !== this.linhasValidasCsv) return;
    const titulo = tipo === 'Serviços' ? 'Importar serviços' : tipo === 'Fornecedores' ? 'Importar fornecedores' : 'Importar contas';
    const destino = tipo === 'Serviços' ? 'catálogo de serviços' : tipo === 'Fornecedores' ? 'cadastro de fornecedores' : 'plano de contas';
    this.confirmacoes.confirm({
      title: titulo,
      message: `A confirmação enviará ${quantidade} registro(s) ao ${destino} da empresa autenticada. O lote é transacional: um conflito rejeita toda a operação. Deseja continuar?`,
      confirmText: titulo, cancelText: 'Revisar depois', type: 'warning', icon: 'warning',
    }).subscribe(confirmado => {
      if (!confirmado || this.salvandoImportacao) return;
      this.salvandoImportacao = true;
      this.mensagemErroCsv = '';
      const requisicao = tipo === 'Serviços'
        ? this.recursosApi.importarServicos({ servicos, precos: [] }, this.nomeArquivoCsv)
        : tipo === 'Fornecedores' ? this.fornecedoresApi.importar(fornecedores, this.nomeArquivoCsv) : this.planoContasApi.importar(contas, this.nomeArquivoCsv);
      requisicao.subscribe({
        next: resposta => {
          this.quantidadeImportada = resposta.importados;
          this.idExecucaoImportacao = resposta.execucaoId;
          this.estado = 'sucesso';
          this.salvandoImportacao = false;
          const substantivo = tipo === 'Serviços' ? 'serviço(s)' : tipo === 'Fornecedores' ? 'fornecedor(es)' : 'conta(s)';
          this.mensagens.add({ severity: 'success', summary: 'Importação concluída', detail: `${resposta.importados} ${substantivo} importado(s).` });
        },
        error: erro => {
          const detalhe = erro?.error?.message ?? erro?.error?.detail ?? erro?.message;
          const motivo = typeof detalhe === 'string' && detalhe.trim()
            ? detalhe.trim()
            : 'O servidor recusou o lote.';
          const substantivo = tipo === 'Serviços' ? 'serviço' : tipo === 'Fornecedores' ? 'fornecedor' : 'conta';
          this.mensagemErroCsv = `${motivo} Nenhum ${substantivo} foi gravado; o lote foi rejeitado por completo.`;
          this.salvandoImportacao = false;
        },
      });
    });
  }
}
