-- BO-17 defines module-level access. Remove legacy grants that exceed the approved scope.
-- Keep profile rows and do not create replacement grants until action/resource rules are approved.
DELETE FROM public.perfis_permissoes_backoffice vinculacao
USING public.perfis_backoffice perfil, public.permissoes_backoffice permissao
WHERE vinculacao.perfil_id = perfil.id
  AND vinculacao.permissao_id = permissao.id
  AND (
      perfil.codigo = 'ADMINISTRADOR'
      OR (perfil.codigo = 'FINANCEIRO' AND permissao.codigo = 'assinaturas.editar')
      OR (perfil.codigo = 'OPERACOES' AND permissao.codigo = 'empresas.visualizar')
      OR (perfil.codigo = 'SUPORTE' AND permissao.codigo IN (
          'comunicacao.editar', 'auditoria.visualizar', 'usuarios.visualizar'
      ))
  );
