import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgxPermissionsService } from 'ngx-permissions';
import { DataViewState, NeriTechIcon, PageHeader } from '@shared';
@Component({standalone:true,selector:'app-pdv-central',changeDetection:ChangeDetectionStrategy.OnPush,imports:[RouterLink,PageHeader,NeriTechIcon],templateUrl:'./pdv-central.html',styleUrl:'./pdv-central.scss'})
export class PdvCentral {
  private readonly permissoes = inject(NgxPermissionsService);
  get podeConsultar(): boolean { return this.temPermissao('perm_venda_visualizar_vendas'); }
  get podeCriar(): boolean { return this.temPermissao('perm_venda_criar_nova_venda'); }
  private temPermissao(permissao: string): boolean {
    return !!this.permissoes.getPermission('ADMIN') || !!this.permissoes.getPermission(permissao);
  }
}
