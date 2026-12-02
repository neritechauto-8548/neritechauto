import { permissionGuard } from '@core';
import { routes } from './veiculo.routes';

describe('Rotas de veículos vinculadas a clientes', () => {
  it('protege a listagem com a permissão de visualizar veículos ou a permissão legada geral', () => {
    const route = routes.find(candidate => candidate.path === '');
    expect(route?.canActivate).toContain(permissionGuard);
    expect(route?.data?.['permissionMode']).toBe('any');
    expect(route?.data?.['requiredPermissions']).toEqual([
      'ADMIN', 'GERAL_USUARIO', 'VEICULO_VISUALIZAR', 'perm_cliente_visualizar_veiculo',
    ]);
  });

  it('separa criação e edição pelas respectivas permissões do catálogo', () => {
    const createRoute = routes.find(candidate => candidate.path === 'cadastro');
    const editRoute = routes.find(candidate => candidate.path === 'editar/:id');
    expect(createRoute?.canActivate).toContain(permissionGuard);
    expect(createRoute?.data?.['requiredPermissions']).toContain('perm_cliente_criar_veiculo');
    expect(editRoute?.canActivate).toContain(permissionGuard);
    expect(editRoute?.data?.['requiredPermissions']).toContain('perm_cliente_editar_veiculo');
  });
});
