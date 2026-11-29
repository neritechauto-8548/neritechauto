-- Identifica convites emitidos antes da separação entre convite e recuperação.
UPDATE public.usuarios u
SET convite_pendente = true
WHERE u.deve_trocar_senha AND u.ultimo_acesso IS NULL AND EXISTS (
    SELECT 1 FROM public.logs_alteracoes l
    WHERE l.empresa_id = u.empresa_id AND l.registro_id = u.id
      AND l.tabela_afetada = 'usuarios' AND l.contexto_operacao = 'ADM-003'
      AND l.valores_novos LIKE '%"convite"%'
);

UPDATE public.tokens_recuperacao_senha t
SET convite = true
FROM public.usuarios u
WHERE u.id = t.usuario_id AND u.convite_pendente AND NOT t.usado
  AND t.data_expiracao >= t.data_criacao + interval '47 hours';

ALTER TABLE public.funcionarios ADD CONSTRAINT fk_funcionarios_usuario_empresa
    FOREIGN KEY (usuario_id, empresa_id) REFERENCES public.usuarios (id, empresa_id);
