import { permissionGuard } from '@core';
import { routes } from './pdv.routes';

describe('Rotas de PDV', () => {
  it('protege as superfícies de Venda direta com permissões existentes no catálogo', () => {
    const expectativas: Record<string, { permissao: string | string[]; any?: boolean }> = {
      '': { permissao: ['ADMIN', 'perm_venda_visualizar_vendas', 'perm_venda_criar_nova_venda'], any: true },
      'listar-vendas': { permissao: ['ADMIN', 'perm_venda_visualizar_vendas'], any: true },
      'detalhe-venda/:id': { permissao: ['ADMIN', 'perm_venda_visualizar_vendas'], any: true },
      indicadores: { permissao: ['ADMIN', 'perm_venda_visualizar_vendas'], any: true },
      'venda-balcao': { permissao: ['ADMIN', 'perm_venda_criar_nova_venda'], any: true },
      'venda-balcao/:id': { permissao: ['ADMIN', 'perm_venda_editar_venda'], any: true },
    };

    for (const [path, expectativa] of Object.entries(expectativas)) {
      const route = routes.find(candidate => candidate.path === path);
      expect(route?.canActivate).toContain(permissionGuard);
      expect(route?.data?.['requiredPermissions']).toEqual(expectativa.permissao);
      if (expectativa.any) expect(route?.data?.['permissionMode']).toBe('any');
      expect(route?.component).toBeDefined();
    }
  });
});
