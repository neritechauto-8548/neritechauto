-- Alinha os contratos JPA com as estruturas consolidadas de Fiscal, RH e Integrações.
-- Reaproveita colunas equivalentes e mantém as referências usadas nas consultas e relatórios.

ALTER TABLE public.aliquotas_impostos RENAME COLUMN aliquota_percentual TO aliquota;
ALTER TABLE public.aliquotas_impostos RENAME COLUMN observacoes TO descricao;
ALTER TABLE public.aliquotas_impostos
    ADD COLUMN padrao boolean not null,
    ADD COLUMN uf varchar(255),
    ALTER COLUMN aliquota TYPE numeric(10,4),
    ALTER COLUMN tipo_imposto DROP NOT NULL,
    ALTER COLUMN data_vigencia_inicio DROP NOT NULL;

ALTER TABLE public.avaliacoes_funcionarios RENAME COLUMN periodo_avaliacao TO periodo_avaliado;
ALTER TABLE public.avaliacoes_funcionarios RENAME COLUMN nota_geral TO nota_final;
ALTER TABLE public.avaliacoes_funcionarios RENAME COLUMN nota_qualidade_trabalho TO nota_qualidade;
ALTER TABLE public.avaliacoes_funcionarios RENAME COLUMN nota_relacionamento_cliente TO nota_atendimento_cliente;
ALTER TABLE public.avaliacoes_funcionarios RENAME COLUMN data_aprovacao_rh TO data_aprovacao;
ALTER TABLE public.avaliacoes_funcionarios RENAME COLUMN aprovada_por_rh TO aprovada_por;
ALTER TABLE public.avaliacoes_funcionarios RENAME COLUMN feedback_funcionario TO comentarios_funcionario;
ALTER TABLE public.avaliacoes_funcionarios
    ADD COLUMN aumento_salarial_sugerido numeric(5,2),
    ADD COLUMN bonus_sugerido numeric(8,2),
    ADD COLUMN data_ciencia_funcionario date,
    ADD COLUMN metas_estabelecidas TEXT,
    ADD COLUMN observacoes_avaliador TEXT,
    ADD COLUMN treinamentos_recomendados jsonb,
    ALTER COLUMN data_aprovacao TYPE date,
    ALTER COLUMN nota_qualidade TYPE numeric(3,2),
    ALTER COLUMN nota_atendimento_cliente TYPE numeric(3,2),
    ALTER COLUMN nota_conhecimento_tecnico TYPE numeric(3,2),
    ALTER COLUMN nota_iniciativa TYPE numeric(3,2),
    ALTER COLUMN nota_lideranca TYPE numeric(3,2),
    ALTER COLUMN nota_organizacao TYPE numeric(3,2),
    ALTER COLUMN nota_pontualidade TYPE numeric(3,2),
    ALTER COLUMN nota_produtividade TYPE numeric(3,2),
    ALTER COLUMN nota_trabalho_equipe TYPE numeric(3,2);

ALTER TABLE public.certificados_digitais
    ALTER COLUMN empresa_id SET NOT NULL,
    DROP COLUMN arquivo_certificado,
    DROP COLUMN senha_certificado,
    DROP COLUMN pin_token,
    ADD CONSTRAINT uq_certificados_digitais_empresa_id UNIQUE (empresa_id, id);

ALTER TABLE public.configuracoes_nfe RENAME COLUMN serie_nfe TO serie;
ALTER TABLE public.configuracoes_nfe RENAME COLUMN numeracao_atual TO proximo_numero;
ALTER TABLE public.configuracoes_nfe RENAME COLUMN email_xml_automatico TO enviar_email_destinatario;
ALTER TABLE public.configuracoes_nfe RENAME COLUMN salvar_xml_enviado TO salvar_xml;
ALTER TABLE public.configuracoes_nfe
    ADD COLUMN versao_layout varchar(255),
    ALTER COLUMN empresa_id SET NOT NULL,
    ALTER COLUMN certificado_digital_id DROP NOT NULL,
    ALTER COLUMN uf_emitente DROP NOT NULL,
    DROP CONSTRAINT fk_configuracoes_nfe_certificado,
    ADD CONSTRAINT fk_configuracoes_nfe_certificado_empresa FOREIGN KEY (empresa_id, certificado_digital_id) REFERENCES public.certificados_digitais (empresa_id, id),
    ADD CONSTRAINT uq_configuracoes_nfe_empresa_ambiente UNIQUE (empresa_id, ambiente);

ALTER TABLE public.cst_produtos
    ADD COLUMN codigo varchar(255) not null unique,
    ADD COLUMN descricao varchar(255) not null,
    ADD COLUMN tipo varchar(255),
    ALTER COLUMN cst_icms DROP NOT NULL,
    ALTER COLUMN cst_pis DROP NOT NULL,
    ALTER COLUMN cst_cofins DROP NOT NULL,
    ALTER COLUMN data_vigencia_inicio DROP NOT NULL;

ALTER TABLE public.documentos_funcionarios
    ADD COLUMN arquivo_tamanho_kb integer,
    ALTER COLUMN data_verificacao TYPE date;

ALTER TABLE public.escalas_trabalho
    ADD COLUMN data_fim date,
    ADD COLUMN data_inicio date not null,
    ADD COLUMN dias_folga integer,
    ADD COLUMN dias_trabalho integer,
    ADD COLUMN funcionario_id bigint not null,
    ADD COLUMN horario_trabalho_id bigint,
    ALTER COLUMN nome DROP NOT NULL,
    ALTER COLUMN mes_referencia DROP NOT NULL,
    ALTER COLUMN ano_referencia DROP NOT NULL,
    ADD CONSTRAINT fk_escalas_funcionario_empresa FOREIGN KEY (funcionario_id, empresa_id) REFERENCES public.funcionarios (id, empresa_id),
    ADD CONSTRAINT fk_escalas_horario FOREIGN KEY (horario_trabalho_id) REFERENCES public.horarios_trabalho (id);

ALTER TABLE public.faltas_atrasos RENAME COLUMN justificado TO justificada;
ALTER TABLE public.faltas_atrasos RENAME COLUMN descricao_justificativa TO justificativa;
ALTER TABLE public.faltas_atrasos RENAME COLUMN documento_comprobatorio_url TO anexo_comprovante_url;
ALTER TABLE public.faltas_atrasos RENAME COLUMN data_aprovacao_justificativa TO data_aprovacao;
ALTER TABLE public.faltas_atrasos RENAME COLUMN aprovada_por TO aprovado_por;
ALTER TABLE public.faltas_atrasos RENAME COLUMN desconto_folha TO valor_desconto;
ALTER TABLE public.faltas_atrasos RENAME COLUMN gera_advertencia TO advertencia_aplicada;
ALTER TABLE public.faltas_atrasos
    ADD COLUMN desconto_aplicado boolean,
    ADD COLUMN horas_falta numeric(4,2),
    ADD COLUMN minutos_atraso integer,
    ALTER COLUMN data_aprovacao TYPE date;

ALTER TABLE public.ferias_funcionarios RENAME COLUMN dias_vendidos TO dias_abono;
ALTER TABLE public.ferias_funcionarios RENAME COLUMN dias_usufruir TO dias_gozados;
ALTER TABLE public.ferias_funcionarios RENAME COLUMN data_retorno TO data_retorno_previsto;
ALTER TABLE public.ferias_funcionarios RENAME COLUMN aprovada_por TO aprovado_por;
ALTER TABLE public.ferias_funcionarios
    ADD COLUMN data_cancelamento date,
    ADD COLUMN dias_restantes integer,
    ADD COLUMN fracionada boolean,
    ADD COLUMN numero_fracao integer,
    ADD COLUMN cancelado_por bigint,
    ADD COLUMN solicitado_por bigint,
    ALTER COLUMN data_aprovacao TYPE date,
    ALTER COLUMN dias_gozados DROP NOT NULL,
    ALTER COLUMN data_inicio_ferias DROP NOT NULL,
    ALTER COLUMN data_fim_ferias DROP NOT NULL,
    ALTER COLUMN data_retorno_previsto DROP NOT NULL;

ALTER TABLE public.fin_previsoes_pagamento
    ALTER COLUMN dia_pagamento TYPE integer;

ALTER TABLE public.horarios_trabalho RENAME COLUMN segunda_entrada TO hora_entrada_seg;
ALTER TABLE public.horarios_trabalho RENAME COLUMN segunda_saida TO hora_saida_seg;
ALTER TABLE public.horarios_trabalho RENAME COLUMN terca_entrada TO hora_entrada_ter;
ALTER TABLE public.horarios_trabalho RENAME COLUMN terca_saida TO hora_saida_ter;
ALTER TABLE public.horarios_trabalho RENAME COLUMN quarta_entrada TO hora_entrada_qua;
ALTER TABLE public.horarios_trabalho RENAME COLUMN quarta_saida TO hora_saida_qua;
ALTER TABLE public.horarios_trabalho RENAME COLUMN quinta_entrada TO hora_entrada_qui;
ALTER TABLE public.horarios_trabalho RENAME COLUMN quinta_saida TO hora_saida_qui;
ALTER TABLE public.horarios_trabalho RENAME COLUMN sexta_entrada TO hora_entrada_sex;
ALTER TABLE public.horarios_trabalho RENAME COLUMN sexta_saida TO hora_saida_sex;
ALTER TABLE public.horarios_trabalho RENAME COLUMN sabado_entrada TO hora_entrada_sab;
ALTER TABLE public.horarios_trabalho RENAME COLUMN sabado_saida TO hora_saida_sab;
ALTER TABLE public.horarios_trabalho RENAME COLUMN domingo_entrada TO hora_entrada_dom;
ALTER TABLE public.horarios_trabalho RENAME COLUMN domingo_saida TO hora_saida_dom;
ALTER TABLE public.horarios_trabalho
    ADD COLUMN intervalo_almoco_minutos integer,
    ADD COLUMN tolerancia_atraso_minutos integer,
    ADD COLUMN empresa_id bigint not null,
    ADD COLUMN nome varchar(100) not null,
    ADD COLUMN descricao TEXT,
    ALTER COLUMN funcionario_id DROP NOT NULL,
    ALTER COLUMN data_inicio_vigencia DROP NOT NULL,
    ADD CONSTRAINT fk_horarios_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa (id);

ALTER TABLE public.integracoes_ativas RENAME COLUMN nome_integracao TO nome;
ALTER TABLE public.integracoes_ativas RENAME COLUMN tipo_integracao TO tipo;
ALTER TABLE public.integracoes_ativas RENAME COLUMN ativa TO ativo;
ALTER TABLE public.integracoes_ativas RENAME COLUMN observacoes TO descricao;
ALTER TABLE public.integracoes_ativas
    ADD COLUMN configuracoes json,
    ALTER COLUMN sistema_externo DROP NOT NULL;

ALTER TABLE public.logs_integracoes RENAME COLUMN status_http TO codigo_http;
ALTER TABLE public.logs_integracoes RENAME COLUMN data_requisicao TO data_execucao;
ALTER TABLE public.logs_integracoes RENAME COLUMN tipo_operacao TO operacao;
ALTER TABLE public.logs_integracoes RENAME COLUMN payload_requisicao TO requisicao;
ALTER TABLE public.logs_integracoes RENAME COLUMN payload_resposta TO resposta;
ALTER TABLE public.logs_integracoes
    ADD COLUMN status varchar(255) not null,
    ALTER COLUMN sucesso DROP NOT NULL;

ALTER TABLE public.mapeamentos_dados RENAME COLUMN entidade_origem TO entidade;
ALTER TABLE public.mapeamentos_dados RENAME COLUMN tipo_transformacao TO transformacao;
ALTER TABLE public.mapeamentos_dados RENAME COLUMN regra_transformacao TO regras_transformacao;
ALTER TABLE public.mapeamentos_dados
    ALTER COLUMN entidade_destino DROP NOT NULL;

ALTER TABLE public.ncm_produtos
    ALTER COLUMN aliquota_ipi_nacional TYPE double precision;

ALTER TABLE public.produtos
    ALTER COLUMN especificacoes_tecnicas TYPE jsonb USING especificacoes_tecnicas::jsonb;

ALTER TABLE public.produtos_fiscais
    ALTER COLUMN versao TYPE integer;

ALTER TABLE public.promocoes
    ALTER COLUMN canais_venda TYPE text USING canais_venda::text,
    ALTER COLUMN categorias_aplicaveis TYPE text USING categorias_aplicaveis::text,
    ALTER COLUMN clientes_aplicaveis TYPE text USING clientes_aplicaveis::text,
    ALTER COLUMN produtos_aplicaveis TYPE text USING produtos_aplicaveis::text;

ALTER TABLE public.sincronizacoes RENAME COLUMN entidade_origem TO entidade;
ALTER TABLE public.sincronizacoes RENAME COLUMN registros_erro TO registros_com_erro;
ALTER TABLE public.sincronizacoes RENAME COLUMN erros_encontrados TO log_erros;
ALTER TABLE public.sincronizacoes
    ALTER COLUMN data_inicio DROP NOT NULL;

ALTER TABLE public.sped_fiscal RENAME COLUMN data_inicial TO periodo_inicio;
ALTER TABLE public.sped_fiscal RENAME COLUMN data_final TO periodo_fim;
ALTER TABLE public.sped_fiscal RENAME COLUMN data_fim_geracao TO data_geracao;
ALTER TABLE public.sped_fiscal
    ADD COLUMN log_processamento varchar(255),
    ADD COLUMN tipo_arquivo varchar(255) not null,
    ADD COLUMN arquivo_gerado oid,
    ALTER COLUMN periodo_referencia DROP NOT NULL;

ALTER TABLE public.tokens_api RENAME COLUMN nome_token TO nome;
ALTER TABLE public.tokens_api RENAME COLUMN tipo_token TO tipo;
ALTER TABLE public.tokens_api RENAME COLUMN valor_token TO token;
ALTER TABLE public.tokens_api RENAME COLUMN escopo_permissoes TO escopos;
ALTER TABLE public.tokens_api
    ADD COLUMN ativo boolean not null,
    ALTER COLUMN data_criacao SET DEFAULT CURRENT_TIMESTAMP,
    ADD CONSTRAINT uq_tokens_api_token UNIQUE (token);

ALTER TABLE public.webhooks RENAME COLUMN nome_webhook TO nome;
ALTER TABLE public.webhooks RENAME COLUMN eventos_interesse TO evento;
ALTER TABLE public.webhooks RENAME COLUMN headers_customizados TO headers;
ALTER TABLE public.webhooks RENAME COLUMN secret_token TO secret_key;
ALTER TABLE public.webhooks RENAME COLUMN max_tentativas TO tentativas_maximas;
