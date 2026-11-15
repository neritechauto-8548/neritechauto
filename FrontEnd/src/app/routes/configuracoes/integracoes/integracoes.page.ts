import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { IntegracoesService, EstadoIntegracaoEmpresa, EmpresaAtual } from './integracoes.service';

interface IntegracaoCatalogo {
  nome: string; categoria: string; descricao: string; tipo: 'matriz' | 'empresa';
  acao?: 'vinculo' | 'situacao' | 'contas' | 'configurar';
  explicacao?: string; uso?: string; permissao?: string;
}

@Component({
  selector: 'nt-integracoes', standalone: true, imports: [CommonModule, FormsModule],
  templateUrl: './integracoes.html', styleUrl: './integracoes.scss'
})
export class IntegracoesComponent {
  private readonly api = inject(IntegracoesService);
  busca = '';
  integracaoSelecionada: IntegracaoCatalogo | null = null;
  painelAberto = false;
  estadoEmpresa: EstadoIntegracaoEmpresa[] = [];
  empresa: EmpresaAtual | null = null;
  carregando = false;
  salvando = false;
  erro = '';
  token = '';
  mensagemErro = '';
  areas: Array<{ id: number; descricao: string }> = [];
  mapeamento = { funilaria: null as number | null, vidracaria: null as number | null,
    tapecaria: null as number | null, eletrica: null as number | null, mecanica: null as number | null };
  readonly catalogo: IntegracaoCatalogo[] = [
    { nome: 'Amazon Alexa', categoria: 'Comandos', tipo: 'matriz', acao: 'vinculo', descricao: 'Conecte sua conta Amazon e tenha acesso a comandos da Ultracar no seu dispositivo Alexa.', explicacao: 'Conecte sua conta Amazon para usar comandos da Ultracar em dispositivos Alexa.' },
    { nome: 'Catálogo Fraga', categoria: 'Produtos', tipo: 'matriz', descricao: 'Consulte o catálogo Fraga e tenha acesso a milhares de produtos para seu estoque.', explicacao: 'O Catálogo Fraga traz os dados de veículos pela placa e um catálogo com milhares de peças.', uso: 'Na busca de veículo por placa, no drawer de veículo e no Catálogo Fraga do modal Adicionar peças da OS.', permissao: 'Os usuários com a permissão da integração Fraga no grupo de usuário.' },
    { nome: 'Produtos Peça.Aí', categoria: 'Produtos', tipo: 'matriz', acao: 'situacao', descricao: 'Faça cotação e solicitação de compras de peças do Peça.Aí direto da ordem de serviço.', explicacao: 'A liberação do Peça.Aí é feita por empresa pelo time Ultracar.' },
    { nome: 'Bosch WOM', categoria: 'Produtos', tipo: 'matriz', acao: 'situacao', descricao: 'Crie e sincronize cestas de compra do catálogo de peças da Bosch direto na ordem de serviço.', explicacao: 'A liberação da Bosch WOM é feita por empresa pelo time Ultracar.' },
    { nome: 'Stone', categoria: 'Pagamentos', tipo: 'matriz', acao: 'contas', descricao: 'Cadastre as maquininhas Stone das contas da matriz para receber pagamentos no Ultracar.' },
    { nome: 'Solera AudatexWeb', categoria: 'Orçamentos', tipo: 'empresa', acao: 'configurar', descricao: 'Configure os tokens de acesso para habilitar a importação de orçamentos do sistema AudatexWeb.' },
    { nome: 'Importação Cilia', categoria: 'Orçamentos', tipo: 'empresa', acao: 'configurar', descricao: 'Configure os tokens de acesso para habilitar a importação de orçamentos do sistema Cilia.' }
  ];

  constructor() {
    this.carregarEstados();
    this.api.empresaAtual().subscribe({ next: empresa => this.empresa = empresa });
  }

  get integracoesMatriz(): IntegracaoCatalogo[] { return this.filtrar('matriz'); }
  get integracoesEmpresa(): IntegracaoCatalogo[] { return this.filtrar('empresa'); }

  private filtrar(tipo: IntegracaoCatalogo['tipo']): IntegracaoCatalogo[] {
    const termo = this.busca.trim().toLocaleLowerCase('pt-BR');
    return this.catalogo.filter(item => item.tipo === tipo && (!termo ||
      `${item.nome} ${item.categoria} ${item.descricao}`.toLocaleLowerCase('pt-BR').includes(termo)));
  }

  abrirAcao(item: IntegracaoCatalogo): void {
    this.integracaoSelecionada = item;
    this.painelAberto = true;
    this.token = '';
    this.mensagemErro = '';
    const estado = this.estadoEmpresa.find(e => e.integracao === (item.nome === 'Importação Cilia' ? 'IMPORTACAO_CILIA' : 'AUDATEX_WEB'));
    this.mapeamento = { funilaria: estado?.areaFunilariaId ?? null, vidracaria: estado?.areaVidracariaId ?? null,
      tapecaria: estado?.areaTapecariaId ?? null, eletrica: estado?.areaEletricaId ?? null, mecanica: estado?.areaMecanicaId ?? null };
    if (item.nome === 'Importação Cilia') this.api.listarAreas().subscribe({
      next: areas => this.areas = areas || [], error: erro => this.mensagemErro = this.descreverErro(erro)
    });
  }

  fecharPainel(): void { this.painelAberto = false; this.integracaoSelecionada = null; }

  carregarEstados(): void {
    this.carregando = true;
    this.erro = '';
    this.api.listar().pipe(finalize(() => this.carregando = false)).subscribe({
      next: estados => this.estadoEmpresa = estados || [],
      error: erro => { this.estadoEmpresa = []; this.erro = this.descreverErro(erro); }
    });
  }

  estado(item: IntegracaoCatalogo): boolean | null {
    const chave = this.chaveIntegracao(item);
    return chave ? this.estadoEmpresa.find(estado => estado.integracao === chave)?.configurada ?? false : null;
  }

  salvarConfiguracao(): void {
    if (!this.integracaoSelecionada || !this.token.trim() || this.salvando) return;
    const chave = this.chaveIntegracao(this.integracaoSelecionada);
    if (!chave) return;
    this.salvando = true;
    this.mensagemErro = '';
    this.api.salvar(chave, this.token.trim(), this.mapeamento).pipe(finalize(() => this.salvando = false)).subscribe({
      next: () => { this.token = ''; this.fecharPainel(); this.carregarEstados(); },
      error: erro => this.mensagemErro = this.descreverErro(erro)
    });
  }

  private chaveIntegracao(item: IntegracaoCatalogo): string | null {
    if (item.nome === 'Solera AudatexWeb') return 'AUDATEX_WEB';
    if (item.nome === 'Importação Cilia') return 'IMPORTACAO_CILIA';
    return null;
  }

  private descreverErro(erro: any): string {
    if (erro?.status === 403) return 'Você não tem permissão para configurar integrações.';
    if (erro?.status === 0) return 'Não foi possível conectar ao servidor. Tente novamente.';
    return erro?.error?.detail || erro?.error?.message || 'Não foi possível carregar ou salvar a configuração.';
  }
}
