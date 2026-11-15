import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DynamicDialogRef, DynamicDialogConfig } from 'primeng/dynamicdialog';
import { TipoPergunta, PerguntaItem } from './questionamento';
import { NeriTechIcon } from '@shared/components';

@Component({
  selector: 'app-questionamento-item-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, NeriTechIcon],
  templateUrl: './questionamento-item-dialog.html',
})
export class QuestionamentoItemDialog implements OnInit {
  descricao = '';
  tipo: TipoPergunta = 'CL';
  opcoes: string[] = ['', ''];
  erro = '';
  isEdit = false;

  tipos = [
    { label: 'Única escolha', value: 'UE' as TipoPergunta },
    { label: 'Múltipla escolha', value: 'ME' as TipoPergunta },
    { label: 'Classificação', value: 'CL' as TipoPergunta },
    { label: 'Comentário', value: 'CO' as TipoPergunta },
  ];

  constructor(private ref: DynamicDialogRef, public config: DynamicDialogConfig) {}

  ngOnInit() {
    if (this.config?.data) {
      this.descricao = this.config.data.texto || '';
      const tipoAtual = this.config.data.tipo;
      this.tipo = tipoAtual === 'SN' ? 'UE' : tipoAtual === 'AV' ? 'CL' : tipoAtual === 'AB' ? 'CO' : (tipoAtual || 'CL');
      this.opcoes = [...(this.config.data.opcoes || (tipoAtual === 'SN' ? ['Sim', 'Não'] : ['', '']))];
      this.isEdit = !!this.config.data.texto;
    }
  }

  ajustarOpcoes(): void {
    if (this.tipo === 'UE' || this.tipo === 'ME') {
      if (this.opcoes.length < 2) this.opcoes = ['', ''];
    } else {
      this.opcoes = [];
    }
  }

  adicionarOpcao(): void { if (this.opcoes.length < 20) this.opcoes = [...this.opcoes, '']; }
  removerOpcao(index: number): void { if (this.opcoes.length > 2) this.opcoes = this.opcoes.filter((_, i) => i !== index); }

  cancelar(): void {
    this.ref.close();
  }

  salvar(): void {
    const value = this.descricao.trim();
    if (!value) {
      this.erro = 'A descrição da questão é obrigatória.';
      return;
    }
    if (value.length < 2) {
      this.erro = 'A descrição da questão deve ter pelo menos 2 caracteres.';
      return;
    }
    if (value.length > 255) {
      this.erro = 'A descrição da questão não pode exceder 255 caracteres.';
      return;
    }
    const opcoes = this.tipo === 'UE' || this.tipo === 'ME' ? this.opcoes.map(opcao => opcao.trim()).filter(Boolean) : [];
    if ((this.tipo === 'UE' || this.tipo === 'ME') && (opcoes.length < 2 || opcoes.length > 20 || new Set(opcoes.map(opcao => opcao.toLocaleLowerCase('pt-BR'))).size !== opcoes.length)) {
      this.erro = 'Informe de 2 a 20 opções diferentes para esta questão.';
      return;
    }
    this.erro = '';
    const result: PerguntaItem = { texto: value, tipo: this.tipo, opcoes };
    this.ref.close(result);
  }
}
