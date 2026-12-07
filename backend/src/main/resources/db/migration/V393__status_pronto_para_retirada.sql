INSERT INTO public.status_os (
    empresa_id, nome, descricao, codigo, cor_identificacao, icone, ordem_exibicao,
    permite_edicao, notifica_cliente, exige_aprovacao, finaliza_os, cancela_os,
    sistema, ativo, data_cadastro
)
SELECT e.id,
       'Pronto para retirada',
       'Serviço liberado para retirada; este status não registra a entrega física.',
       'PRONTO_RETIRADA',
       '#0F766E',
       'check-circle',
       COALESCE((SELECT MAX(s.ordem_exibicao) + 1 FROM public.status_os s WHERE s.empresa_id = e.id), 0),
       FALSE,
       FALSE,
       FALSE,
       FALSE,
       FALSE,
       TRUE,
       TRUE,
       CURRENT_TIMESTAMP
FROM public.empresa e
ON CONFLICT (empresa_id, codigo) DO NOTHING;
