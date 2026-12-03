import { permissionGuard } from '@core';
import { routes } from './pdv.routes';

describe('Rotas de PDV', () => {
  it('protege as superfícies de Venda direta com permissões existentes no catálogo', () => {
    const expectativas: Record<string, { permissao: string | string[]; any?: boolean }> = {
      '': { permissao: ['perm_venda_visualizar_vendas', 'perm_venda_criar_nova_venda'], any: true },
      'listar-vendas': { permissao: 'perm_venda_visualizar_vendas' },
      'detalhe-venda/:id': { permissao: 'perm_venda_visualizar_vendas' },
      indicadores: { permissao: 'perm_venda_visualizar_vendas' },
      'venda-balcao': { permissao: 'perm_venda_criar_nova_venda' },
      'venda-balcao/:id': { permissao: 'perm_venda_editar_venda' },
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
