import { permissionGuard } from '@core';
import { routes } from '../cliente.routes';

describe('Rota de solicitações do cliente',()=>{
  it('protege a consulta com a permissão de visualizar agendamentos',()=>{
    const route=routes.find(item=>item.path==='solicitacoes');
    expect(route?.canActivate).toContain(permissionGuard);
    expect(route?.data?.['requiredPermissions']).toBe('GERAL_AGENDAMENTO_VISUALIZAR');
    expect(route?.loadComponent).toBeDefined();
  });
});
