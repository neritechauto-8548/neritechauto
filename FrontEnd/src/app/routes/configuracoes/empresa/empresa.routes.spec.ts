import { permissionGuard } from '@core';
import { routes } from '../configuracoes.routes';

describe('Rota Empresa', () => {
  it('permite o mesmo perfil ADMIN aceito pelo menu e pela API', () => {
    const route = routes.find(item => item.path === 'empresa');

    expect(route?.canActivate).toContain(permissionGuard);
    expect(route?.data?.['requiredPermissions']).toEqual([
      'ADMIN',
      'GERAL_CONFIG_SISTEMA',
      'ADM_EMPRESA'
    ]);
    expect(route?.data?.['permissionMode']).toBe('any');
    expect(route?.data?.['permissions']).toBeUndefined();
  });
});
