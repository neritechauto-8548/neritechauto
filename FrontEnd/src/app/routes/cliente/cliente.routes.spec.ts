import { permissionGuard } from '@core';
import { routes } from './cliente.routes';

describe('Rotas de histórico de veículos', () => {
  it('usa a permissão específica de leitura de veículos e preserva o acesso legado', () => {
    for (const path of ['historico-veiculos', 'historico-veiculos/:id']) {
      const route = routes.find(candidate => candidate.path === path);
      expect(route?.canActivate).toContain(permissionGuard);
      expect(route?.data?.['permissionMode']).toBe('any');
      expect(route?.data?.['requiredPermissions']).toContain('perm_cliente_visualizar_veiculo');
      expect(route?.data?.['requiredPermissions']).toContain('GERAL_USUARIO');
    }
  });
});
