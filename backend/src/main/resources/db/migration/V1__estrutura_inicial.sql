-- Esquema inicial do SaaS. Requer PostgreSQL 15 ou superior.
-- Tabelas, sequências e visões precedem os índices e as restrições entre tabelas.
SET LOCAL search_path = pg_catalog, public;

CREATE TABLE public.instalacao_sistema (
    unica boolean PRIMARY KEY DEFAULT true CHECK (unica),
    concluida_em timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE FUNCTION public.fn_cliente_set_data_cadastro() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NEW.data_cadastro IS NULL THEN
        NEW.data_cadastro := CURRENT_TIMESTAMP;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TABLE public.acessorios_veiculo (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    descricao character varying(200) NOT NULL,
    checklist boolean DEFAULT false NOT NULL,
    padrao boolean DEFAULT false NOT NULL,
    ativo boolean DEFAULT true NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    versao integer DEFAULT 0 NOT NULL,
    comentario character varying(500),
    CONSTRAINT ck_acessorio_nome CHECK ((length(TRIM(BOTH FROM descricao)) > 0))
);

CREATE SEQUENCE public.acessorios_veiculo_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.acessorios_veiculo_id_seq OWNED BY public.acessorios_veiculo.id;

CREATE SEQUENCE public.seq_agd_agendamentos_id
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.agd_agendamentos (
    id bigint DEFAULT nextval('public.seq_agd_agendamentos_id'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    numero_agendamento character varying(20) NOT NULL,
    cliente_id bigint NOT NULL,
    veiculo_id bigint,
    tipo_agendamento_id bigint,
    data_agendamento date NOT NULL,
    hora_inicio time without time zone NOT NULL,
    hora_fim time without time zone NOT NULL,
    duracao_estimada_minutos integer NOT NULL,
    servicos_solicitados text,
    problema_relatado text,
    observacoes_cliente text,
    observacoes_internas text,
    mecanico_preferido_id bigint,
    mecanico_alocado_id bigint,
    recursos_necessarios text,
    status character varying(30) NOT NULL,
    confirmado_cliente boolean DEFAULT false,
    data_confirmacao timestamp without time zone,
    metodo_confirmacao character varying(30),
    lembrete_enviado boolean DEFAULT false,
    data_lembrete timestamp without time zone,
    chegada_cliente timestamp without time zone,
    inicio_atendimento timestamp without time zone,
    fim_atendimento timestamp without time zone,
    avaliacao_atendimento integer,
    comentario_avaliacao text,
    ordem_servico_gerada_id bigint,
    valor_estimado numeric(10,2),
    forma_pagamento_preferida_id bigint,
    canal_agendamento character varying(30) NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    agendado_por bigint,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    atualizado_por bigint,
    criado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT agd_agendamentos_avaliacao_atendimento_check CHECK (((avaliacao_atendimento >= 1) AND (avaliacao_atendimento <= 5))),
    CONSTRAINT agd_agendamentos_canal_agendamento_check CHECK (((canal_agendamento)::text = ANY ((ARRAY['TELEFONE'::character varying, 'WHATSAPP'::character varying, 'SITE'::character varying, 'APP'::character varying, 'PRESENCIAL'::character varying, 'INDICACAO'::character varying])::text[]))),
    CONSTRAINT agd_agendamentos_metodo_confirmacao_check CHECK (((metodo_confirmacao)::text = ANY ((ARRAY['TELEFONE'::character varying, 'WHATSAPP'::character varying, 'EMAIL'::character varying, 'SMS'::character varying, 'PRESENCIAL'::character varying])::text[]))),
    CONSTRAINT ck_agd_agendamentos_status CHECK (((status)::text = ANY ((ARRAY['AGENDADO'::character varying, 'CONFIRMADO'::character varying, 'EM_ANDAMENTO'::character varying, 'CONCLUIDO'::character varying, 'CANCELADO'::character varying, 'NAO_COMPARECEU'::character varying, 'REAGENDADO'::character varying, 'RECUSADO'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_agd_bloqueios_agenda_id
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.agd_bloqueios_agenda (
    id bigint DEFAULT nextval('public.seq_agd_bloqueios_agenda_id'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    funcionario_id bigint,
    tipo_bloqueio character varying(30) NOT NULL,
    data_inicio date NOT NULL,
    data_fim date NOT NULL,
    hora_inicio time without time zone,
    hora_fim time without time zone,
    recorrente boolean DEFAULT false,
    dias_semana_recorrencia character varying(7),
    motivo text NOT NULL,
    afeta_todos_funcionarios boolean DEFAULT false,
    funcionarios_afetados text,
    observacoes text,
    ativo boolean DEFAULT true,
    criado_por bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    nome_funcionario character varying(255),
    CONSTRAINT agd_bloqueios_agenda_tipo_bloqueio_check CHECK (((tipo_bloqueio)::text = ANY ((ARRAY['FERIAS'::character varying, 'LICENCA'::character varying, 'TREINAMENTO'::character varying, 'REUNIAO'::character varying, 'MANUTENCAO'::character varying, 'OUTROS'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_agd_disponibilidade_agenda_id
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.agd_disponibilidade_agenda (
    id bigint DEFAULT nextval('public.seq_agd_disponibilidade_agenda_id'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    funcionario_id bigint,
    data_disponibilidade date NOT NULL,
    dia_semana integer NOT NULL,
    hora_inicio time without time zone NOT NULL,
    hora_fim time without time zone NOT NULL,
    intervalo_almoco_inicio time without time zone,
    intervalo_almoco_fim time without time zone,
    disponivel boolean DEFAULT true,
    capacidade_atendimentos integer DEFAULT 1,
    especialidades_disponiveis text,
    tipos_agendamento_aceitos text,
    observacoes text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    nome_funcionario character varying(255),
    CONSTRAINT agd_disponibilidade_agenda_dia_semana_check CHECK (((dia_semana >= 0) AND (dia_semana <= 6)))
);

CREATE SEQUENCE public.seq_agd_lembretes_agendamento_id
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.agd_lembretes_agendamento (
    id bigint DEFAULT nextval('public.seq_agd_lembretes_agendamento_id'::regclass) NOT NULL,
    agendamento_id bigint NOT NULL,
    tipo_lembrete character varying(30) NOT NULL,
    destinatario character varying(255) NOT NULL,
    assunto character varying(255),
    mensagem text NOT NULL,
    data_agendamento_envio timestamp without time zone NOT NULL,
    data_envio timestamp without time zone,
    status_envio character varying(30) NOT NULL,
    tentativas_envio integer DEFAULT 0,
    erro_envio text,
    resposta_cliente text,
    data_resposta timestamp without time zone,
    custo_envio numeric(6,4),
    template_usado character varying(100),
    variaveis_template text,
    automatico boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT agd_lembretes_agendamento_status_envio_check CHECK (((status_envio)::text = ANY ((ARRAY['AGENDADO'::character varying, 'ENVIADO'::character varying, 'ENTREGUE'::character varying, 'FALHOU'::character varying, 'CANCELADO'::character varying])::text[]))),
    CONSTRAINT agd_lembretes_agendamento_tipo_lembrete_check CHECK (((tipo_lembrete)::text = ANY ((ARRAY['SMS'::character varying, 'EMAIL'::character varying, 'WHATSAPP'::character varying, 'LIGACAO'::character varying, 'PUSH_NOTIFICATION'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_agd_lista_espera_id
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.agd_lista_espera (
    id bigint DEFAULT nextval('public.seq_agd_lista_espera_id'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    cliente_id bigint NOT NULL,
    veiculo_id bigint NOT NULL,
    tipo_agendamento_id bigint,
    data_preferida date,
    periodo_preferido character varying(30),
    servicos_desejados text,
    mecanico_preferido_id bigint,
    urgencia character varying(30) NOT NULL,
    observacoes text,
    notificar_disponibilidade boolean DEFAULT true,
    telefone_contato character varying(20) NOT NULL,
    email_contato character varying(255),
    whatsapp_contato character varying(20),
    raio_disponibilidade_km integer DEFAULT 0,
    flexibilidade_data_dias integer DEFAULT 7,
    status character varying(30) NOT NULL,
    data_notificacao timestamp without time zone,
    data_expiracao timestamp without time zone,
    agendamento_gerado_id bigint,
    posicao_lista integer,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    cadastrado_por bigint,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT agd_lista_espera_periodo_preferido_check CHECK (((periodo_preferido)::text = ANY ((ARRAY['MANHA'::character varying, 'TARDE'::character varying, 'NOITE'::character varying, 'QUALQUER'::character varying])::text[]))),
    CONSTRAINT agd_lista_espera_status_check CHECK (((status)::text = ANY ((ARRAY['AGUARDANDO'::character varying, 'NOTIFICADO'::character varying, 'AGENDADO'::character varying, 'CANCELADO'::character varying, 'EXPIRADO'::character varying])::text[]))),
    CONSTRAINT agd_lista_espera_urgencia_check CHECK (((urgencia)::text = ANY ((ARRAY['BAIXA'::character varying, 'MEDIA'::character varying, 'ALTA'::character varying, 'URGENTE'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_agd_no_shows_id
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.agd_no_shows (
    id bigint DEFAULT nextval('public.seq_agd_no_shows_id'::regclass) NOT NULL,
    agendamento_id bigint NOT NULL,
    cliente_id bigint NOT NULL,
    data_agendamento date NOT NULL,
    hora_agendamento time without time zone NOT NULL,
    tempo_tolerancia_minutos integer DEFAULT 15,
    tentativas_contato integer DEFAULT 0,
    meio_contato_tentado text,
    reagendado boolean DEFAULT false,
    novo_agendamento_id bigint,
    taxa_no_show numeric(6,2) DEFAULT 0,
    taxa_aplicada boolean DEFAULT false,
    motivo_declarado text,
    justificativa_aceita boolean DEFAULT false,
    observacoes text,
    registrado_por bigint,
    data_registro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL
);

CREATE SEQUENCE public.seq_agd_reagendamentos_id
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.agd_reagendamentos (
    id bigint DEFAULT nextval('public.seq_agd_reagendamentos_id'::regclass) NOT NULL,
    agendamento_original_id bigint NOT NULL,
    agendamento_novo_id bigint,
    data_original date NOT NULL,
    hora_original time without time zone NOT NULL,
    data_novo date NOT NULL,
    hora_novo time without time zone NOT NULL,
    motivo_reagendamento character varying(30) NOT NULL,
    descricao_motivo text,
    solicitado_por character varying(30) NOT NULL,
    taxa_reagendamento numeric(6,2) DEFAULT 0,
    aprovado_cliente boolean DEFAULT false,
    data_aprovacao timestamp without time zone,
    observacoes text,
    usuario_responsavel bigint,
    data_reagendamento timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT agd_reagendamentos_motivo_reagendamento_check CHECK (((motivo_reagendamento)::text = ANY ((ARRAY['SOLICITACAO_CLIENTE'::character varying, 'INDISPONIBILIDADE_MECANICO'::character varying, 'FALTA_RECURSO'::character varying, 'EMERGENCIA'::character varying, 'OUTROS'::character varying])::text[]))),
    CONSTRAINT agd_reagendamentos_solicitado_por_check CHECK (((solicitado_por)::text = ANY ((ARRAY['CLIENTE'::character varying, 'OFICINA'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_agd_recursos_agenda_id
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.agd_recursos_agenda (
    id bigint DEFAULT nextval('public.seq_agd_recursos_agenda_id'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    nome_recurso character varying(100) NOT NULL,
    tipo_recurso character varying(30) NOT NULL,
    descricao text,
    capacidade_simultanea integer DEFAULT 1,
    localizacao character varying(255),
    disponivel boolean DEFAULT true,
    requer_agendamento boolean DEFAULT true,
    tempo_setup_minutos integer DEFAULT 0,
    tempo_cleanup_minutos integer DEFAULT 0,
    custo_hora numeric(8,2) DEFAULT 0,
    observacoes text,
    responsavel_id bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT agd_recursos_agenda_tipo_recurso_check CHECK (((tipo_recurso)::text = ANY ((ARRAY['ELEVADOR'::character varying, 'EQUIPAMENTO'::character varying, 'FERRAMENTA'::character varying, 'BAIA'::character varying, 'SALA'::character varying, 'VEICULO_CORTESIA'::character varying])::text[])))
);

CREATE TABLE public.agd_reservas_recursos_os (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    recurso_id bigint NOT NULL,
    ordem_servico_id bigint NOT NULL,
    chave uuid NOT NULL,
    inicio timestamp without time zone NOT NULL,
    fim timestamp without time zone NOT NULL,
    estado character varying(20) NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    criado_por bigint NOT NULL,
    atualizado_por bigint NOT NULL,
    criado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT agd_reservas_recursos_os_check CHECK ((fim > inicio)),
    CONSTRAINT agd_reservas_recursos_os_estado_check CHECK (((estado)::text = ANY ((ARRAY['RESERVADO'::character varying, 'OCUPADO'::character varying, 'LIBERADO'::character varying, 'CANCELADO'::character varying])::text[])))
);

CREATE SEQUENCE public.agd_reservas_recursos_os_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.agd_reservas_recursos_os_id_seq OWNED BY public.agd_reservas_recursos_os.id;

CREATE SEQUENCE public.seq_agd_tipos_agendamento_id
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.agd_tipos_agendamento (
    id bigint DEFAULT nextval('public.seq_agd_tipos_agendamento_id'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    nome character varying(100) NOT NULL,
    descricao text,
    cor_identificacao character varying(7),
    icone character varying(50),
    duracao_padrao_minutos integer NOT NULL,
    permite_encaixe boolean DEFAULT false,
    requer_orcamento boolean DEFAULT false,
    servicos_inclusos text,
    observacoes_padrao text,
    ativo boolean DEFAULT true,
    ordem_exibicao integer DEFAULT 0,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL
);

CREATE SEQUENCE public.alertas_estoque_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.alertas_estoque (
    id bigint DEFAULT nextval('public.alertas_estoque_seq'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    produto_id bigint NOT NULL,
    tipo_alerta character varying(30) NOT NULL,
    descricao text NOT NULL,
    nivel_prioridade character varying(20),
    quantidade_atual numeric(10,2),
    quantidade_referencia numeric(10,2),
    data_vencimento date,
    dias_parado integer,
    valor_envolvido numeric(15,2),
    status character varying(20) DEFAULT 'ATIVO'::character varying,
    usuario_responsavel bigint,
    data_resolucao timestamp without time zone,
    observacoes_resolucao text,
    notificacao_enviada boolean DEFAULT false,
    data_notificacao timestamp without time zone,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0,
    CONSTRAINT alertas_estoque_nivel_prioridade_check CHECK (((nivel_prioridade)::text = ANY ((ARRAY['BAIXA'::character varying, 'MEDIA'::character varying, 'ALTA'::character varying, 'CRITICA'::character varying])::text[]))),
    CONSTRAINT alertas_estoque_status_check CHECK (((status)::text = ANY ((ARRAY['ATIVO'::character varying, 'NOTIFICADO'::character varying, 'RESOLVIDO'::character varying, 'IGNORADO'::character varying])::text[]))),
    CONSTRAINT alertas_estoque_tipo_alerta_check CHECK (((tipo_alerta)::text = ANY ((ARRAY['ESTOQUE_BAIXO'::character varying, 'ESTOQUE_ALTO'::character varying, 'SEM_ESTOQUE'::character varying, 'VALIDADE_PROXIMA'::character varying, 'PRODUTO_PARADO'::character varying, 'RUPTURA'::character varying])::text[])))
);

CREATE TABLE public.aliquotas_fcp_empresa (
    empresa_id bigint NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    atualizado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    fcp_a_c numeric(15,4),
    fcp_a_l numeric(15,4),
    fcp_a_m numeric(15,4),
    fcp_a_p numeric(15,4),
    fcp_b_a numeric(15,4),
    fcp_c_e numeric(15,4),
    fcp_d_f numeric(15,4),
    fcp_e_s numeric(15,4),
    fcp_g_o numeric(15,4),
    fcp_m_a numeric(15,4),
    fcp_m_g numeric(15,4),
    fcp_m_s numeric(15,4),
    fcp_m_t numeric(15,4),
    fcp_p_a numeric(15,4),
    fcp_p_b numeric(15,4),
    fcp_p_e numeric(15,4),
    fcp_p_i numeric(15,4),
    fcp_p_r numeric(15,4),
    fcp_r_j numeric(15,4),
    fcp_r_n numeric(15,4),
    fcp_r_o numeric(15,4),
    fcp_r_r numeric(15,4),
    fcp_r_s numeric(15,4),
    fcp_s_c numeric(15,4),
    fcp_s_e numeric(15,4),
    fcp_s_p numeric(15,4),
    fcp_t_o numeric(15,4)
);

CREATE SEQUENCE public.seq_aliquotas_impostos
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.aliquotas_impostos (
    id bigint DEFAULT nextval('public.seq_aliquotas_impostos'::regclass) NOT NULL,
    regime_tributario_id bigint,
    tipo_imposto character varying(20) NOT NULL,
    nome_imposto character varying(100) NOT NULL,
    aliquota_percentual numeric(8,4) NOT NULL,
    base_calculo character varying(50),
    faixa_inicial numeric(15,2) DEFAULT 0,
    faixa_final numeric(15,2),
    anexo_simples character varying(5),
    atividade_cnae character varying(10),
    data_vigencia_inicio date NOT NULL,
    data_vigencia_fim date,
    observacoes text,
    ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL
);

CREATE SEQUENCE public.seq_anexos_os
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.anexos_os (
    id bigint DEFAULT nextval('public.seq_anexos_os'::regclass) NOT NULL,
    ordem_servico_id bigint NOT NULL,
    tipo_anexo character varying(20),
    nome_arquivo character varying(255) NOT NULL,
    descricao text,
    arquivo_url character varying(500) NOT NULL,
    arquivo_tamanho bigint,
    tipo_mime character varying(100),
    hash_arquivo character varying(128),
    versao integer DEFAULT 1,
    categoria character varying(100),
    tags character varying(255),
    visivel_cliente boolean DEFAULT true,
    requer_aprovacao boolean DEFAULT false,
    aprovado boolean DEFAULT false,
    data_aprovacao timestamp without time zone,
    aprovado_por bigint,
    usuario_upload_id bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    versao_registro integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    CONSTRAINT chk_anexos_os_tipo CHECK (((tipo_anexo)::text = ANY ((ARRAY['DOCUMENTO'::character varying, 'MANUAL'::character varying, 'CERTIFICADO'::character varying, 'GARANTIA'::character varying, 'NOTA_FISCAL'::character varying, 'COMPROVANTE'::character varying, 'OUTROS'::character varying])::text[])))
);

CREATE TABLE public.anos_modelo (
    id bigint NOT NULL,
    modelo_id bigint NOT NULL,
    ano_fabricacao integer NOT NULL,
    ano_modelo integer NOT NULL,
    codigo_fipe character varying(20),
    valor_fipe numeric(12,2),
    data_valor_fipe date,
    versao integer DEFAULT 0,
    data_cadastro timestamp without time zone NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    empresa_id bigint
);

CREATE SEQUENCE public.anos_modelo_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.anos_modelo_id_seq OWNED BY public.anos_modelo.id;

CREATE TABLE public.aplicacoes_servico_modelo (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    servico_id bigint NOT NULL,
    marca_id bigint NOT NULL,
    modelo_id bigint NOT NULL,
    tempo numeric(8,2) NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT aplicacoes_servico_modelo_tempo_check CHECK ((tempo > (0)::numeric))
);

CREATE SEQUENCE public.aplicacoes_servico_modelo_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.aplicacoes_servico_modelo_id_seq OWNED BY public.aplicacoes_servico_modelo.id;

CREATE SEQUENCE public.seq_aprovacoes_cliente
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.aprovacoes_cliente (
    id bigint DEFAULT nextval('public.seq_aprovacoes_cliente'::regclass) NOT NULL,
    ordem_servico_id bigint NOT NULL,
    orcamento_id bigint,
    tipo_aprovacao character varying(30),
    descricao text NOT NULL,
    valor_aprovado numeric(10,2),
    prazo_adicional_horas integer,
    metodo_aprovacao character varying(20),
    aprovado_por character varying(255) NOT NULL,
    documento_aprovador character varying(20),
    telefone_aprovador character varying(20),
    email_aprovador character varying(255),
    data_solicitacao timestamp without time zone NOT NULL,
    data_aprovacao timestamp without time zone,
    data_expiracao timestamp without time zone,
    status character varying(20),
    token_aprovacao character varying(100),
    ip_aprovacao character varying(45),
    assinatura_digital text,
    motivo_rejeicao text,
    observacoes text,
    anexos_comprobatorios jsonb,
    usuario_solicitante_id bigint,
    versao integer DEFAULT 0,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    CONSTRAINT chk_aprovacoes_cliente_metodo CHECK (((metodo_aprovacao)::text = ANY ((ARRAY['PRESENCIAL'::character varying, 'TELEFONE'::character varying, 'WHATSAPP'::character varying, 'EMAIL'::character varying, 'APP'::character varying, 'SITE'::character varying])::text[]))),
    CONSTRAINT chk_aprovacoes_cliente_status CHECK (((status)::text = ANY ((ARRAY['PENDENTE'::character varying, 'APROVADO'::character varying, 'REJEITADO'::character varying, 'EXPIRADO'::character varying])::text[]))),
    CONSTRAINT chk_aprovacoes_cliente_tipo CHECK (((tipo_aprovacao)::text = ANY ((ARRAY['ORCAMENTO'::character varying, 'SERVICO_ADICIONAL'::character varying, 'ALTERACAO_VALOR'::character varying, 'ALTERACAO_PRAZO'::character varying])::text[])))
);

CREATE TABLE public.assinaturas_empresas (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    plano_id bigint NOT NULL,
    data_inicio date NOT NULL,
    data_fim date NOT NULL,
    data_vencimento_mensal integer DEFAULT 5,
    valor_mensal numeric(10,2) NOT NULL,
    valor_anual numeric(10,2),
    desconto_percentual numeric(5,2) DEFAULT 0,
    status character varying(20),
    forma_pagamento character varying(20),
    renovacao_automatica boolean DEFAULT true,
    data_cancelamento date,
    motivo_cancelamento text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    stripe_subscription_id character varying(255),
    stripe_product_id character varying(255),
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    trial_ends_at timestamp without time zone,
    subscription_ends_at timestamp without time zone,
    grace_period_ends_at timestamp without time zone,
    stripe_customer_id character varying(255)
);

CREATE SEQUENCE public.assinaturas_empresas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.assinaturas_empresas_id_seq OWNED BY public.assinaturas_empresas.id;

CREATE TABLE public.autorizacoes_fiscais_empresa (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    documento character varying(14) NOT NULL,
    email character varying(254) NOT NULL,
    ordem integer NOT NULL
);

CREATE SEQUENCE public.autorizacoes_fiscais_empresa_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.autorizacoes_fiscais_empresa_id_seq OWNED BY public.autorizacoes_fiscais_empresa.id;

CREATE SEQUENCE public.seq_avaliacoes_funcionarios
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.avaliacoes_funcionarios (
    id bigint DEFAULT nextval('public.seq_avaliacoes_funcionarios'::regclass) NOT NULL,
    funcionario_id bigint NOT NULL,
    periodo_avaliacao character varying(20) NOT NULL,
    tipo_avaliacao character varying(20),
    avaliador_id bigint,
    data_avaliacao date NOT NULL,
    nota_pontualidade integer,
    nota_assiduidade integer,
    nota_qualidade_trabalho integer,
    nota_produtividade integer,
    nota_iniciativa integer,
    nota_trabalho_equipe integer,
    nota_lideranca integer,
    nota_comunicacao integer,
    nota_organizacao integer,
    nota_relacionamento_cliente integer,
    nota_conhecimento_tecnico integer,
    nota_aprendizado integer,
    nota_geral numeric(4,2) NOT NULL,
    pontos_fortes text,
    pontos_melhoria text,
    objetivos_periodo text,
    metas_alcancadas text,
    plano_desenvolvimento text,
    feedback_funcionario text,
    recomendacao character varying(20),
    aprovada_rh boolean DEFAULT false,
    data_aprovacao_rh timestamp without time zone,
    aprovada_por_rh bigint,
    observacoes_rh text,
    proxima_avaliacao date,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    nome_avaliador character varying(255),
    CONSTRAINT chk_avaliacoes_recomendacao CHECK (((recomendacao)::text = ANY ((ARRAY['PROMOCAO'::character varying, 'MANUTENCAO'::character varying, 'TREINAMENTO'::character varying, 'ATENCAO'::character varying, 'DESLIGAMENTO'::character varying])::text[]))),
    CONSTRAINT chk_avaliacoes_tipo CHECK (((tipo_avaliacao)::text = ANY ((ARRAY['PERIODICA'::character varying, 'PROMOCAO'::character varying, 'EXPERIENCIA'::character varying, 'DESLIGAMENTO'::character varying, 'ESPECIAL'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_avaliacoes_servico
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.avaliacoes_servico (
    id bigint DEFAULT nextval('public.seq_avaliacoes_servico'::regclass) NOT NULL,
    ordem_servico_id bigint NOT NULL,
    cliente_id bigint,
    nota_geral integer NOT NULL,
    nota_atendimento integer,
    nota_qualidade_servico integer,
    nota_prazo_entrega integer,
    nota_preco_justo integer,
    nota_limpeza_organizacao integer,
    comentario_positivo text,
    comentario_negativo text,
    sugestoes_melhoria text,
    recomendaria_oficina boolean,
    voltaria_oficina boolean,
    canal_avaliacao character varying(20),
    ip_avaliacao character varying(45),
    token_avaliacao character varying(100),
    data_envio_solicitacao timestamp without time zone,
    data_avaliacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    respondida_por character varying(255),
    publica boolean DEFAULT false,
    aprovada_publicacao boolean DEFAULT false,
    resposta_empresa text,
    data_resposta_empresa timestamp without time zone,
    usuario_resposta_id bigint,
    versao integer DEFAULT 0,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    CONSTRAINT chk_avaliacoes_servico_canal CHECK (((canal_avaliacao)::text = ANY ((ARRAY['EMAIL'::character varying, 'SMS'::character varying, 'WHATSAPP'::character varying, 'TELEFONE'::character varying, 'PRESENCIAL'::character varying, 'SITE'::character varying, 'APP'::character varying])::text[]))),
    CONSTRAINT chk_avaliacoes_servico_nota_atendimento CHECK (((nota_atendimento IS NULL) OR ((nota_atendimento >= 1) AND (nota_atendimento <= 5)))),
    CONSTRAINT chk_avaliacoes_servico_nota_geral CHECK (((nota_geral >= 1) AND (nota_geral <= 5))),
    CONSTRAINT chk_avaliacoes_servico_nota_limpeza CHECK (((nota_limpeza_organizacao IS NULL) OR ((nota_limpeza_organizacao >= 1) AND (nota_limpeza_organizacao <= 5)))),
    CONSTRAINT chk_avaliacoes_servico_nota_prazo CHECK (((nota_prazo_entrega IS NULL) OR ((nota_prazo_entrega >= 1) AND (nota_prazo_entrega <= 5)))),
    CONSTRAINT chk_avaliacoes_servico_nota_preco CHECK (((nota_preco_justo IS NULL) OR ((nota_preco_justo >= 1) AND (nota_preco_justo <= 5)))),
    CONSTRAINT chk_avaliacoes_servico_nota_qualidade CHECK (((nota_qualidade_servico IS NULL) OR ((nota_qualidade_servico >= 1) AND (nota_qualidade_servico <= 5))))
);

CREATE SEQUENCE public.seq_backups
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.backups (
    id bigint DEFAULT nextval('public.seq_backups'::regclass) NOT NULL,
    empresa_id bigint,
    tipo_backup character varying(20),
    nome_arquivo character varying(255) NOT NULL,
    caminho_arquivo character varying(500) NOT NULL,
    tamanho_arquivo_bytes bigint,
    hash_arquivo character varying(128),
    data_inicio timestamp without time zone NOT NULL,
    data_fim timestamp without time zone,
    duracao_minutos integer,
    status character varying(20),
    automatico boolean DEFAULT true,
    tabelas_incluidas text,
    total_registros bigint,
    compressao_utilizada character varying(50),
    taxa_compressao numeric(5,2),
    senha_protegido boolean DEFAULT false,
    criptografado boolean DEFAULT false,
    algoritmo_criptografia character varying(50),
    local_armazenamento character varying(20),
    provedor_nuvem character varying(50),
    url_download character varying(500),
    data_expiracao timestamp without time zone,
    testado_restauracao boolean DEFAULT false,
    data_teste_restauracao timestamp without time zone,
    resultado_teste text,
    erro_backup text,
    observacoes text,
    executado_por bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT backups_local_armazenamento_check CHECK (((local_armazenamento)::text = ANY ((ARRAY['LOCAL'::character varying, 'NUVEM'::character varying, 'EXTERNO'::character varying])::text[]))),
    CONSTRAINT backups_status_check CHECK (((status)::text = ANY ((ARRAY['EM_ANDAMENTO'::character varying, 'CONCLUIDO'::character varying, 'FALHOU'::character varying, 'CANCELADO'::character varying])::text[]))),
    CONSTRAINT backups_tipo_backup_check CHECK (((tipo_backup)::text = ANY ((ARRAY['COMPLETO'::character varying, 'INCREMENTAL'::character varying, 'DIFERENCIAL'::character varying, 'TRANSACIONAL'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_cargos
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.cargos (
    id bigint DEFAULT nextval('public.seq_cargos'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    nome character varying(100) NOT NULL,
    descricao text,
    codigo_cbo character varying(10),
    nivel_hierarquico integer DEFAULT 1,
    cargo_superior_id bigint,
    salario_base_minimo numeric(10,2),
    salario_base_maximo numeric(10,2),
    requisitos text,
    responsabilidades text,
    beneficios text,
    tem_comissao boolean DEFAULT false,
    percentual_comissao_padrao numeric(5,2),
    meta_vendas_mensal numeric(10,2),
    carga_horaria_semanal integer DEFAULT 44,
    ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    area_id bigint,
    tipo character varying(60)
);

CREATE TABLE public.categorias_cliente (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    descricao character varying(100) NOT NULL,
    cor character varying(9) NOT NULL,
    criado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE public.categorias_cliente_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.categorias_cliente_id_seq OWNED BY public.categorias_cliente.id;

CREATE TABLE public.categorias_produtos (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    nome character varying(100) NOT NULL,
    ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0
);

CREATE SEQUENCE public.categorias_produtos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.categorias_produtos_id_seq OWNED BY public.categorias_produtos.id;

CREATE SEQUENCE public.seq_certificacoes
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.certificacoes (
    id bigint DEFAULT nextval('public.seq_certificacoes'::regclass) NOT NULL,
    funcionario_id bigint NOT NULL,
    nome_certificacao character varying(255) NOT NULL,
    entidade_certificadora character varying(255) NOT NULL,
    categoria character varying(100),
    numero_certificado character varying(100),
    data_emissao date NOT NULL,
    data_validade date,
    tem_validade boolean DEFAULT true,
    carga_horaria integer,
    nota_obtida numeric(4,2),
    nota_minima_aprovacao numeric(4,2),
    custo_certificacao numeric(8,2),
    pago_pela_empresa boolean DEFAULT false,
    arquivo_certificado_url character varying(500),
    status character varying(20),
    reconhecida_empresa boolean DEFAULT true,
    adicional_salarial numeric(8,2) DEFAULT 0,
    observacoes text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    cadastrado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    CONSTRAINT chk_certificacoes_status CHECK (((status)::text = ANY ((ARRAY['VALIDA'::character varying, 'EXPIRADA'::character varying, 'SUSPENSA'::character varying, 'CANCELADA'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_certificados_digitais
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.certificados_digitais (
    id bigint DEFAULT nextval('public.seq_certificados_digitais'::regclass) NOT NULL,
    empresa_id bigint,
    tipo_certificado character varying(2),
    nome_certificado character varying(255) NOT NULL,
    numero_serie character varying(100),
    emissor character varying(255),
    titular character varying(255),
    cpf_cnpj_titular character varying(18) NOT NULL,
    data_emissao date NOT NULL,
    data_vencimento date NOT NULL,
    arquivo_certificado text,
    senha_certificado character varying(255),
    token_serie character varying(100),
    pin_token character varying(20),
    caminho_biblioteca character varying(500),
    ativo boolean DEFAULT true,
    principal boolean DEFAULT false,
    usado_nfe boolean DEFAULT true,
    usado_nfce boolean DEFAULT false,
    usado_cte boolean DEFAULT false,
    usado_mdfe boolean DEFAULT false,
    data_instalacao timestamp without time zone,
    ultima_utilizacao timestamp without time zone,
    observacoes text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    cadastrado_por bigint,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    arquivo_cifrado bytea,
    senha_cifrada bytea,
    email_contato character varying(254),
    CONSTRAINT certificados_digitais_tipo_certificado_check CHECK (((tipo_certificado)::text = ANY ((ARRAY['A1'::character varying, 'A3'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_cfop
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.cfop (
    id bigint DEFAULT nextval('public.seq_cfop'::regclass) NOT NULL,
    codigo character varying(4) NOT NULL,
    descricao character varying(255) NOT NULL,
    aplicacao text,
    dentro_estado boolean DEFAULT true,
    fora_estado boolean DEFAULT false,
    exterior boolean DEFAULT false,
    tipo_operacao character varying(20),
    gera_credito_icms boolean DEFAULT false,
    gera_debito_icms boolean DEFAULT false,
    movimenta_estoque boolean DEFAULT true,
    observacoes text,
    ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT cfop_tipo_operacao_check CHECK (((tipo_operacao)::text = ANY ((ARRAY['ENTRADA'::character varying, 'SAIDA'::character varying])::text[])))
);

CREATE TABLE public.checklist (
    id bigint NOT NULL,
    id_empresa bigint NOT NULL,
    ds_checklist character varying(255) NOT NULL,
    url_imagem character varying(500),
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0,
    tipo_veiculo character varying(30) DEFAULT 'CARRO'::character varying NOT NULL,
    exibir_valores_compartilhamento boolean DEFAULT false NOT NULL,
    CONSTRAINT ck_checklist_tipo_veiculo CHECK (((tipo_veiculo)::text = ANY ((ARRAY['CARRO'::character varying, 'HATCH'::character varying, 'SEDAN'::character varying, 'SUV'::character varying, 'PICKUP'::character varying, 'MOTO'::character varying, 'MOTO_NAKED'::character varying, 'MOTO_SCOOTER'::character varying, 'MOTO_ESPORTIVA'::character varying, 'MOTO_OFF_ROAD'::character varying, 'CAMINHAO'::character varying, 'CAMINHAO_BAU'::character varying, 'UTILITARIO'::character varying, 'OUTRO'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_checklist_entrega
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.checklist_entrega (
    id bigint DEFAULT nextval('public.seq_checklist_entrega'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    nome character varying(100) NOT NULL,
    descricao text,
    tipo_veiculo_aplicavel jsonb,
    itens_checklist jsonb,
    obrigatorio boolean DEFAULT true,
    permite_fotos boolean DEFAULT true,
    exige_assinatura_cliente boolean DEFAULT true,
    ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint
);

CREATE SEQUENCE public.checklist_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.checklist_id_seq OWNED BY public.checklist.id;

CREATE SEQUENCE public.seq_checklist_recepcao
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.checklist_recepcao (
    id bigint DEFAULT nextval('public.seq_checklist_recepcao'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    nome character varying(100) NOT NULL,
    descricao text,
    tipo_veiculo_aplicavel jsonb,
    itens_checklist jsonb,
    obrigatorio boolean DEFAULT true,
    permite_fotos boolean DEFAULT true,
    ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint
);

CREATE TABLE public.cliente (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    tipo_cliente character varying(20) NOT NULL,
    nome_completo character varying(255) NOT NULL,
    nome_fantasia character varying(255),
    razao_social character varying(255),
    cpf character varying(14),
    cnpj character varying(18),
    inscricao_estadual character varying(20),
    inscricao_municipal character varying(20),
    data_nascimento date,
    sexo character varying(1),
    origem_cliente character varying(20),
    status character varying(20),
    observacoes_gerais text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    email character varying(100),
    rg character varying(30),
    categoria character varying(60),
    indicador_isencao character varying(40),
    email_secundario character varying(100),
    outros_contatos character varying(255),
    enviar_noticia boolean,
    classificacao integer,
    limite_desconto_pecas numeric(12,2),
    limite_desconto_servicos numeric(12,2),
    bloquear_se_atrasar numeric(12,2),
    documento_estrangeiro character varying(80),
    pais character varying(80),
    estado_civil character varying(30),
    profissao character varying(120),
    numero_apolice character varying(80),
    limite_credito numeric(14,2),
    como_nos_conheceu character varying(100),
    site character varying(255),
    locadora_veiculos boolean,
    orgao_publico boolean,
    retencao_iss boolean,
    retencao_irrf_csll boolean,
    alerta_lgpd boolean,
    autorizacao_lgpd boolean
);

CREATE SEQUENCE public.cliente_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.cliente_id_seq OWNED BY public.cliente.id;

CREATE SEQUENCE public.seq_com_alertas_automaticos_id
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.com_alertas_automaticos (
    id bigint DEFAULT nextval('public.seq_com_alertas_automaticos_id'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    nome_alerta character varying(255) NOT NULL,
    descricao text,
    tipo_alerta character varying(30) NOT NULL,
    condicoes_disparo text,
    frequencia_verificacao character varying(30) NOT NULL,
    horario_verificacao time without time zone,
    dia_semana_verificacao integer,
    dia_mes_verificacao integer,
    usuarios_notificar text,
    canais_notificacao text,
    template_notificacao_id bigint,
    mensagem_personalizada text,
    ativo boolean DEFAULT true,
    ultima_execucao timestamp without time zone,
    proxima_execucao timestamp without time zone,
    total_disparos integer DEFAULT 0,
    total_erros integer DEFAULT 0,
    log_execucoes text,
    observacoes text,
    criado_por bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT com_alertas_automaticos_dia_mes_verificacao_check CHECK (((dia_mes_verificacao >= 1) AND (dia_mes_verificacao <= 31))),
    CONSTRAINT com_alertas_automaticos_dia_semana_verificacao_check CHECK (((dia_semana_verificacao >= 0) AND (dia_semana_verificacao <= 6))),
    CONSTRAINT com_alertas_automaticos_frequencia_verificacao_check CHECK (((frequencia_verificacao)::text = ANY ((ARRAY['TEMPO_REAL'::character varying, 'HORARIA'::character varying, 'DIARIA'::character varying, 'SEMANAL'::character varying, 'MENSAL'::character varying])::text[]))),
    CONSTRAINT com_alertas_automaticos_tipo_alerta_check CHECK (((tipo_alerta)::text = ANY ((ARRAY['ESTOQUE_BAIXO'::character varying, 'VENCIMENTO_DOCUMENTO'::character varying, 'ATRASO_PAGAMENTO'::character varying, 'META_VENDAS'::character varying, 'ANIVERSARIO_CLIENTE'::character varying, 'REVISAO_VEICULO'::character varying, 'OUTROS'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_com_campanhas_marketing_id
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.com_campanhas_marketing (
    id bigint DEFAULT nextval('public.seq_com_campanhas_marketing_id'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    nome character varying(255) NOT NULL,
    descricao text,
    tipo_campanha character varying(30) NOT NULL,
    objetivo text,
    publico_alvo text,
    canais_comunicacao text,
    data_inicio timestamp without time zone NOT NULL,
    data_fim timestamp without time zone NOT NULL,
    orcamento_total numeric(10,2),
    custo_realizado numeric(10,2) DEFAULT 0,
    meta_alcance integer,
    alcance_realizado integer DEFAULT 0,
    meta_conversao integer,
    conversao_realizada integer DEFAULT 0,
    template_email_id bigint,
    template_sms_id bigint,
    template_whatsapp_id bigint,
    promocao_associada_id bigint,
    status character varying(30) NOT NULL,
    aprovada_por bigint,
    data_aprovacao timestamp without time zone,
    observacoes text,
    resultados_detalhados text,
    roi_calculado numeric(8,2),
    criada_por bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT com_campanhas_marketing_status_check CHECK (((status)::text = ANY ((ARRAY['RASCUNHO'::character varying, 'AGENDADA'::character varying, 'EM_ANDAMENTO'::character varying, 'PAUSADA'::character varying, 'CONCLUIDA'::character varying, 'CANCELADA'::character varying])::text[]))),
    CONSTRAINT com_campanhas_marketing_tipo_campanha_check CHECK (((tipo_campanha)::text = ANY ((ARRAY['PROMOCIONAL'::character varying, 'INFORMATIVA'::character varying, 'FIDELIZACAO'::character varying, 'REATIVACAO'::character varying, 'PESQUISA'::character varying, 'SAZONAL'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_com_comunicacoes_enviadas_id
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.com_comunicacoes_enviadas (
    id bigint DEFAULT nextval('public.seq_com_comunicacoes_enviadas_id'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    template_id bigint,
    campanha_id bigint,
    tipo_comunicacao character varying(30) NOT NULL,
    destinatario_tipo character varying(30) NOT NULL,
    destinatario_id bigint NOT NULL,
    destinatario_nome character varying(255) NOT NULL,
    destinatario_contato character varying(255) NOT NULL,
    assunto character varying(255),
    conteudo text NOT NULL,
    anexos text,
    agendada_para timestamp without time zone,
    data_envio timestamp without time zone,
    data_entrega timestamp without time zone,
    data_leitura timestamp without time zone,
    data_clique timestamp without time zone,
    status character varying(30) NOT NULL,
    tentativas_envio integer DEFAULT 0,
    erro_envio text,
    custo_envio numeric(8,4),
    resposta_destinatario text,
    data_resposta timestamp without time zone,
    avaliacao_conteudo integer,
    motivo_avaliacao text,
    automatica boolean DEFAULT false,
    ordem_servico_id bigint,
    agendamento_id bigint,
    fatura_id bigint,
    usuario_envio bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT com_comunicacoes_enviadas_avaliacao_conteudo_check CHECK (((avaliacao_conteudo >= 1) AND (avaliacao_conteudo <= 5))),
    CONSTRAINT com_comunicacoes_enviadas_destinatario_tipo_check CHECK (((destinatario_tipo)::text = ANY ((ARRAY['CLIENTE'::character varying, 'FUNCIONARIO'::character varying, 'FORNECEDOR'::character varying, 'OUTROS'::character varying])::text[]))),
    CONSTRAINT com_comunicacoes_enviadas_status_check CHECK (((status)::text = ANY ((ARRAY['AGENDADA'::character varying, 'ENVIADA'::character varying, 'ENTREGUE'::character varying, 'LIDA'::character varying, 'CLICADA'::character varying, 'FALHOU'::character varying, 'CANCELADA'::character varying])::text[]))),
    CONSTRAINT com_comunicacoes_enviadas_tipo_comunicacao_check CHECK (((tipo_comunicacao)::text = ANY ((ARRAY['EMAIL'::character varying, 'SMS'::character varying, 'WHATSAPP'::character varying, 'PUSH_NOTIFICATION'::character varying, 'LIGACAO'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_com_configuracoes_email_id
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.com_configuracoes_email (
    id bigint DEFAULT nextval('public.seq_com_configuracoes_email_id'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    provedor_servico character varying(30) NOT NULL,
    servidor_smtp character varying(255),
    porta_smtp integer DEFAULT 587,
    usuario_smtp character varying(255),
    senha_smtp character varying(255),
    criptografia character varying(30),
    remetente_nome character varying(255),
    remetente_email character varying(255),
    email_resposta character varying(255),
    email_copia_oculta character varying(255),
    api_key character varying(255),
    api_secret character varying(255),
    dominio_autorizado character varying(255),
    limite_envios_dia integer,
    envios_realizados_hoje integer DEFAULT 0,
    webhook_entrega character varying(500),
    webhook_abertura character varying(500),
    webhook_clique character varying(500),
    assinatura_padrao text,
    template_cabecalho text,
    template_rodape text,
    ativo boolean DEFAULT true,
    testado boolean DEFAULT false,
    data_ultimo_teste timestamp without time zone,
    observacoes text,
    data_configuracao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    configurado_por bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT com_configuracoes_email_criptografia_check CHECK (((criptografia)::text = ANY ((ARRAY['NONE'::character varying, 'SSL'::character varying, 'TLS'::character varying, 'STARTTLS'::character varying])::text[]))),
    CONSTRAINT com_configuracoes_email_provedor_servico_check CHECK (((provedor_servico)::text = ANY ((ARRAY['SENDGRID'::character varying, 'MAILGUN'::character varying, 'AWS_SES'::character varying, 'SMTP_CUSTOMIZADO'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_com_configuracoes_sms_id
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.com_configuracoes_sms (
    id bigint DEFAULT nextval('public.seq_com_configuracoes_sms_id'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    provedor_servico character varying(30) NOT NULL,
    api_endpoint character varying(500),
    api_key character varying(255),
    api_secret character varying(255),
    usuario_api character varying(100),
    senha_api character varying(255),
    remetente_padrao character varying(20),
    limite_caracteres integer DEFAULT 160,
    custo_por_sms numeric(6,4),
    creditos_disponiveis integer DEFAULT 0,
    webhook_entrega character varying(500),
    webhook_resposta character varying(500),
    ativo boolean DEFAULT true,
    ambiente character varying(30),
    observacoes text,
    data_configuracao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    configurado_por bigint,
    data_ultima_sincronizacao timestamp without time zone,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT com_configuracoes_sms_ambiente_check CHECK (((ambiente)::text = ANY ((ARRAY['PRODUCAO'::character varying, 'HOMOLOGACAO'::character varying])::text[]))),
    CONSTRAINT com_configuracoes_sms_provedor_servico_check CHECK (((provedor_servico)::text = ANY ((ARRAY['ZENVIA'::character varying, 'TOTALVOICE'::character varying, 'TWILIO'::character varying, 'MOVILE'::character varying, 'OUTROS'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_com_configuracoes_whatsapp_id
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.com_configuracoes_whatsapp (
    id bigint DEFAULT nextval('public.seq_com_configuracoes_whatsapp_id'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    tipo_integracao character varying(30) NOT NULL,
    provedor_servico character varying(100),
    numero_whatsapp character varying(20) NOT NULL,
    token_acesso character varying(500),
    webhook_url character varying(500),
    webhook_token character varying(255),
    phone_number_id character varying(50),
    business_account_id character varying(50),
    app_id character varying(50),
    app_secret character varying(255),
    mensagens_template_aprovadas text,
    horario_atendimento_inicio time without time zone DEFAULT '08:00:00'::time without time zone,
    horario_atendimento_fim time without time zone DEFAULT '18:00:00'::time without time zone,
    mensagem_fora_horario text,
    mensagem_boas_vindas text,
    mensagem_menu_principal text,
    chatbot_ativo boolean DEFAULT false,
    integracao_ativa boolean DEFAULT true,
    ambiente character varying(30),
    observacoes text,
    data_configuracao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    configurado_por bigint,
    data_ultima_verificacao timestamp without time zone,
    status_verificacao character varying(50),
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT com_configuracoes_whatsapp_ambiente_check CHECK (((ambiente)::text = ANY ((ARRAY['PRODUCAO'::character varying, 'DESENVOLVIMENTO'::character varying])::text[]))),
    CONSTRAINT com_configuracoes_whatsapp_tipo_integracao_check CHECK (((tipo_integracao)::text = ANY ((ARRAY['WHATSAPP_BUSINESS_API'::character varying, 'WEBHOOK'::character varying, 'CHATBOT'::character varying, 'TERCEIROS'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_com_listas_contatos_id
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.com_listas_contatos (
    id bigint DEFAULT nextval('public.seq_com_listas_contatos_id'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    nome character varying(100) NOT NULL,
    descricao text,
    tipo_lista character varying(30) NOT NULL,
    criterios_segmentacao text,
    total_contatos integer DEFAULT 0,
    contatos_ativos integer DEFAULT 0,
    data_ultima_atualizacao timestamp without time zone,
    frequencia_atualizacao character varying(30),
    proxima_atualizacao timestamp without time zone,
    tags character varying(255),
    privada boolean DEFAULT false,
    compartilhada_com text,
    origem_lista character varying(100),
    ativa boolean DEFAULT true,
    criada_por bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT com_listas_contatos_frequencia_atualizacao_check CHECK (((frequencia_atualizacao)::text = ANY ((ARRAY['MANUAL'::character varying, 'DIARIA'::character varying, 'SEMANAL'::character varying, 'MENSAL'::character varying])::text[]))),
    CONSTRAINT com_listas_contatos_tipo_lista_check CHECK (((tipo_lista)::text = ANY ((ARRAY['ESTATICA'::character varying, 'DINAMICA'::character varying, 'IMPORTADA'::character varying])::text[])))
);

CREATE TABLE public.com_notificacoes_sistema (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    usuario_destinatario_id bigint NOT NULL,
    tipo_notificacao character varying(30) NOT NULL,
    categoria character varying(50),
    titulo character varying(255) NOT NULL,
    mensagem text NOT NULL,
    dados_contexto text,
    link_acao character varying(500),
    texto_botao_acao character varying(50),
    prioridade character varying(30) NOT NULL,
    exige_confirmacao boolean DEFAULT false,
    lida boolean DEFAULT false,
    data_leitura timestamp without time zone,
    confirmada boolean DEFAULT false,
    data_confirmacao timestamp without time zone,
    data_expiracao timestamp without time zone,
    icone character varying(50),
    cor character varying(7),
    som_notificacao character varying(100),
    enviar_email boolean DEFAULT false,
    enviar_sms boolean DEFAULT false,
    enviar_push boolean DEFAULT false,
    origem_sistema character varying(100),
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT com_notificacoes_sistema_prioridade_check CHECK (((prioridade)::text = ANY ((ARRAY['BAIXA'::character varying, 'NORMAL'::character varying, 'ALTA'::character varying, 'URGENTE'::character varying])::text[]))),
    CONSTRAINT com_notificacoes_sistema_tipo_notificacao_check CHECK (((tipo_notificacao)::text = ANY ((ARRAY['INFO'::character varying, 'ALERTA'::character varying, 'ERRO'::character varying, 'SUCESSO'::character varying, 'LEMBRETE'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_com_templates_comunicacao_id
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.com_templates_comunicacao (
    id bigint DEFAULT nextval('public.seq_com_templates_comunicacao_id'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    nome character varying(100) NOT NULL,
    tipo_template character varying(30) NOT NULL,
    categoria character varying(30) NOT NULL,
    assunto character varying(255),
    conteudo text NOT NULL,
    variaveis_disponiveis text,
    anexos_padrao text,
    ativo boolean DEFAULT true,
    padrao_categoria boolean DEFAULT false,
    idioma character varying(5) DEFAULT 'pt-BR'::character varying,
    personalizavel boolean DEFAULT true,
    requer_aprovacao boolean DEFAULT false,
    tags character varying(255),
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    publico_crm character varying(32),
    CONSTRAINT ck_com_templates_publico_crm CHECK (((publico_crm IS NULL) OR ((publico_crm)::text = ANY ((ARRAY['ANIVERSARIANTES'::character varying, 'OS_SEM_MOVIMENTO'::character varying, 'VENDAS_SEM_MOVIMENTO'::character varying, 'PROXIMAS_REVISOES'::character varying, 'SERVICOS_FUTUROS'::character varying, 'PESQUISA_SATISFACAO'::character varying])::text[])))),
    CONSTRAINT com_templates_comunicacao_categoria_check CHECK (((categoria)::text = ANY ((ARRAY['AGENDAMENTO'::character varying, 'LEMBRETE'::character varying, 'STATUS_OS'::character varying, 'PROMOCIONAL'::character varying, 'COBRANCA'::character varying, 'PESQUISA_SATISFACAO'::character varying, 'BOAS_VINDAS'::character varying, 'ANIVERSARIO'::character varying, 'OUTROS'::character varying])::text[]))),
    CONSTRAINT com_templates_comunicacao_tipo_template_check CHECK (((tipo_template)::text = ANY ((ARRAY['EMAIL'::character varying, 'SMS'::character varying, 'WHATSAPP'::character varying, 'PUSH_NOTIFICATION'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_comissoes
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.comissoes (
    id bigint DEFAULT nextval('public.seq_comissoes'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    funcionario_id bigint NOT NULL,
    tipo_comissao character varying(20),
    periodo_referencia character varying(7) NOT NULL,
    base_calculo character varying(20),
    valor_base numeric(12,2) NOT NULL,
    percentual_comissao numeric(5,2) NOT NULL,
    valor_comissao numeric(10,2) NOT NULL,
    meta_estabelecida numeric(12,2),
    meta_atingida numeric(12,2),
    percentual_meta_atingido numeric(5,2),
    bonus_meta numeric(8,2) DEFAULT 0,
    desconto_retrabalho numeric(8,2) DEFAULT 0,
    valor_liquido numeric(10,2),
    data_competencia date NOT NULL,
    data_pagamento date,
    status_pagamento character varying(20),
    observacoes text,
    aprovada_por bigint,
    data_aprovacao timestamp without time zone,
    paga_por bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    CONSTRAINT chk_comissoes_base CHECK (((base_calculo)::text = ANY ((ARRAY['VALOR_VENDIDO'::character varying, 'MARGEM_LUCRO'::character varying, 'QUANTIDADE'::character varying, 'METAS'::character varying, 'FIXO'::character varying])::text[]))),
    CONSTRAINT chk_comissoes_status CHECK (((status_pagamento)::text = ANY ((ARRAY['CALCULADA'::character varying, 'APROVADA'::character varying, 'PAGA'::character varying, 'CANCELADA'::character varying])::text[]))),
    CONSTRAINT chk_comissoes_tipo CHECK (((tipo_comissao)::text = ANY ((ARRAY['VENDAS'::character varying, 'SERVICOS'::character varying, 'METAS'::character varying, 'PRODUTIVIDADE'::character varying, 'QUALIDADE'::character varying])::text[])))
);

CREATE TABLE public.configuracoes_agendamento_empresa (
    empresa_id bigint NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    atualizado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE public.configuracoes_agendamento_indisponibilidades (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    descricao character varying(120) NOT NULL,
    data_indisponibilidade date NOT NULL,
    horario_inicio time without time zone NOT NULL,
    horario_fim time without time zone NOT NULL,
    todos_recursos boolean DEFAULT false NOT NULL,
    quantidade_recursos integer NOT NULL,
    ordem integer NOT NULL
);

CREATE SEQUENCE public.configuracoes_agendamento_indisponibilidades_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.configuracoes_agendamento_indisponibilidades_id_seq OWNED BY public.configuracoes_agendamento_indisponibilidades.id;

CREATE TABLE public.configuracoes_atendimento_empresa (
    empresa_id bigint NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    atualizado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    campo_km_obrigatorio boolean,
    campo_prisma_obrigatorio boolean,
    campo_nivel_tanque_obrigatorio boolean,
    exibir_campos_indicacao_corretor boolean,
    vincular_observacoes_ordens_atividades boolean,
    preencher_folha_mecanico_automaticamente boolean
);

CREATE TABLE public.configuracoes_boleto_contas_bancarias (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    conta_bancaria_id bigint NOT NULL,
    numero_convenio character varying(40),
    descricao_convenio character varying(120),
    carteira character varying(30),
    variacao_carteira character varying(30),
    padrao_cnab character varying(30),
    reiniciar_numero_remessa character varying(30),
    numero_atual_remessa character varying(30),
    numero_controlado_banco character varying(30),
    numeracao_atual_boleto character varying(30),
    convenio_consulta_ws boolean DEFAULT true NOT NULL,
    documento_especies character varying(40),
    titulo_aceite character varying(40),
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    registro_instantaneo character varying(10),
    taxa_bancaria_ativa boolean DEFAULT false NOT NULL,
    taxa_bancaria numeric(12,2),
    data_pagamento_lancamentos character varying(40),
    codigo_desconto_1 character varying(30),
    dias_desconto_1 integer,
    percentual_taxa_desconto_1 numeric(8,4),
    valor_desconto_1 numeric(12,2),
    codigo_desconto_2 character varying(30),
    dias_desconto_2 integer,
    percentual_taxa_desconto_2 numeric(8,4),
    codigo_juros character varying(30),
    dias_juros integer,
    valor_juros numeric(12,2),
    codigo_multa character varying(30),
    dias_multa integer,
    percentual_taxa_multa numeric(8,4),
    codigo_protesto character varying(30),
    codigo_baixa_devolucao character varying(30),
    prazo_protesto integer,
    dias_baixa_automatica integer
);

CREATE SEQUENCE public.configuracoes_boleto_contas_bancarias_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.configuracoes_boleto_contas_bancarias_id_seq OWNED BY public.configuracoes_boleto_contas_bancarias.id;

CREATE TABLE public.configuracoes_boleto_mensagens (
    id bigint NOT NULL,
    configuracao_boleto_id bigint NOT NULL,
    sequencia integer NOT NULL,
    mensagem character varying(500) NOT NULL
);

CREATE SEQUENCE public.configuracoes_boleto_mensagens_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.configuracoes_boleto_mensagens_id_seq OWNED BY public.configuracoes_boleto_mensagens.id;

CREATE TABLE public.configuracoes_comerciais_empresa (
    empresa_id bigint NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    atualizado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    margem_referencia numeric(15,4),
    desconto_maximo_peca numeric(15,4),
    desconto_maximo_servico numeric(15,4),
    aplicar_acrescimo_os boolean
);

CREATE TABLE public.configuracoes_composicao_produto_empresa (
    empresa_id bigint NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    atualizado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    percentual_ipi boolean,
    frete boolean,
    custo_fixo boolean,
    despesas_operacionais boolean,
    substituicao_tributaria boolean,
    outras_despesas boolean,
    icms_desoneracao boolean,
    calcular_margem_lucro boolean
);

CREATE TABLE public.configuracoes_compras_empresa (
    empresa_id bigint NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    atualizado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    bloquear_cfop_saida boolean,
    permitir_excluir_itens_importados boolean,
    permitir_preco_venda_na_compra boolean,
    exigir_motivo_cancelamento boolean
);

CREATE TABLE public.configuracoes_conectores_empresa (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    integracao character varying(40) NOT NULL,
    configurada_por bigint,
    area_funilaria_id bigint,
    area_vidracaria_id bigint,
    area_tapecaria_id bigint,
    area_eletrica_id bigint,
    area_mecanica_id bigint,
    versao integer DEFAULT 0 NOT NULL,
    atualizada_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT configuracoes_conectores_empresa_integracao_check CHECK (((integracao)::text = ANY ((ARRAY['AUDATEX_WEB'::character varying, 'IMPORTACAO_CILIA'::character varying])::text[])))
);

CREATE SEQUENCE public.configuracoes_conectores_empresa_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.configuracoes_conectores_empresa_id_seq OWNED BY public.configuracoes_conectores_empresa.id;

CREATE TABLE public.configuracoes_custo_lucro_produto_empresa (
    empresa_id bigint NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    atualizado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    percentual_custo_fixo numeric(15,4),
    percentual_lucro_fixo numeric(15,4)
);

CREATE TABLE public.configuracoes_empresa (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    regime_tributario character varying(20),
    codigo_cnae_principal character varying(10),
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL
);

CREATE SEQUENCE public.configuracoes_empresa_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.configuracoes_empresa_id_seq OWNED BY public.configuracoes_empresa.id;

CREATE TABLE public.configuracoes_estoque_financeiro_empresa (
    empresa_id bigint NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    atualizado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    baixa_automatica_estoque boolean,
    notificar_estoque_minimo boolean,
    modo_condicao_pagamento character varying(500)
);

CREATE TABLE public.configuracoes_feriados_locais_empresa (
    empresa_id bigint NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    atualizado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE public.configuracoes_feriados_locais_itens (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    data_referencia character varying(10) NOT NULL,
    ordem integer NOT NULL
);

CREATE SEQUENCE public.configuracoes_feriados_locais_itens_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.configuracoes_feriados_locais_itens_id_seq OWNED BY public.configuracoes_feriados_locais_itens.id;

CREATE TABLE public.configuracoes_financeiras_empresa (
    empresa_id bigint NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    atualizado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    parcelas_livres_venda_direta boolean,
    data_venda_referencia_vencimento boolean,
    permitir_liquido_negativo_pagar boolean
);

CREATE TABLE public.configuracoes_fiscais (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    regime_tributario character varying(20),
    anexo_simples character varying(5),
    aliquota_iss numeric(8,4),
    aliquota_icms numeric(8,4),
    aliquota_pis numeric(8,4),
    aliquota_cofins numeric(8,4),
    aliquota_csll numeric(8,4),
    aliquota_irpj numeric(8,4),
    codigo_municipio_prestacao character varying(7),
    cfop_venda_dentro_estado character varying(4) DEFAULT '5102'::character varying,
    cfop_venda_fora_estado character varying(4) DEFAULT '6102'::character varying,
    cfop_servico character varying(4) DEFAULT '5933'::character varying,
    serie_nfe integer DEFAULT 1,
    numeracao_nfe bigint DEFAULT 1,
    ambiente_nfe character varying(20) DEFAULT 'HOMOLOGACAO'::character varying,
    certificado_digital_a1 text,
    senha_certificado character varying(255),
    validade_certificado date,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    situacao_tributaria_icms_nfe character varying(100),
    situacao_tributaria_pis_nfe character varying(100),
    situacao_tributaria_cofins_nfe character varying(100),
    mensagem_dados_adicionais_nfe text,
    mostrar_cnpj_nfe boolean DEFAULT false,
    utilizar_codigo_produto_original_nfe boolean DEFAULT false,
    situacao_tributaria_icms_nfce character varying(100),
    situacao_tributaria_pis_nfce character varying(100),
    situacao_tributaria_cofins_nfce character varying(100),
    mensagem_dados_adicionais_nfce text,
    serie_nfce integer DEFAULT 1,
    cfop_padrao_nfce character varying(4) DEFAULT '5102'::character varying,
    sequencial_rpse_homologacao bigint,
    serie_rpse_homologacao character varying(5),
    sequencial_lote_rpse_homologacao bigint,
    usuario_acesso_provedor_homologacao character varying(100),
    token_acesso_provedor_homologacao character varying(255),
    sequencial_rpse_producao bigint,
    serie_rpse_producao character varying(5),
    sequencial_lote_rpse_producao bigint,
    usuario_acesso_provedor_producao character varying(100),
    token_acesso_provedor_producao character varying(255),
    cnae_servico character varying(20),
    codigo_servico_municipal character varying(50),
    item_lista_servico character varying(50),
    codigo_nbs character varying(20),
    codigo_tributacao_municipio character varying(50),
    unidade_servico character varying(20),
    descricao_servico_municipal text,
    natureza_operacao_nfse character varying(50),
    regime_especial_tributacao_nfse character varying(50),
    iss_retido_fonte boolean DEFAULT false,
    outras_informacoes_nfse text,
    logo_nfse_path character varying(255),
    aliquota_ibs numeric(8,4),
    percentual_diferimento_ibs numeric(8,4),
    percentual_reducao_ibs numeric(8,4),
    aliquota_cbs numeric(8,4),
    percentual_diferimento_cbs numeric(8,4),
    percentual_reducao_cbs numeric(8,4),
    situacao_tributaria_ibs_cbs character varying(100),
    classificacao_tributaria_ibs_cbs character varying(100)
);

CREATE TABLE public.configuracoes_fiscais_gerais_empresa (
    empresa_id bigint NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    atualizado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    ambiente_emissao character varying(500),
    regime_tributario_especial character varying(500),
    optante_simples_nacional boolean,
    habilitar_nfe boolean,
    habilitar_nfce boolean,
    habilitar_nfse boolean,
    emite_proprias_notas boolean,
    mostrar_valor_total_notas boolean,
    recuperar_peso_peca boolean,
    incentivo_cultural boolean,
    incentivo_fiscal boolean,
    deduzir_icms_pis_cofins boolean,
    codigo_peca_danfe character varying(500),
    inscricao_estadual character varying(500),
    inscricao_municipal character varying(500),
    regime_tributario character varying(500),
    cnae character varying(500),
    cep character varying(500),
    estado character varying(500),
    cidade character varying(500),
    bairro character varying(500),
    logradouro character varying(500),
    numero character varying(500),
    complemento character varying(500)
);

CREATE SEQUENCE public.configuracoes_fiscais_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.configuracoes_fiscais_id_seq OWNED BY public.configuracoes_fiscais.id;

CREATE TABLE public.configuracoes_gestao_patio_empresa (
    empresa_id bigint NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    atualizado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criar_atividade_ao_gerar_os boolean,
    mover_cartao_ao_fechar_os boolean
);

CREATE TABLE public.configuracoes_integracoes_empresa (
    empresa_id bigint NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    atualizado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    valor_hora_pintura numeric(15,4),
    area_pintura character varying(500),
    valor_hora_troca numeric(15,4),
    area_troca character varying(500),
    valor_hora_reparacao numeric(15,4),
    area_reparacao character varying(500),
    utilizar_checklist_bosch boolean,
    enviar_os_my_bcs_automaticamente boolean,
    receber_eventos_my_bcs boolean
);

CREATE TABLE public.configuracoes_nfce_empresa (
    empresa_id bigint NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    atualizado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    cfop_padrao character varying(500),
    natureza_operacao character varying(500),
    unidade character varying(500),
    codigo_beneficio_fiscal character varying(500),
    calcular_ibpt_automaticamente boolean,
    cst_icms character varying(500),
    aliquota_icms numeric(15,4),
    cst_ipi character varying(500),
    aliquota_ipi numeric(15,4),
    codigo_enquadramento_ipi character varying(500),
    cst_pis character varying(500),
    aliquota_pis numeric(15,4),
    cst_cofins character varying(500),
    aliquota_cofins numeric(15,4),
    aliquota_csll numeric(15,4),
    aliquota_irrf numeric(15,4),
    cst_ibs_cbs character varying(500),
    classificacao_tributaria character varying(500),
    aliquota_ibs_uf numeric(15,4),
    aliquota_ibs_municipal numeric(15,4),
    aliquota_cbs numeric(15,4),
    diferimento_ibs_uf numeric(15,4),
    diferimento_ibs_municipal numeric(15,4),
    diferimento_cbs numeric(15,4),
    devolvido_ibs_uf numeric(15,4),
    devolvido_ibs_municipal numeric(15,4),
    devolvido_cbs numeric(15,4),
    tipo_emissao character varying(500),
    csrt_estado character varying(500),
    impressao_fcp boolean,
    partilha_impressao boolean,
    consultar_dfe boolean,
    enviar_email boolean,
    utilizar_qr_code_versao3 boolean,
    enviar_email_entrega boolean,
    informacao_interesse_fisco text,
    informacao_interesse_contribuinte text,
    informacao_devolucao text
);

CREATE SEQUENCE public.seq_configuracoes_nfe
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.configuracoes_nfe (
    id bigint DEFAULT nextval('public.seq_configuracoes_nfe'::regclass) NOT NULL,
    empresa_id bigint,
    certificado_digital_id bigint NOT NULL,
    ambiente character varying(20) DEFAULT 'HOMOLOGACAO'::character varying,
    uf_emitente character(2) NOT NULL,
    serie_nfe integer DEFAULT 1,
    numeracao_atual bigint DEFAULT 1,
    serie_nfce integer DEFAULT 1,
    numeracao_nfce_atual bigint DEFAULT 1,
    formato_impressao_danfe character varying(20) DEFAULT 'RETRATO'::character varying,
    tipo_impressao character varying(10) DEFAULT 'PDF'::character varying,
    logo_danfe_url character varying(500),
    exibir_logo_danfe boolean DEFAULT true,
    margem_superior numeric(4,2) DEFAULT 0.8,
    margem_inferior numeric(4,2) DEFAULT 0.8,
    margem_esquerda numeric(4,2) DEFAULT 0.6,
    margem_direita numeric(4,2) DEFAULT 0.6,
    salvar_xml_enviado boolean DEFAULT true,
    salvar_xml_retorno boolean DEFAULT true,
    pasta_xml character varying(500),
    email_xml_automatico boolean DEFAULT false,
    assunto_email_xml character varying(255),
    corpo_email_xml text,
    timeout_envio integer DEFAULT 30,
    tentativas_envio integer DEFAULT 3,
    contingencia_automatica boolean DEFAULT true,
    justificativa_contingencia character varying(255),
    observacoes_padrao text,
    data_configuracao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    configurado_por bigint,
    ultima_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT configuracoes_nfe_ambiente_check CHECK (((ambiente)::text = ANY ((ARRAY['PRODUCAO'::character varying, 'HOMOLOGACAO'::character varying])::text[]))),
    CONSTRAINT configuracoes_nfe_formato_impressao_danfe_check CHECK (((formato_impressao_danfe)::text = ANY ((ARRAY['RETRATO'::character varying, 'PAISAGEM'::character varying])::text[]))),
    CONSTRAINT configuracoes_nfe_tipo_impressao_check CHECK (((tipo_impressao)::text = ANY ((ARRAY['PDF'::character varying, 'HTML'::character varying])::text[])))
);

CREATE TABLE public.configuracoes_nfe_empresa (
    empresa_id bigint NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    atualizado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    cfop_padrao character varying(500),
    natureza_operacao character varying(500),
    unidade character varying(500),
    codigo_beneficio_fiscal character varying(500),
    calcular_ibpt_automaticamente boolean,
    cst_icms character varying(500),
    aliquota_icms numeric(15,4),
    cst_ipi character varying(500),
    aliquota_ipi numeric(15,4),
    codigo_enquadramento_ipi character varying(500),
    cst_pis character varying(500),
    aliquota_pis numeric(15,4),
    cst_cofins character varying(500),
    aliquota_cofins numeric(15,4),
    aliquota_csll numeric(15,4),
    aliquota_irrf numeric(15,4),
    cst_ibs_cbs character varying(500),
    classificacao_tributaria character varying(500),
    aliquota_ibs_uf numeric(15,4),
    aliquota_ibs_municipal numeric(15,4),
    aliquota_cbs numeric(15,4),
    diferimento_ibs_uf numeric(15,4),
    diferimento_ibs_municipal numeric(15,4),
    diferimento_cbs numeric(15,4),
    devolvido_ibs_uf numeric(15,4),
    devolvido_ibs_municipal numeric(15,4),
    devolvido_cbs numeric(15,4),
    tipo_emissao character varying(500),
    csrt_estado character varying(500),
    impressao_fcp boolean,
    partilha_impressao boolean,
    consultar_dfe boolean,
    enviar_email boolean,
    utilizar_qr_code_versao3 boolean,
    enviar_email_entrega boolean,
    informacao_interesse_fisco text,
    informacao_interesse_contribuinte text,
    informacao_devolucao text
);

CREATE TABLE public.configuracoes_nfse_empresa (
    empresa_id bigint NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    atualizado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    codigo_servico_issqn character varying(500),
    codigo_nbs_padrao character varying(500),
    tipo_operacao character varying(500),
    natureza_tributacao character varying(500),
    codigo_indicador_operacao character varying(500),
    unidade character varying(500),
    agrupar_servicos_por_area boolean,
    regime_apuracao character varying(500),
    lei_anexo_tabela character varying(500),
    data_inicio_atividade character varying(500),
    receita_bruta numeric(15,4),
    aliquota_ibpt_simples numeric(15,4),
    aliquota_ibpt_federal numeric(15,4),
    aliquota_ibpt_estadual numeric(15,4),
    aliquota_ibpt_municipal numeric(15,4),
    aliquota_aproximada_tributos numeric(15,4),
    ocultar_ibpt_descricao boolean,
    calcular_ibpt_automaticamente boolean,
    emitir_nfs_nacional boolean,
    login_prefeitura character varying(500),
    numeracao_automatica_rps boolean,
    lote_rps numeric(15,4),
    quebrar_linha_padrao boolean,
    enviar_email boolean,
    cst_ibs_cbs character varying(500),
    classificacao_tributaria character varying(500),
    aliquota_ibs_uf numeric(15,4),
    aliquota_ibs_municipal numeric(15,4),
    aliquota_cbs numeric(15,4),
    diferimento_ibs_uf numeric(15,4),
    diferimento_ibs_municipal numeric(15,4),
    diferimento_cbs numeric(15,4),
    devolvido_ibs_uf numeric(15,4),
    devolvido_ibs_municipal numeric(15,4),
    devolvido_cbs numeric(15,4),
    informacao_interesse_fisco text
);

CREATE TABLE public.configuracoes_oficina (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    horario_abertura_seg_sex time without time zone DEFAULT '08:00:00'::time without time zone,
    horario_fechamento_seg_sex time without time zone DEFAULT '18:00:00'::time without time zone,
    horario_abertura_sabado time without time zone DEFAULT '08:00:00'::time without time zone,
    horario_fechamento_sabado time without time zone DEFAULT '12:00:00'::time without time zone,
    funciona_domingo boolean DEFAULT false,
    horario_abertura_domingo time without time zone,
    horario_fechamento_domingo time without time zone,
    tempo_agendamento_padrao integer DEFAULT 60,
    antecedencia_minima_agendamento integer DEFAULT 24,
    permite_agendamento_online boolean DEFAULT true,
    envia_lembrete_agendamento boolean DEFAULT true,
    tempo_lembrete_horas integer DEFAULT 24,
    margem_lucro_padrao numeric(5,2) DEFAULT 30.00,
    dias_garantia_padrao integer DEFAULT 90,
    moeda character varying(3) DEFAULT 'BRL'::character varying,
    formato_data character varying(20) DEFAULT 'dd/MM/yyyy'::character varying,
    formato_hora character varying(20) DEFAULT 'HH:mm'::character varying,
    timezone character varying(50) DEFAULT 'America/Sao_Paulo'::character varying,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    possui_intervalo boolean DEFAULT false,
    inicio_intervalo time without time zone,
    fim_intervalo time without time zone,
    mostrar_logo_cupom boolean DEFAULT false,
    mostrar_assinatura_os character varying(20) DEFAULT 'FUNCIONARIO'::character varying,
    termo_garantia_padrao text,
    mensagem_envio_os_padrao text,
    mostrar_exclusivo_mensagem_os boolean DEFAULT false,
    mostrar_relatorios character varying(20) DEFAULT 'NOME_FANTASIA'::character varying,
    receber_email_resposta_questionario boolean DEFAULT true,
    desconto_incide_comissao boolean DEFAULT false,
    atualizar_preco_custo_venda_automaticamente boolean DEFAULT false,
    cor_tema character varying(16) DEFAULT 'light'::character varying NOT NULL,
    email_agendamento character varying(120),
    CONSTRAINT ck_configuracoes_oficina_cor_tema CHECK (((cor_tema)::text = ANY ((ARRAY['light'::character varying, 'dark'::character varying, 'auto'::character varying])::text[])))
);

CREATE SEQUENCE public.configuracoes_oficina_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.configuracoes_oficina_id_seq OWNED BY public.configuracoes_oficina.id;

CREATE TABLE public.configuracoes_sintegra_empresa (
    empresa_id bigint NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    atualizado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    codigo_estrutura character varying(500),
    codigo_natureza_operacoes character varying(500),
    nome_responsavel character varying(500),
    telefone_responsavel character varying(500),
    gerar_registro51 boolean,
    gerar_registro53 boolean
);

CREATE TABLE public.configuracoes_smtp_empresa (
    empresa_id bigint NOT NULL,
    escopo character varying(20) NOT NULL,
    email character varying(254) NOT NULL,
    senha_cifrada bytea NOT NULL,
    servidor_smtp character varying(255) NOT NULL,
    porta_smtp integer NOT NULL,
    usar_ssl boolean DEFAULT false NOT NULL,
    usar_tls boolean DEFAULT false NOT NULL,
    assinatura text DEFAULT ''::text NOT NULL,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT configuracoes_smtp_empresa_escopo_check CHECK (((escopo)::text = ANY ((ARRAY['MATRIZ'::character varying, 'CRM'::character varying])::text[]))),
    CONSTRAINT configuracoes_smtp_empresa_porta_smtp_check CHECK (((porta_smtp >= 1) AND (porta_smtp <= 65535)))
);

CREATE TABLE public.configuracoes_smtp_usuario (
    usuario_id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    email character varying(254) NOT NULL,
    senha_cifrada bytea NOT NULL,
    servidor_smtp character varying(255) NOT NULL,
    porta_smtp integer NOT NULL,
    usar_ssl boolean DEFAULT false NOT NULL,
    usar_tls boolean DEFAULT false NOT NULL,
    assinatura text DEFAULT ''::text NOT NULL,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT configuracoes_smtp_usuario_porta_smtp_check CHECK (((porta_smtp >= 1) AND (porta_smtp <= 65535)))
);

CREATE TABLE public.configuracoes_sped_empresa (
    empresa_id bigint NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    atualizado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    nome_contador character varying(500),
    cpf_contador character varying(500),
    crc_contador character varying(500),
    telefone_contador character varying(500),
    email_contador character varying(500),
    regime_pis_cofins character varying(500)
);

CREATE TABLE public.contas_bancarias (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    banco_codigo character varying(5) NOT NULL,
    banco_nome character varying(100) NOT NULL,
    agencia character varying(10) NOT NULL,
    conta character varying(20) NOT NULL,
    digito_conta character varying(2),
    tipo_conta character varying(20),
    titular_conta character varying(255) NOT NULL,
    cpf_cnpj_titular character varying(18) NOT NULL,
    saldo_atual numeric(15,2) DEFAULT 0,
    limite_cheque_especial numeric(12,2) DEFAULT 0,
    data_ultimo_saldo date,
    ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    codigo_beneficiario character varying(30),
    cedente_id bigint,
    operacao character varying(20),
    descricao character varying(255),
    cep character varying(9),
    logradouro character varying(255),
    numero character varying(20),
    bairro character varying(100),
    estado character varying(2),
    cidade character varying(100),
    complemento character varying(255)
);

CREATE TABLE public.contas_bancarias_contatos (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    conta_bancaria_id bigint NOT NULL,
    nome character varying(160) NOT NULL,
    email character varying(160),
    telefone character varying(30),
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL
);

CREATE SEQUENCE public.contas_bancarias_contatos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.contas_bancarias_contatos_id_seq OWNED BY public.contas_bancarias_contatos.id;

CREATE TABLE public.contatos_clientes (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    cliente_id bigint NOT NULL,
    tipo_contato character varying(20) NOT NULL,
    contato character varying(255) NOT NULL,
    principal boolean DEFAULT false NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer,
    nome character varying(160),
    sexo character varying(1),
    data_nascimento date,
    grupo_principal boolean
);

CREATE SEQUENCE public.contatos_clientes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.contatos_clientes_id_seq OWNED BY public.contatos_clientes.id;

CREATE TABLE public.contatos_empresa (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    tipo_contato character varying(20) NOT NULL,
    contato character varying(160) NOT NULL,
    ordem integer DEFAULT 0 NOT NULL,
    criado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_contatos_empresa_tipo CHECK (((tipo_contato)::text = ANY ((ARRAY['EMAIL'::character varying, 'TELEFONE'::character varying])::text[])))
);

CREATE SEQUENCE public.contatos_empresa_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.contatos_empresa_id_seq OWNED BY public.contatos_empresa.id;

CREATE TABLE public.contatos_fiscais_empresa (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    tipo_contato character varying(20) NOT NULL,
    valor character varying(254) NOT NULL,
    ordem integer NOT NULL,
    CONSTRAINT ck_contatos_fiscais_tipo CHECK (((tipo_contato)::text = ANY ((ARRAY['E-mail'::character varying, 'Celular'::character varying, 'Fax'::character varying, 'Telefone'::character varying, 'WhatsApp'::character varying, 'Estrangeiro'::character varying])::text[])))
);

CREATE SEQUENCE public.contatos_fiscais_empresa_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.contatos_fiscais_empresa_id_seq OWNED BY public.contatos_fiscais_empresa.id;

CREATE TABLE public.contatos_fornecedor (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    fornecedor_id bigint NOT NULL,
    nome character varying(255) NOT NULL,
    sexo character varying(20),
    data_nascimento date,
    contato_principal boolean DEFAULT false NOT NULL,
    ativo boolean DEFAULT true NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    versao integer DEFAULT 0 NOT NULL,
    estrangeiro boolean DEFAULT false NOT NULL,
    CONSTRAINT ck_nome_contato_fornecedor CHECK ((length(btrim((nome)::text)) > 0)),
    CONSTRAINT ck_sexo_contato_fornecedor CHECK (((sexo IS NULL) OR ((sexo)::text = ANY ((ARRAY['MASCULINO'::character varying, 'FEMININO'::character varying, 'NAO_INFORMADO'::character varying])::text[]))))
);

CREATE SEQUENCE public.contatos_fornecedor_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.contatos_fornecedor_id_seq OWNED BY public.contatos_fornecedor.id;

CREATE TABLE public.cotacao_item_fornecedores (
    item_cotacao_id bigint NOT NULL,
    fornecedor_id bigint NOT NULL,
    criado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE public.cotacoes_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.cotacoes (
    id bigint DEFAULT nextval('public.cotacoes_seq'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    funcionario_id bigint NOT NULL,
    data_criacao date NOT NULL,
    vincular_marca_modelo boolean DEFAULT false NOT NULL,
    situacao character varying(20) DEFAULT 'CONFIGURANDO'::character varying NOT NULL,
    criado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_cotacoes_situacao CHECK (((situacao)::text = ANY ((ARRAY['CONFIGURANDO'::character varying, 'ENVIADA'::character varying, 'FINALIZADA'::character varying, 'CANCELADA'::character varying])::text[])))
);

CREATE TABLE public.credenciais_fiscais_empresa (
    empresa_id bigint NOT NULL,
    senha_prefeitura_nfse_cifrada bytea,
    codigo_seguranca_nfce_cifrado bytea,
    token_nfce_cifrado bytea,
    atualizado_por bigint NOT NULL,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_credenciais_fiscais_empresa_conteudo CHECK (((senha_prefeitura_nfse_cifrada IS NOT NULL) OR (codigo_seguranca_nfce_cifrado IS NOT NULL) OR (token_nfce_cifrado IS NOT NULL)))
);

CREATE TABLE public.creditos_fornecedor (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    fornecedor_id bigint NOT NULL,
    pedido_id bigint,
    numero_documento character varying(100),
    lancamento_referencia character varying(100),
    conta_id bigint,
    valor numeric(12,2) NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_credito_fornecedor_valor CHECK ((valor >= (0)::numeric))
);

CREATE SEQUENCE public.creditos_fornecedor_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.creditos_fornecedor_id_seq OWNED BY public.creditos_fornecedor.id;

CREATE SEQUENCE public.seq_cst_produtos
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.cst_produtos (
    id bigint DEFAULT nextval('public.seq_cst_produtos'::regclass) NOT NULL,
    produto_id bigint,
    cst_icms character varying(3) NOT NULL,
    cst_pis character varying(2) NOT NULL,
    cst_cofins character varying(2) NOT NULL,
    cst_ipi character varying(2),
    origem_produto character varying(1),
    modalidade_bc_icms character varying(1),
    reducao_bc_icms numeric(5,2) DEFAULT 0,
    aliquota_icms numeric(5,2),
    modalidade_bc_st character varying(1),
    margem_st numeric(5,2),
    reducao_bc_st numeric(5,2),
    aliquota_st numeric(5,2),
    aliquota_pis numeric(8,4),
    aliquota_cofins numeric(8,4),
    codigo_anp character varying(9),
    descricao_anp character varying(95),
    percentual_glp numeric(5,2),
    percentual_gnn numeric(5,2),
    percentual_gni numeric(5,2),
    valor_partida numeric(15,2),
    observacoes text,
    data_vigencia_inicio date NOT NULL,
    data_vigencia_fim date,
    ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT cst_produtos_modalidade_bc_icms_check CHECK (((modalidade_bc_icms)::text = ANY ((ARRAY['0'::character varying, '1'::character varying, '2'::character varying, '3'::character varying])::text[]))),
    CONSTRAINT cst_produtos_modalidade_bc_st_check CHECK (((modalidade_bc_st)::text = ANY ((ARRAY['0'::character varying, '1'::character varying, '2'::character varying, '3'::character varying, '4'::character varying, '5'::character varying])::text[]))),
    CONSTRAINT cst_produtos_origem_produto_check CHECK (((origem_produto)::text = ANY ((ARRAY['0'::character varying, '1'::character varying, '2'::character varying, '3'::character varying, '4'::character varying, '5'::character varying, '6'::character varying, '7'::character varying, '8'::character varying])::text[])))
);

CREATE TABLE public.dashboard_componentes_usuario (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    configuracao text NOT NULL,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_dashboard_componentes_tamanho CHECK ((length(configuracao) <= 12000))
);

CREATE SEQUENCE public.dashboard_componentes_usuario_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.dashboard_componentes_usuario_id_seq OWNED BY public.dashboard_componentes_usuario.id;

CREATE SEQUENCE public.seq_departamentos
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.departamentos (
    id bigint DEFAULT nextval('public.seq_departamentos'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    nome character varying(100) NOT NULL,
    descricao text,
    codigo character varying(20),
    departamento_pai_id bigint,
    gerente_id bigint,
    centro_custo character varying(20),
    ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint
);

CREATE TABLE public.departamentos_contabio (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    descricao character varying(255) NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0,
    codigo character varying(30) NOT NULL,
    detalhes text,
    tipo_operacao character varying(50),
    supervisor_id bigint,
    ativo boolean DEFAULT true NOT NULL,
    ordem integer DEFAULT 0 NOT NULL,
    tempo_padrao_minutos integer
);

CREATE SEQUENCE public.departamentos_contabio_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.departamentos_contabio_id_seq OWNED BY public.departamentos_contabio.id;

CREATE SEQUENCE public.devolucoes_produtos_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.devolucoes_produtos (
    id bigint DEFAULT nextval('public.devolucoes_produtos_seq'::regclass) NOT NULL,
    produto_id bigint NOT NULL,
    ordem_servico_id bigint,
    cliente_id bigint,
    quantidade_devolvida numeric(10,2) NOT NULL,
    motivo_devolucao character varying(30),
    descricao_motivo text,
    condicao_produto character varying(20),
    acao_tomada character varying(30),
    valor_devolvido numeric(10,2),
    aprovado_por bigint,
    data_aprovacao timestamp without time zone,
    observacoes text,
    fotos_produto_url jsonb,
    data_devolucao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    usuario_responsavel bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    CONSTRAINT devolucoes_produtos_acao_tomada_check CHECK (((acao_tomada)::text = ANY ((ARRAY['REESTOQUE'::character varying, 'DESCARTE'::character varying, 'DEVOLUCAO_FORNECEDOR'::character varying, 'REPARO'::character varying, 'ANALISE'::character varying])::text[]))),
    CONSTRAINT devolucoes_produtos_condicao_produto_check CHECK (((condicao_produto)::text = ANY ((ARRAY['NOVO'::character varying, 'USADO_BOM'::character varying, 'USADO_RUIM'::character varying, 'DEFEITUOSO'::character varying, 'DANIFICADO'::character varying])::text[]))),
    CONSTRAINT devolucoes_produtos_motivo_devolucao_check CHECK (((motivo_devolucao)::text = ANY ((ARRAY['DEFEITO'::character varying, 'PRODUTO_ERRADO'::character varying, 'NAO_APROVADO'::character varying, 'GARANTIA'::character varying, 'OUTROS'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_diagnosticos
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.diagnosticos (
    id bigint DEFAULT nextval('public.seq_diagnosticos'::regclass) NOT NULL,
    ordem_servico_id bigint,
    sistema_veiculo character varying(30),
    componente_especifico character varying(255),
    problema_identificado text,
    causa_provavel text,
    solucao_recomendada text,
    urgencia character varying(20),
    impacto_seguranca boolean DEFAULT false,
    impacto_dirigibilidade boolean DEFAULT false,
    custo_estimado numeric(10,2),
    tempo_estimado_reparo integer,
    ferramentas_necessarias text,
    pecas_necessarias jsonb,
    evidencias_encontradas text,
    testes_realizados text,
    codigo_erro character varying(50),
    mecanico_diagnostico_id bigint,
    data_diagnostico timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    fotos_diagnostico jsonb,
    videos_diagnostico jsonb,
    aprovado_cliente boolean DEFAULT false,
    data_aprovacao_cliente timestamp without time zone,
    observacoes text,
    versao integer DEFAULT 0,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    empresa_id bigint,
    cliente_id bigint,
    veiculo_id bigint,
    data_entrada timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    relato_cliente text,
    CONSTRAINT chk_diagnosticos_sistema CHECK (((sistema_veiculo)::text = ANY ((ARRAY['MOTOR'::character varying, 'TRANSMISSAO'::character varying, 'FREIOS'::character varying, 'SUSPENSAO'::character varying, 'DIRECAO'::character varying, 'ELETRICO'::character varying, 'CLIMATIZACAO'::character varying, 'COMBUSTIVEL'::character varying, 'ESCAPE'::character varying, 'OUTROS'::character varying])::text[]))),
    CONSTRAINT chk_diagnosticos_urgencia CHECK (((urgencia)::text = ANY ((ARRAY['BAIXA'::character varying, 'MEDIA'::character varying, 'ALTA'::character varying, 'CRITICA'::character varying])::text[])))
);

CREATE TABLE public.documentos_clientes (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    cliente_id bigint NOT NULL,
    tipo_documento character varying(50) NOT NULL,
    descricao character varying(255),
    arquivo_nome character varying(180) NOT NULL,
    arquivo_tipo character varying(80) NOT NULL,
    arquivo_tamanho bigint NOT NULL,
    arquivo_conteudo bytea NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT ck_documentos_clientes_arquivo_tamanho CHECK (((arquivo_tamanho > 0) AND (arquivo_tamanho <= 5242880)))
);

CREATE SEQUENCE public.documentos_clientes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.documentos_clientes_id_seq OWNED BY public.documentos_clientes.id;

CREATE SEQUENCE public.seq_documentos_funcionarios
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.documentos_funcionarios (
    id bigint DEFAULT nextval('public.seq_documentos_funcionarios'::regclass) NOT NULL,
    funcionario_id bigint NOT NULL,
    tipo_documento character varying(30),
    nome_documento character varying(255) NOT NULL,
    numero_documento character varying(100),
    orgao_emissor character varying(100),
    data_emissao date,
    data_validade date,
    arquivo_url character varying(500),
    arquivo_nome character varying(255),
    arquivo_tamanho bigint,
    verificado boolean DEFAULT false,
    data_verificacao timestamp without time zone,
    verificado_por bigint,
    obrigatorio boolean DEFAULT false,
    observacoes text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    cadastrado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    CONSTRAINT chk_documentos_tipo CHECK (((tipo_documento)::text = ANY ((ARRAY['CPF'::character varying, 'RG'::character varying, 'CNH'::character varying, 'TITULO_ELEITOR'::character varying, 'PIS_PASEP'::character varying, 'CTPS'::character varying, 'CERTIFICADO_RESERVISTA'::character varying, 'CERTIDAO_NASCIMENTO'::character varying, 'CERTIDAO_CASAMENTO'::character varying, 'COMPROVANTE_RESIDENCIA'::character varying, 'DIPLOMA'::character varying, 'CERTIFICADO'::character varying, 'ATESTADO_MEDICO'::character varying, 'CONTRATO_TRABALHO'::character varying, 'OUTROS'::character varying])::text[])))
);

CREATE SEQUENCE public.empresa_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.empresa (
    id bigint DEFAULT nextval('public.empresa_seq'::regclass) NOT NULL,
    nome_fantasia character varying(255),
    razao_social character varying(255),
    cnpj character varying(20) NOT NULL,
    inscricao_estadual character varying(30),
    inscricao_municipal character varying(30),
    email character varying(120),
    telefone character varying(30),
    site character varying(120),
    data_abertura date,
    observacoes character varying(2000),
    ativo boolean DEFAULT true NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    segmento character varying(50),
    stripe_customer_id character varying(255),
    logo_path character varying(255),
    celular_responsavel character varying(20),
    tipo_empresa character varying(40) DEFAULT 'MECANICA'::character varying NOT NULL,
    empresa_principal boolean DEFAULT true NOT NULL
);

CREATE TABLE public.enderecos_clientes (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    cliente_id bigint NOT NULL,
    cep character varying(9) NOT NULL,
    logradouro character varying(255) NOT NULL,
    numero character varying(20) NOT NULL,
    complemento character varying(100),
    bairro character varying(100) NOT NULL,
    cidade character varying(100) NOT NULL,
    estado character(2) NOT NULL,
    pais character varying(50) DEFAULT 'Brasil'::character varying,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    descricao character varying(255),
    endereco_entrega boolean DEFAULT false NOT NULL,
    principal boolean DEFAULT false NOT NULL
);

CREATE SEQUENCE public.enderecos_clientes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.enderecos_clientes_id_seq OWNED BY public.enderecos_clientes.id;

CREATE TABLE public.enderecos_empresa (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    tipo_endereco character varying(20),
    cep character varying(9) NOT NULL,
    logradouro character varying(255) NOT NULL,
    numero character varying(20) NOT NULL,
    complemento character varying(100),
    bairro character varying(100) NOT NULL,
    cidade character varying(100) NOT NULL,
    estado character(2) NOT NULL,
    pais character varying(50) DEFAULT 'Brasil'::character varying,
    principal boolean DEFAULT false,
    ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL
);

CREATE SEQUENCE public.enderecos_empresa_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.enderecos_empresa_id_seq OWNED BY public.enderecos_empresa.id;

CREATE TABLE public.entregas_materiais (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    tipo character varying(12) NOT NULL,
    data_operacao date NOT NULL,
    entregue_por character varying(160) NOT NULL,
    recebido_por character varying(160) NOT NULL,
    criado_por bigint,
    criado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT entregas_materiais_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['ENTREGA'::character varying, 'DEVOLUCAO'::character varying])::text[])))
);

CREATE SEQUENCE public.entregas_materiais_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.entregas_materiais_id_seq OWNED BY public.entregas_materiais.id;

CREATE SEQUENCE public.seq_escalas_trabalho
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.escalas_trabalho (
    id bigint DEFAULT nextval('public.seq_escalas_trabalho'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    nome character varying(100) NOT NULL,
    descricao text,
    tipo_escala character varying(20),
    mes_referencia integer NOT NULL,
    ano_referencia integer NOT NULL,
    funcionarios_incluidos jsonb,
    turnos_configurados jsonb,
    observacoes text,
    aprovada boolean DEFAULT false,
    data_aprovacao timestamp without time zone,
    aprovada_por bigint,
    data_publicacao timestamp without time zone,
    ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    CONSTRAINT chk_escalas_mes CHECK (((mes_referencia >= 1) AND (mes_referencia <= 12))),
    CONSTRAINT chk_escalas_tipo CHECK (((tipo_escala)::text = ANY ((ARRAY['SEMANAL'::character varying, 'QUINZENAL'::character varying, 'MENSAL'::character varying, 'PERSONALIZADA'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_especialidades
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.especialidades (
    id bigint DEFAULT nextval('public.seq_especialidades'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    nome character varying(100) NOT NULL,
    descricao text,
    categoria character varying(50),
    nivel_complexidade character varying(20),
    certificacao_obrigatoria boolean DEFAULT false,
    nome_certificacao character varying(255),
    entidade_certificadora character varying(255),
    validade_certificacao_meses integer,
    experiencia_minima_anos integer DEFAULT 0,
    adicional_salarial_percentual numeric(5,2) DEFAULT 0,
    ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    CONSTRAINT chk_especialidades_nivel CHECK (((nivel_complexidade)::text = ANY ((ARRAY['BASICO'::character varying, 'INTERMEDIARIO'::character varying, 'AVANCADO'::character varying, 'ESPECIALISTA'::character varying])::text[])))
);

CREATE SEQUENCE public.estoques_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.estoques (
    id bigint DEFAULT nextval('public.estoques_seq'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    produto_id bigint NOT NULL,
    quantidade_atual numeric(10,2),
    fornecedor_id bigint,
    preco_custo_lote numeric(10,4),
    nota_fiscal_numero character varying(50),
    certificado_qualidade_url character varying(500),
    status character varying(20) DEFAULT 'ATIVO'::character varying NOT NULL,
    motivo_bloqueio text,
    observacoes text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    usuario_cadastro bigint,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0,
    estoque_minimo numeric(10,2),
    estoque_maximo numeric(10,2),
    ipi_percentual numeric(7,4),
    substituicao_tributaria numeric(12,4),
    custo_fixo_percentual numeric(7,4),
    valor_frete numeric(12,4),
    despesas_operacionais_percentual numeric(7,4),
    outras_despesas numeric(12,4),
    custo_real numeric(12,4),
    localizacao character varying(150),
    icms_desonerado numeric(12,4),
    margem_lucro_percentual numeric(7,4),
    desconto_maximo_percentual numeric(7,4),
    preco_venda numeric(12,4),
    comissao_percentual numeric(7,4),
    CONSTRAINT estoques_status_check CHECK (((status)::text = ANY ((ARRAY['ATIVO'::character varying, 'BLOQUEADO'::character varying, 'VENCIDO'::character varying, 'RECALL'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_etapas_workflow
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.etapas_workflow (
    id bigint DEFAULT nextval('public.seq_etapas_workflow'::regclass) NOT NULL,
    workflow_id bigint NOT NULL,
    nome character varying(100) NOT NULL,
    descricao text,
    ordem_execucao integer NOT NULL,
    obrigatoria boolean DEFAULT true,
    tempo_estimado_minutos integer,
    responsavel_tipo character varying(20),
    responsavel_especifico_id bigint,
    especialidade_requerida character varying(100),
    permite_execucao_paralela boolean DEFAULT false,
    exige_aprovacao boolean DEFAULT false,
    aprovador_id bigint,
    checklist_obrigatorio boolean DEFAULT false,
    fotos_obrigatorias boolean DEFAULT false,
    quantidade_fotos_minima integer DEFAULT 0,
    notifica_cliente boolean DEFAULT false,
    template_notificacao_id bigint,
    proximas_etapas_automaticas jsonb,
    condicoes_pulo_etapa jsonb,
    observacoes text,
    ativo boolean DEFAULT true,
    versao integer DEFAULT 0,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    CONSTRAINT chk_etapas_workflow_responsavel CHECK (((responsavel_tipo)::text = ANY ((ARRAY['QUALQUER'::character varying, 'CONSULTOR'::character varying, 'MECANICO'::character varying, 'SUPERVISOR'::character varying, 'ESPECIFICO'::character varying])::text[])))
);

CREATE TABLE public.etiquetas_financeiras (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    descricao character varying(100) NOT NULL,
    cor character varying(9) NOT NULL,
    criado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE public.etiquetas_financeiras_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.etiquetas_financeiras_id_seq OWNED BY public.etiquetas_financeiras.id;

CREATE TABLE public.etiquetas_ordem_servico (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    descricao character varying(100) NOT NULL,
    cor character varying(9) NOT NULL,
    criado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE public.etiquetas_ordem_servico_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.etiquetas_ordem_servico_id_seq OWNED BY public.etiquetas_ordem_servico.id;

CREATE TABLE public.etiquetas_venda_direta (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    descricao character varying(100) NOT NULL,
    cor character varying(9) NOT NULL,
    criado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE public.etiquetas_venda_direta_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.etiquetas_venda_direta_id_seq OWNED BY public.etiquetas_venda_direta.id;

CREATE SEQUENCE public.seq_execucoes_workflow
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.execucoes_workflow (
    id bigint DEFAULT nextval('public.seq_execucoes_workflow'::regclass) NOT NULL,
    ordem_servico_id bigint NOT NULL,
    etapa_workflow_id bigint NOT NULL,
    status character varying(20),
    data_inicio timestamp without time zone,
    data_fim timestamp without time zone,
    tempo_execucao_real_minutos integer,
    usuario_executor_id bigint,
    usuario_aprovador_id bigint,
    data_aprovacao timestamp without time zone,
    motivo_rejeicao text,
    motivo_pulo text,
    observacoes_execucao text,
    checklist_executado jsonb,
    fotos_anexadas jsonb,
    documentos_anexados jsonb,
    proximo_responsavel_id bigint,
    data_notificacao_cliente timestamp without time zone,
    cliente_notificado boolean DEFAULT false,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    CONSTRAINT chk_execucoes_workflow_status CHECK (((status)::text = ANY ((ARRAY['PENDENTE'::character varying, 'EM_EXECUCAO'::character varying, 'CONCLUIDA'::character varying, 'APROVADA'::character varying, 'REJEITADA'::character varying, 'PULADA'::character varying, 'CANCELADA'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_exportacoes
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.exportacoes (
    id bigint DEFAULT nextval('public.seq_exportacoes'::regclass) NOT NULL,
    empresa_id bigint,
    usuario_solicitante bigint NOT NULL,
    tipo_exportacao character varying(100) NOT NULL,
    formato_arquivo character varying(10),
    nome_arquivo character varying(255) NOT NULL,
    caminho_arquivo character varying(500),
    tamanho_arquivo_bytes bigint,
    criterios_exportacao text,
    campos_exportados text,
    total_registros integer,
    data_inicio timestamp without time zone NOT NULL,
    data_fim timestamp without time zone,
    duracao_segundos integer,
    status character varying(20),
    progresso_percentual integer DEFAULT 0,
    erro_exportacao text,
    url_download character varying(500),
    data_expiracao_download timestamp without time zone,
    downloads_realizados integer DEFAULT 0,
    limite_downloads integer DEFAULT 5,
    senha_protegida boolean DEFAULT false,
    notificar_conclusao boolean DEFAULT true,
    notificacao_enviada boolean DEFAULT false,
    observacoes text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT exportacoes_formato_arquivo_check CHECK (((formato_arquivo)::text = ANY ((ARRAY['CSV'::character varying, 'EXCEL'::character varying, 'PDF'::character varying, 'JSON'::character varying, 'XML'::character varying, 'TXT'::character varying])::text[]))),
    CONSTRAINT exportacoes_status_check CHECK (((status)::text = ANY ((ARRAY['PROCESSANDO'::character varying, 'CONCLUIDA'::character varying, 'FALHOU'::character varying, 'CANCELADA'::character varying])::text[])))
);

CREATE TABLE public.fabricantes_pecas (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    descricao character varying(200) NOT NULL,
    ativo boolean DEFAULT true NOT NULL,
    bloqueado boolean DEFAULT false NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    CONSTRAINT ck_fabricantes_pecas_descricao CHECK ((length(TRIM(BOTH FROM descricao)) > 0))
);

CREATE SEQUENCE public.fabricantes_pecas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fabricantes_pecas_id_seq OWNED BY public.fabricantes_pecas.id;

CREATE SEQUENCE public.seq_faltas_atrasos
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.faltas_atrasos (
    id bigint DEFAULT nextval('public.seq_faltas_atrasos'::regclass) NOT NULL,
    funcionario_id bigint NOT NULL,
    data_ocorrencia date NOT NULL,
    tipo_ocorrencia character varying(20),
    horario_previsto time without time zone,
    horario_real time without time zone,
    minutos_diferenca integer,
    justificado boolean DEFAULT false,
    tipo_justificativa character varying(30),
    descricao_justificativa text,
    documento_comprobatorio_url character varying(500),
    aprovada_justificativa boolean DEFAULT false,
    data_aprovacao_justificativa timestamp without time zone,
    aprovada_por bigint,
    desconto_folha numeric(8,2) DEFAULT 0,
    gera_advertencia boolean DEFAULT false,
    observacoes text,
    registrado_por bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    CONSTRAINT chk_faltas_tipo_justificativa CHECK (((tipo_justificativa)::text = ANY ((ARRAY['ATESTADO_MEDICO'::character varying, 'LICENCA'::character varying, 'FALTA_TRANSPORTE'::character varying, 'PROBLEMA_FAMILIAR'::character varying, 'OUTROS'::character varying])::text[]))),
    CONSTRAINT chk_faltas_tipo_ocorrencia CHECK (((tipo_ocorrencia)::text = ANY ((ARRAY['FALTA'::character varying, 'ATRASO'::character varying, 'SAIDA_ANTECIPADA'::character varying, 'FALTA_PARCIAL'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_ferias_funcionarios
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.ferias_funcionarios (
    id bigint DEFAULT nextval('public.seq_ferias_funcionarios'::regclass) NOT NULL,
    funcionario_id bigint NOT NULL,
    periodo_aquisitivo_inicio date NOT NULL,
    periodo_aquisitivo_fim date NOT NULL,
    dias_direito integer DEFAULT 30,
    dias_vendidos integer DEFAULT 0,
    dias_usufruir integer NOT NULL,
    data_inicio_ferias date NOT NULL,
    data_fim_ferias date NOT NULL,
    data_retorno date NOT NULL,
    abono_pecuniario boolean DEFAULT false,
    valor_abono numeric(8,2),
    adicional_um_terco numeric(8,2),
    adiantamento_13_salario boolean DEFAULT false,
    valor_adiantamento_13 numeric(8,2),
    status character varying(20),
    motivo_cancelamento text,
    substituido_por bigint,
    observacoes text,
    solicitado_funcionario boolean DEFAULT false,
    data_solicitacao date,
    aprovada_por bigint,
    data_aprovacao timestamp without time zone,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    nome_substituto character varying(255),
    CONSTRAINT chk_ferias_status CHECK (((status)::text = ANY ((ARRAY['PROGRAMADAS'::character varying, 'EM_ANDAMENTO'::character varying, 'FINALIZADAS'::character varying, 'CANCELADAS'::character varying])::text[])))
);

CREATE TABLE public.fin_anexos_titulos (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    conta_receber_id bigint NOT NULL,
    nome_arquivo character varying(255) NOT NULL,
    tipo_arquivo character varying(50) NOT NULL,
    tamanho_bytes bigint,
    caminho_local character varying(500) NOT NULL,
    observacoes text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    versao integer DEFAULT 0
);

CREATE SEQUENCE public.fin_anexos_titulos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_anexos_titulos_id_seq OWNED BY public.fin_anexos_titulos.id;

CREATE TABLE public.fin_boletos_arquivos (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    tipo character varying(20) NOT NULL,
    nome_arquivo character varying(255) NOT NULL,
    quantidade_registros integer DEFAULT 0 NOT NULL,
    resumo character varying(1000),
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    CONSTRAINT ck_fin_boletos_arquivos_tipo CHECK (((tipo)::text = ANY ((ARRAY['REMESSA'::character varying, 'RETORNO'::character varying])::text[])))
);

CREATE SEQUENCE public.fin_boletos_arquivos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_boletos_arquivos_id_seq OWNED BY public.fin_boletos_arquivos.id;

CREATE TABLE public.fin_boletos_bancarios (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    conta_receber_id bigint NOT NULL,
    conta_bancaria_id bigint NOT NULL,
    codigo_parcela character varying(60),
    nosso_numero character varying(40) NOT NULL,
    numero_documento character varying(80),
    data_emissao date NOT NULL,
    data_vencimento date NOT NULL,
    valor numeric(12,2) NOT NULL,
    situacao character varying(30) DEFAULT 'EMITIDO'::character varying NOT NULL,
    remessa_gerada boolean DEFAULT false NOT NULL,
    data_remessa timestamp without time zone,
    data_retorno timestamp without time zone,
    data_solicitacao_baixa timestamp without time zone,
    ultima_ocorrencia character varying(500),
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT ck_fin_boletos_valor CHECK ((valor >= (0)::numeric))
);

CREATE SEQUENCE public.fin_boletos_bancarios_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_boletos_bancarios_id_seq OWNED BY public.fin_boletos_bancarios.id;

CREATE TABLE public.fin_centros_custo (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    codigo character varying(20) NOT NULL,
    nome character varying(100) NOT NULL,
    descricao text,
    centro_custo_pai_id bigint,
    tipo character varying(20),
    responsavel_id bigint,
    orcamento_mensal numeric(12,2),
    orcamento_anual numeric(12,2),
    ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint
);

CREATE SEQUENCE public.fin_centros_custo_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_centros_custo_id_seq OWNED BY public.fin_centros_custo.id;

CREATE TABLE public.fin_comissao_conta_pagar (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    comissao_id bigint NOT NULL,
    conta_pagar_id bigint NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE public.fin_comissao_conta_pagar_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_comissao_conta_pagar_id_seq OWNED BY public.fin_comissao_conta_pagar.id;

CREATE TABLE public.fin_comissoes_funcionarios (
    id bigint NOT NULL,
    funcionario_id bigint,
    ordem_servico_id bigint,
    fatura_id bigint,
    tipo_comissao character varying(30),
    base_calculo numeric(10,2) NOT NULL,
    percentual_comissao numeric(5,2) NOT NULL,
    valor_comissao numeric(8,2) NOT NULL,
    data_competencia date NOT NULL,
    periodo_referencia character varying(7),
    paga boolean DEFAULT false,
    data_pagamento date,
    valor_pago numeric(8,2),
    desconto_aplicado numeric(8,2) DEFAULT 0,
    motivo_desconto text,
    observacoes text,
    calculada_por bigint,
    data_calculo timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    aprovada_por bigint,
    data_aprovacao timestamp without time zone,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    empresa_id bigint NOT NULL,
    item_fatura_id bigint,
    nome_funcionario character varying(255)
);

CREATE SEQUENCE public.fin_comissoes_funcionarios_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_comissoes_funcionarios_id_seq OWNED BY public.fin_comissoes_funcionarios.id;

CREATE TABLE public.fin_conciliacoes_bancarias (
    id bigint NOT NULL,
    conta_bancaria_id bigint,
    periodo_inicio date NOT NULL,
    periodo_fim date NOT NULL,
    saldo_inicial_sistema numeric(15,2) NOT NULL,
    saldo_final_sistema numeric(15,2) NOT NULL,
    saldo_inicial_extrato numeric(15,2) NOT NULL,
    saldo_final_extrato numeric(15,2) NOT NULL,
    diferenca_encontrada numeric(15,2),
    total_movimentacoes_sistema integer,
    total_movimentacoes_extrato integer,
    movimentacoes_nao_conciliadas integer DEFAULT 0,
    status character varying(30),
    observacoes text,
    arquivo_extrato_url character varying(500),
    responsavel_conciliacao bigint NOT NULL,
    data_inicio_conciliacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_fim_conciliacao timestamp without time zone,
    aprovada_por bigint,
    data_aprovacao timestamp without time zone,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint
);

CREATE SEQUENCE public.fin_conciliacoes_bancarias_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_conciliacoes_bancarias_id_seq OWNED BY public.fin_conciliacoes_bancarias.id;

CREATE TABLE public.fin_condicao_pagamento_parcelas (
    id bigint NOT NULL,
    condicao_pagamento_id bigint NOT NULL,
    intervalo_dias integer NOT NULL,
    percentual numeric(7,4) NOT NULL,
    ordem integer DEFAULT 1 NOT NULL,
    CONSTRAINT fin_condicao_pagamento_parcelas_intervalo_dias_check CHECK ((intervalo_dias >= 0)),
    CONSTRAINT fin_condicao_pagamento_parcelas_percentual_check CHECK (((percentual > (0)::numeric) AND (percentual <= (100)::numeric)))
);

CREATE SEQUENCE public.fin_condicao_pagamento_parcelas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_condicao_pagamento_parcelas_id_seq OWNED BY public.fin_condicao_pagamento_parcelas.id;

CREATE TABLE public.fin_condicoes_pagamento (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    nome character varying(100) NOT NULL,
    descricao text,
    tipo character varying(30),
    numero_parcelas integer DEFAULT 1,
    intervalo_dias integer DEFAULT 30,
    valor_entrada_percentual numeric(5,2) DEFAULT 0,
    desconto_a_vista_percentual numeric(5,2) DEFAULT 0,
    juros_parcelamento_percentual numeric(5,2) DEFAULT 0,
    vencimento_primeira_parcela_dias integer DEFAULT 30,
    formas_pagamento_aceitas jsonb,
    padrao boolean DEFAULT false,
    ativo boolean DEFAULT true,
    observacoes text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint
);

CREATE SEQUENCE public.fin_condicoes_pagamento_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_condicoes_pagamento_id_seq OWNED BY public.fin_condicoes_pagamento.id;

CREATE SEQUENCE public.fin_contas_bancarias_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_contas_bancarias_id_seq OWNED BY public.contas_bancarias.id;

CREATE TABLE public.fin_contas_pagar (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    numero_titulo character varying(30) NOT NULL,
    fornecedor_id bigint,
    tipo_titulo character varying(30),
    categoria_despesa character varying(100),
    descricao text NOT NULL,
    numero_documento character varying(50),
    data_emissao date NOT NULL,
    data_vencimento date NOT NULL,
    valor_nominal numeric(10,2) NOT NULL,
    valor_juros numeric(8,2) DEFAULT 0,
    valor_multa numeric(8,2) DEFAULT 0,
    valor_desconto numeric(8,2) DEFAULT 0,
    valor_pago numeric(10,2) DEFAULT 0,
    valor_pendente numeric(10,2),
    data_pagamento date,
    forma_pagamento_id bigint,
    conta_bancaria_id bigint,
    status character varying(30),
    centro_custo_id bigint,
    rateio_centros_custo jsonb,
    observacoes text,
    anexos_comprobatorios jsonb,
    aprovado_por bigint,
    data_aprovacao timestamp without time zone,
    pago_por bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    plano_contas_id bigint,
    funcionario_id bigint,
    tipo_favorecido character varying(20) DEFAULT 'FORNECEDOR'::character varying NOT NULL,
    tipo_documento_id bigint,
    valor_acrescimo_desconto numeric(10,2) DEFAULT 0 NOT NULL,
    grupo_id bigint,
    etiqueta_id bigint,
    CONSTRAINT ck_fin_contas_pagar_tipo_favorecido CHECK (((tipo_favorecido)::text = ANY ((ARRAY['FORNECEDOR'::character varying, 'FUNCIONARIO'::character varying])::text[])))
);

CREATE SEQUENCE public.fin_contas_pagar_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_contas_pagar_id_seq OWNED BY public.fin_contas_pagar.id;

CREATE TABLE public.fin_contas_receber (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    numero_titulo character varying(30) NOT NULL,
    cliente_id bigint,
    fatura_id bigint,
    tipo_titulo character varying(30),
    data_emissao date NOT NULL,
    data_vencimento date NOT NULL,
    valor_nominal numeric(10,2) NOT NULL,
    valor_juros numeric(8,2) DEFAULT 0,
    valor_multa numeric(8,2) DEFAULT 0,
    valor_desconto numeric(8,2) DEFAULT 0,
    valor_pago numeric(10,2) DEFAULT 0,
    valor_pendente numeric(10,2),
    percentual_juros_dia numeric(8,6) DEFAULT 0,
    percentual_multa numeric(5,2) DEFAULT 0,
    dias_carencia_juros integer DEFAULT 0,
    status character varying(30),
    historico_negociacao jsonb,
    observacoes text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    forma_pagamento_id bigint,
    conta_bancaria_id bigint,
    centro_custo_id bigint,
    plano_contas_id bigint,
    descricao text NOT NULL,
    tipo_favorecido character varying(20) DEFAULT 'CLIENTE'::character varying NOT NULL,
    seguradora_id bigint,
    numero_documento character varying(80),
    valor_acrescimo_desconto numeric(12,2) DEFAULT 0 NOT NULL,
    valor_tarifa numeric(12,2) DEFAULT 0 NOT NULL,
    tipo_documento_id bigint,
    grupo_id bigint,
    etiqueta_id bigint,
    CONSTRAINT ck_fin_contas_receber_favorecido CHECK (((((tipo_favorecido)::text = 'CLIENTE'::text) AND (seguradora_id IS NULL) AND ((cliente_id IS NOT NULL) OR ((tipo_titulo)::text = 'VENDA_BALCAO'::text))) OR (((tipo_favorecido)::text = 'SEGURADORA'::text) AND (seguradora_id IS NOT NULL)))),
    CONSTRAINT ck_fin_contas_receber_tipo_favorecido CHECK (((tipo_favorecido)::text = ANY ((ARRAY['CLIENTE'::character varying, 'SEGURADORA'::character varying])::text[])))
);

CREATE SEQUENCE public.fin_contas_receber_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_contas_receber_id_seq OWNED BY public.fin_contas_receber.id;

CREATE TABLE public.fin_contas_receber_observacoes (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    conta_receber_id bigint NOT NULL,
    texto text NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL
);

CREATE SEQUENCE public.fin_contas_receber_observacoes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_contas_receber_observacoes_id_seq OWNED BY public.fin_contas_receber_observacoes.id;

CREATE TABLE public.fin_dre_planos_desconsiderados (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    plano_contas_id bigint NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint
);

CREATE SEQUENCE public.fin_dre_planos_desconsiderados_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_dre_planos_desconsiderados_id_seq OWNED BY public.fin_dre_planos_desconsiderados.id;

CREATE TABLE public.fin_faturas (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    numero_fatura character varying(30) NOT NULL,
    cliente_id bigint NOT NULL,
    ordem_servico_id bigint,
    tipo_fatura character varying(30),
    data_emissao date NOT NULL,
    data_vencimento date NOT NULL,
    valor_servicos numeric(10,2) DEFAULT 0,
    valor_produtos numeric(10,2) DEFAULT 0,
    valor_descontos numeric(10,2) DEFAULT 0,
    valor_acrescimos numeric(10,2) DEFAULT 0,
    valor_total numeric(10,2) NOT NULL,
    valor_pago numeric(10,2) DEFAULT 0,
    valor_pendente numeric(10,2),
    status character varying(30),
    forma_pagamento_id bigint,
    condicao_pagamento_id bigint,
    observacoes text,
    observacoes_internas text,
    nfe_numero character varying(20),
    nfe_chave character varying(44),
    nfe_url_danfe character varying(500),
    data_envio_cliente timestamp without time zone,
    enviada_por_email boolean DEFAULT false,
    enviada_por_whatsapp boolean DEFAULT false,
    email_envio character varying(255),
    whatsapp_envio character varying(20),
    boleto_nosso_numero character varying(50),
    boleto_url character varying(500),
    pix_qr_code text,
    pix_codigo character varying(500),
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint
);

CREATE SEQUENCE public.fin_faturas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_faturas_id_seq OWNED BY public.fin_faturas.id;

CREATE TABLE public.fin_fechamento_caixa (
    id bigint NOT NULL,
    data_cadastro timestamp without time zone DEFAULT now(),
    data_atualizacao timestamp without time zone DEFAULT now(),
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    empresa_id bigint NOT NULL,
    situacao character varying(20) NOT NULL,
    data_abertura timestamp without time zone NOT NULL,
    data_fechamento timestamp without time zone,
    saldo_inicial numeric(19,2) NOT NULL,
    saldo_final numeric(19,2),
    total_entradas numeric(19,2),
    total_saidas numeric(19,2),
    observacoes text,
    usuario_responsavel bigint NOT NULL
);

CREATE SEQUENCE public.fin_fechamento_caixa_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_fechamento_caixa_id_seq OWNED BY public.fin_fechamento_caixa.id;

CREATE TABLE public.fin_fluxo_caixa (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    conta_bancaria_id bigint,
    tipo_movimentacao character varying(30),
    categoria character varying(100) NOT NULL,
    subcategoria character varying(100),
    descricao text NOT NULL,
    valor numeric(12,2) NOT NULL,
    data_movimentacao date NOT NULL,
    data_competencia date,
    documento_tipo character varying(50),
    documento_numero character varying(50),
    documento_id bigint,
    centro_custo_id bigint,
    cliente_id bigint,
    fornecedor_id bigint,
    funcionario_id bigint,
    forma_pagamento_id bigint,
    conta_destino_id bigint,
    conciliado boolean DEFAULT false,
    data_conciliacao timestamp without time zone,
    saldo_anterior numeric(15,2),
    saldo_atual numeric(15,2),
    observacoes text,
    anexos jsonb,
    usuario_responsavel bigint NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    criado_por bigint,
    nome_funcionario character varying(255),
    plano_contas_id bigint,
    tipo_documento_id bigint,
    tarifa numeric(12,2) DEFAULT 0 NOT NULL,
    estorno_de_id bigint,
    estornado boolean DEFAULT false NOT NULL,
    transferencia_id bigint
);

CREATE SEQUENCE public.fin_fluxo_caixa_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_fluxo_caixa_id_seq OWNED BY public.fin_fluxo_caixa.id;

CREATE TABLE public.fin_formas_pagamento (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    nome character varying(100) NOT NULL,
    tipo character varying(30),
    aceita_parcelamento boolean DEFAULT false,
    parcelas_maximas integer DEFAULT 1,
    taxa_administracao numeric(5,4) DEFAULT 0,
    prazo_recebimento_dias integer DEFAULT 0,
    conta_bancaria_id bigint,
    ativo boolean DEFAULT true,
    padrao boolean DEFAULT false,
    exige_autorizacao boolean DEFAULT false,
    limite_diario numeric(10,2),
    observacoes text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint
);

CREATE SEQUENCE public.fin_formas_pagamento_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_formas_pagamento_id_seq OWNED BY public.fin_formas_pagamento.id;

CREATE TABLE public.fin_grupos_contas_pagar (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL
);

CREATE SEQUENCE public.fin_grupos_contas_pagar_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_grupos_contas_pagar_id_seq OWNED BY public.fin_grupos_contas_pagar.id;

CREATE TABLE public.fin_grupos_contas_receber (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    tipo_grupo character varying(20) NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT ck_fin_grupos_contas_receber_tipo CHECK (((tipo_grupo)::text = ANY ((ARRAY['AGRUPAMENTO'::character varying, 'PARCELAMENTO'::character varying])::text[])))
);

CREATE SEQUENCE public.fin_grupos_contas_receber_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_grupos_contas_receber_id_seq OWNED BY public.fin_grupos_contas_receber.id;

CREATE TABLE public.fin_impostos (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    tipo_imposto character varying(30),
    nome_imposto character varying(100) NOT NULL,
    aliquota_percentual numeric(8,4) NOT NULL,
    base_calculo character varying(30),
    codigo_receita character varying(10),
    aplicavel_regime jsonb,
    ativo boolean DEFAULT true,
    data_inicio_vigencia date NOT NULL,
    data_fim_vigencia date,
    observacoes text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint
);

CREATE SEQUENCE public.fin_impostos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_impostos_id_seq OWNED BY public.fin_impostos.id;

CREATE TABLE public.fin_itens_fatura (
    id bigint NOT NULL,
    fatura_id bigint NOT NULL,
    tipo_item character varying(30),
    servico_id bigint,
    produto_id bigint,
    descricao text NOT NULL,
    quantidade numeric(10,2) NOT NULL,
    valor_unitario numeric(10,4) NOT NULL,
    valor_total numeric(10,2) NOT NULL,
    desconto_percentual numeric(5,2) DEFAULT 0,
    desconto_valor numeric(8,2) DEFAULT 0,
    valor_liquido numeric(10,2) NOT NULL,
    ncm character varying(8),
    cfop character varying(4),
    cst_icms character varying(3),
    cst_pis character varying(2),
    cst_cofins character varying(2),
    aliquota_icms numeric(5,2),
    aliquota_pis numeric(5,2),
    aliquota_cofins numeric(5,2),
    valor_icms numeric(8,2) DEFAULT 0,
    valor_pis numeric(8,2) DEFAULT 0,
    valor_cofins numeric(8,2) DEFAULT 0,
    observacoes text,
    ordem_item integer DEFAULT 0,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint
);

CREATE SEQUENCE public.fin_itens_fatura_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_itens_fatura_id_seq OWNED BY public.fin_itens_fatura.id;

CREATE TABLE public.fin_lancamentos_contabeis (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    numero_lancamento character varying(30) NOT NULL,
    data_lancamento date NOT NULL,
    tipo_lancamento character varying(50) NOT NULL,
    documento_origem character varying(100),
    historico text NOT NULL,
    valor_total numeric(12,2) NOT NULL,
    conta_debito_id bigint NOT NULL,
    conta_credito_id bigint NOT NULL,
    centro_custo_id bigint,
    usuario_lancamento bigint NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    auditoria_alteracao jsonb,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    criado_por bigint
);

CREATE SEQUENCE public.fin_lancamentos_contabeis_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_lancamentos_contabeis_id_seq OWNED BY public.fin_lancamentos_contabeis.id;

CREATE TABLE public.fin_lancamentos_migrados (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    tipo character varying(10) NOT NULL,
    codigo_origem character varying(100) NOT NULL,
    empresa_origem character varying(255),
    descricao character varying(500) NOT NULL,
    numero_documento character varying(100),
    favorecido character varying(255),
    tipo_documento character varying(100),
    data_emissao date,
    data_vencimento date,
    data_pagamento date,
    situacao character varying(50),
    valor numeric(14,2),
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    CONSTRAINT fin_lancamentos_migrados_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['PAGAR'::character varying, 'RECEBER'::character varying])::text[])))
);

CREATE SEQUENCE public.fin_lancamentos_migrados_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_lancamentos_migrados_id_seq OWNED BY public.fin_lancamentos_migrados.id;

CREATE TABLE public.fin_nfe (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    fatura_id bigint,
    numero_nfe bigint NOT NULL,
    serie_nfe integer NOT NULL,
    chave_nfe character varying(44) NOT NULL,
    tipo_operacao character varying(20),
    modelo_nf character varying(2) DEFAULT '55'::character varying,
    data_emissao timestamp without time zone NOT NULL,
    data_saida_entrada timestamp without time zone,
    tipo_emissao character varying(20),
    ambiente character varying(20),
    codigo_verificacao character varying(8),
    digest_value character varying(28),
    protocolo_autorizacao character varying(20),
    data_autorizacao timestamp without time zone,
    status_sefaz character varying(50),
    motivo_status text,
    xml_nfe text,
    xml_cancelamento text,
    xml_carta_correcao text,
    danfe_url character varying(500),
    qr_code text,
    url_consulta character varying(500),
    cancelada boolean DEFAULT false,
    data_cancelamento timestamp without time zone,
    motivo_cancelamento text,
    carta_correcao text,
    data_carta_correcao timestamp without time zone,
    valor_total_nf numeric(12,2) NOT NULL,
    valor_total_impostos numeric(10,2),
    observacoes_contribuinte text,
    informacoes_adicionais text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    gerada_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    criado_por bigint
);

CREATE SEQUENCE public.fin_nfe_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_nfe_id_seq OWNED BY public.fin_nfe.id;

CREATE TABLE public.fin_pagamentos (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    numero_pagamento character varying(30) NOT NULL,
    fatura_id bigint,
    cliente_id bigint NOT NULL,
    forma_pagamento_id bigint NOT NULL,
    valor_pago numeric(10,2) NOT NULL,
    valor_troco numeric(8,2) DEFAULT 0,
    data_pagamento timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_compensacao date,
    status character varying(30),
    numero_autorizacao character varying(100),
    numero_transacao character varying(100),
    bandeira_cartao character varying(50),
    ultimos_digitos_cartao character varying(4),
    taxa_administracao numeric(5,4),
    valor_liquido numeric(10,2),
    conta_bancaria_id bigint,
    comprovante_url character varying(500),
    observacoes text,
    processado_por bigint NOT NULL,
    data_processamento timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    versao integer DEFAULT 0 NOT NULL,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    condicao_pagamento_id bigint,
    ordem_servico_id bigint
);

CREATE SEQUENCE public.fin_pagamentos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_pagamentos_id_seq OWNED BY public.fin_pagamentos.id;

CREATE TABLE public.fin_parcelas_pagamento (
    id bigint NOT NULL,
    pagamento_id bigint NOT NULL,
    numero_parcela integer NOT NULL,
    valor_parcela numeric(10,2) NOT NULL,
    data_vencimento date NOT NULL,
    data_pagamento date,
    valor_pago numeric(10,2),
    juros_aplicados numeric(8,2) DEFAULT 0,
    multa_aplicada numeric(8,2) DEFAULT 0,
    desconto_aplicado numeric(8,2) DEFAULT 0,
    status character varying(30),
    forma_pagamento_id bigint,
    observacoes text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    criado_por bigint
);

CREATE SEQUENCE public.fin_parcelas_pagamento_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_parcelas_pagamento_id_seq OWNED BY public.fin_parcelas_pagamento.id;

CREATE TABLE public.fin_plano_contas (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    codigo character varying(20) NOT NULL,
    nome character varying(255) NOT NULL,
    conta_pai_id bigint,
    nivel integer NOT NULL,
    tipo_conta character varying(30),
    natureza_saldo character varying(20),
    aceita_lancamento boolean DEFAULT true,
    ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    tipo character varying(30) DEFAULT 'GERAL'::character varying NOT NULL,
    tipo_despesa character varying(20)
);

CREATE SEQUENCE public.fin_plano_contas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_plano_contas_id_seq OWNED BY public.fin_plano_contas.id;

CREATE TABLE public.fin_previsoes_pagamento (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    tipo_favorecido character varying(20) NOT NULL,
    fornecedor_id bigint,
    funcionario_id bigint,
    descricao character varying(255) NOT NULL,
    numero_documento character varying(80),
    plano_contas_id bigint NOT NULL,
    tipo_documento_id bigint NOT NULL,
    centro_custo_id bigint,
    conta_bancaria_id bigint,
    dia_pagamento smallint NOT NULL,
    valor numeric(12,2) NOT NULL,
    ativo boolean DEFAULT true NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT ck_fin_previsao_favorecido CHECK (((((tipo_favorecido)::text = 'FORNECEDOR'::text) AND (fornecedor_id IS NOT NULL) AND (funcionario_id IS NULL)) OR (((tipo_favorecido)::text = 'FUNCIONARIO'::text) AND (funcionario_id IS NOT NULL) AND (fornecedor_id IS NULL)))),
    CONSTRAINT fin_previsoes_pagamento_dia_pagamento_check CHECK (((dia_pagamento >= 1) AND (dia_pagamento <= 31))),
    CONSTRAINT fin_previsoes_pagamento_valor_check CHECK ((valor > (0)::numeric))
);

CREATE SEQUENCE public.fin_previsoes_pagamento_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_previsoes_pagamento_id_seq OWNED BY public.fin_previsoes_pagamento.id;

CREATE TABLE public.fin_recebimentos_titulos (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    conta_receber_id bigint NOT NULL,
    data_recebimento date NOT NULL,
    valor_recebido numeric(10,2) NOT NULL,
    valor_juros numeric(8,2) DEFAULT 0,
    valor_multa numeric(8,2) DEFAULT 0,
    valor_desconto numeric(8,2) DEFAULT 0,
    forma_pagamento_id bigint,
    conta_bancaria_id bigint,
    observacoes text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    versao integer DEFAULT 0
);

CREATE SEQUENCE public.fin_recebimentos_titulos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_recebimentos_titulos_id_seq OWNED BY public.fin_recebimentos_titulos.id;

CREATE TABLE public.fin_renegociacoes (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    titulo_original_id bigint NOT NULL,
    novo_titulo_id bigint NOT NULL,
    data_renegociacao date NOT NULL,
    motivo text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    versao integer DEFAULT 0
);

CREATE SEQUENCE public.fin_renegociacoes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_renegociacoes_id_seq OWNED BY public.fin_renegociacoes.id;

CREATE TABLE public.fin_tipo_documento_parcelas (
    id bigint NOT NULL,
    tipo_documento_id bigint NOT NULL,
    numero_parcelas integer NOT NULL,
    percentual numeric(7,4) NOT NULL,
    criado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT fin_tipo_documento_parcelas_numero_parcelas_check CHECK ((numero_parcelas > 0)),
    CONSTRAINT fin_tipo_documento_parcelas_percentual_check CHECK (((percentual > (0)::numeric) AND (percentual <= (100)::numeric)))
);

CREATE SEQUENCE public.fin_tipo_documento_parcelas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_tipo_documento_parcelas_id_seq OWNED BY public.fin_tipo_documento_parcelas.id;

CREATE TABLE public.fin_tipos_documento (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    sigla character varying(20) NOT NULL,
    descricao character varying(160) NOT NULL,
    gera_financeiro boolean DEFAULT false NOT NULL,
    credenciamento character varying(120),
    condicao_pagamento_fiscal_id bigint,
    documento_fiscal boolean DEFAULT false NOT NULL,
    liquidar_a_vista boolean DEFAULT false NOT NULL,
    aplicar_taxa_fixa boolean DEFAULT false NOT NULL,
    incluir_conta_bancaria boolean DEFAULT false NOT NULL,
    incluir_plano_contas boolean DEFAULT false NOT NULL,
    bloquear_exclusao_compra boolean DEFAULT false NOT NULL,
    ativo boolean DEFAULT true NOT NULL,
    criado_por bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL
);

CREATE SEQUENCE public.fin_tipos_documento_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fin_tipos_documento_id_seq OWNED BY public.fin_tipos_documento.id;

CREATE TABLE public.financeiro_lancamento_compra (
    id bigint NOT NULL,
    lancamento_id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    plano_contas_id bigint NOT NULL,
    centro_custo_id bigint,
    vencimento_primeira_parcela date NOT NULL,
    quantidade_parcelas integer NOT NULL,
    intervalo_dias integer DEFAULT 30 NOT NULL,
    criado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT financeiro_lancamento_compra_intervalo_dias_check CHECK ((intervalo_dias >= 0)),
    CONSTRAINT financeiro_lancamento_compra_quantidade_parcelas_check CHECK (((quantidade_parcelas >= 1) AND (quantidade_parcelas <= 120)))
);

CREATE SEQUENCE public.financeiro_lancamento_compra_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.financeiro_lancamento_compra_id_seq OWNED BY public.financeiro_lancamento_compra.id;

CREATE TABLE public.fornecedores (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    tipo_pessoa character varying(10),
    nome_fantasia character varying(255) NOT NULL,
    razao_social character varying(255),
    cpf character varying(14),
    cnpj character varying(18),
    inscricao_estadual character varying(20),
    inscricao_municipal character varying(20),
    email_principal character varying(255),
    telefone_principal character varying(20),
    celular_principal character varying(20),
    website character varying(255),
    nome_contato character varying(255),
    cargo_contato character varying(100),
    email_contato character varying(255),
    telefone_contato character varying(20),
    endereco_completo text,
    cep character varying(9),
    cidade character varying(100),
    estado character(2),
    prazo_pagamento_dias integer DEFAULT 30,
    limite_credito numeric(12,2),
    desconto_padrao numeric(5,2) DEFAULT 0,
    condicoes_especiais text,
    banco_nome character varying(100),
    banco_agencia character varying(10),
    banco_conta character varying(20),
    banco_pix character varying(255),
    classificacao character varying(20),
    observacoes text,
    ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0,
    transportadora boolean DEFAULT false NOT NULL,
    modalidade_transporte character varying(20),
    transportadora_ativa boolean DEFAULT false NOT NULL,
    logradouro character varying(255),
    numero character varying(30),
    bairro character varying(120),
    complemento character varying(255),
    plano_contas_id bigint,
    linha_pecas character varying(255),
    CONSTRAINT ck_fornecedores_modalidade_transporte CHECK (((modalidade_transporte IS NULL) OR ((modalidade_transporte)::text = ANY ((ARRAY['RODOVIARIO'::character varying, 'OUTROS'::character varying])::text[]))))
);

CREATE SEQUENCE public.fornecedores_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fornecedores_id_seq OWNED BY public.fornecedores.id;

CREATE SEQUENCE public.seq_fotos_servicos
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.fotos_servicos (
    id bigint DEFAULT nextval('public.seq_fotos_servicos'::regclass) NOT NULL,
    ordem_servico_id bigint,
    etapa_workflow_id bigint,
    diagnostico_id bigint,
    tipo_foto character varying(20),
    descricao character varying(255),
    arquivo_url character varying(500) NOT NULL,
    arquivo_nome character varying(255),
    arquivo_tamanho bigint,
    largura integer,
    altura integer,
    localizacao_gps character varying(50),
    data_foto timestamp without time zone,
    usuario_upload_id bigint,
    visivel_cliente boolean DEFAULT true,
    ordem_exibicao integer DEFAULT 0,
    observacoes text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    CONSTRAINT chk_fotos_servicos_tipo CHECK (((tipo_foto)::text = ANY ((ARRAY['ANTES'::character varying, 'DURANTE'::character varying, 'DEPOIS'::character varying, 'PROBLEMA'::character varying, 'SOLUCAO'::character varying, 'EVIDENCIA'::character varying, 'PROGRESSO'::character varying, 'OUTROS'::character varying])::text[])))
);

CREATE TABLE public.funcionarios (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    usuario_id bigint,
    matricula character varying(20) NOT NULL,
    nome_completo character varying(255) NOT NULL,
    cpf character varying(14),
    rg character varying(20),
    data_nascimento date,
    sexo character varying(1),
    escolaridade character varying(30),
    cargo_id bigint,
    departamento_id bigint,
    data_admissao date,
    data_demissao date,
    tipo_contrato character varying(20),
    salario_base numeric(10,2),
    vale_transporte numeric(8,2) DEFAULT 0,
    status character varying(20),
    motivo_inativacao text,
    pis_pasep character varying(15),
    carteira_trabalho character varying(20),
    foto_funcionario_url character varying(500),
    observacoes text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0,
    cep character varying(9),
    logradouro character varying(255),
    numero character varying(20),
    complemento character varying(100),
    bairro character varying(100),
    cidade character varying(100),
    estado character(2),
    registro_profissional character varying(80),
    tipo_profissional character varying(80),
    area_atuacao character varying(100),
    comissao_pecas numeric(7,2),
    comissao_servicos numeric(7,2),
    linhas_transporte character varying(255),
    perfil_profissional character varying(50),
    CONSTRAINT chk_funcionario_comissoes_referencia CHECK ((((comissao_pecas IS NULL) OR ((comissao_pecas >= (0)::numeric) AND (comissao_pecas <= (100)::numeric))) AND ((comissao_servicos IS NULL) OR ((comissao_servicos >= (0)::numeric) AND (comissao_servicos <= (100)::numeric))))),
    CONSTRAINT chk_funcionarios_escolaridade CHECK (((escolaridade)::text = ANY ((ARRAY['FUNDAMENTAL_INCOMPLETO'::character varying, 'FUNDAMENTAL_COMPLETO'::character varying, 'MEDIO_INCOMPLETO'::character varying, 'MEDIO_COMPLETO'::character varying, 'SUPERIOR_INCOMPLETO'::character varying, 'SUPERIOR_COMPLETO'::character varying, 'POS_GRADUACAO'::character varying, 'MESTRADO'::character varying, 'DOUTORADO'::character varying])::text[]))),
    CONSTRAINT chk_funcionarios_sexo CHECK (((sexo)::text = ANY ((ARRAY['M'::character varying, 'F'::character varying, 'O'::character varying])::text[]))),
    CONSTRAINT chk_funcionarios_status CHECK (((status)::text = ANY ((ARRAY['ATIVO'::character varying, 'INATIVO'::character varying, 'AFASTADO'::character varying, 'DEMITIDO'::character varying, 'APOSENTADO'::character varying])::text[]))),
    CONSTRAINT chk_funcionarios_tipo_contrato CHECK (((tipo_contrato)::text = ANY ((ARRAY['CLT'::character varying, 'ESTAGIARIO'::character varying, 'TERCEIRIZADO'::character varying, 'PJ'::character varying, 'TEMPORARIO'::character varying, 'FREELANCER'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_funcionarios_especialidades
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.funcionarios_especialidades (
    id bigint DEFAULT nextval('public.seq_funcionarios_especialidades'::regclass) NOT NULL,
    funcionario_id bigint NOT NULL,
    especialidade_id bigint NOT NULL,
    nivel_dominio character varying(20),
    data_certificacao date,
    numero_certificado character varying(100),
    entidade_certificadora character varying(255),
    data_validade_certificacao date,
    anexo_certificado_url character varying(500),
    experiencia_anos integer DEFAULT 0,
    observacoes text,
    ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    CONSTRAINT chk_func_espec_nivel CHECK (((nivel_dominio)::text = ANY ((ARRAY['BASICO'::character varying, 'INTERMEDIARIO'::character varying, 'AVANCADO'::character varying, 'ESPECIALISTA'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_gar_garantias_id
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.gar_garantias (
    id bigint DEFAULT nextval('public.seq_gar_garantias_id'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    numero_garantia character varying(30) NOT NULL,
    tipo_garantia_id bigint NOT NULL,
    ordem_servico_id bigint NOT NULL,
    cliente_id bigint NOT NULL,
    veiculo_id bigint NOT NULL,
    data_inicio date NOT NULL,
    data_fim date NOT NULL,
    dias_garantia integer NOT NULL,
    status character varying(30) NOT NULL,
    valor_original_servico numeric(10,2) NOT NULL,
    valor_cobertura_garantia numeric(10,2) NOT NULL,
    kilometragem_inicio integer,
    kilometragem_limite integer,
    condicoes_especiais text,
    observacoes text,
    certificado_url character varying(500),
    qr_code_verificacao text,
    transferida_para_cliente_id bigint,
    data_transferencia timestamp without time zone,
    motivo_transferencia text,
    renovada_de_garantia_id bigint,
    data_renovacao timestamp without time zone,
    cancelada_por bigint,
    data_cancelamento timestamp without time zone,
    motivo_cancelamento text,
    total_acionamentos integer DEFAULT 0,
    valor_total_acionamentos numeric(10,2) DEFAULT 0,
    data_ultimo_acionamento timestamp without time zone,
    alerta_vencimento_enviado boolean DEFAULT false,
    data_alerta_vencimento timestamp without time zone,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    emitida_por bigint,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT chk_data_fim CHECK ((data_fim >= data_inicio)),
    CONSTRAINT chk_dias_garantia CHECK ((dias_garantia > 0)),
    CONSTRAINT chk_status_garantia CHECK (((status)::text = ANY ((ARRAY['ATIVA'::character varying, 'EXPIRADA'::character varying, 'CANCELADA'::character varying, 'SUSPENSA'::character varying, 'UTILIZADA'::character varying])::text[]))),
    CONSTRAINT chk_valor_cobertura CHECK ((valor_cobertura_garantia <= valor_original_servico))
);

CREATE SEQUENCE public.seq_gar_itens_garantia_id
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.gar_itens_garantia (
    id bigint DEFAULT nextval('public.seq_gar_itens_garantia_id'::regclass) NOT NULL,
    garantia_id bigint NOT NULL,
    tipo_item character varying(30) NOT NULL,
    servico_id bigint,
    produto_id bigint,
    descricao_item text NOT NULL,
    quantidade_original numeric(10,2) NOT NULL,
    valor_unitario_original numeric(10,4) NOT NULL,
    valor_total_original numeric(10,2) NOT NULL,
    percentual_cobertura numeric(5,2) DEFAULT 100.00,
    valor_cobertura numeric(10,2) NOT NULL,
    condicoes_especificas text,
    defeito_coberto text,
    defeito_nao_coberto text,
    prazo_acionamento_dias integer,
    quantidade_utilizada numeric(10,2) DEFAULT 0,
    valor_utilizado numeric(10,2) DEFAULT 0,
    saldo_disponivel numeric(10,2),
    observacoes text,
    ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT chk_percentual_cobertura_item CHECK (((percentual_cobertura >= (0)::numeric) AND (percentual_cobertura <= (100)::numeric))),
    CONSTRAINT chk_quantidade_original CHECK ((quantidade_original > (0)::numeric)),
    CONSTRAINT chk_quantidade_utilizada CHECK (((quantidade_utilizada >= (0)::numeric) AND (quantidade_utilizada <= quantidade_original))),
    CONSTRAINT chk_tipo_item CHECK (((tipo_item)::text = ANY ((ARRAY['SERVICO'::character varying, 'PRODUTO'::character varying, 'MAO_OBRA'::character varying])::text[]))),
    CONSTRAINT chk_valor_unitario CHECK ((valor_unitario_original >= (0)::numeric))
);

CREATE SEQUENCE public.seq_gar_reclamacoes_garantia_id
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.gar_reclamacoes_garantia (
    id bigint DEFAULT nextval('public.seq_gar_reclamacoes_garantia_id'::regclass) NOT NULL,
    garantia_id bigint NOT NULL,
    numero_reclamacao character varying(30) NOT NULL,
    data_abertura timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    tipo_reclamacao character varying(30) NOT NULL,
    problema_relatado text NOT NULL,
    sintomas_observados text,
    condicoes_uso text,
    kilometragem_atual integer,
    tempo_uso_desde_servico integer,
    evidencias_fornecidas text,
    fotos_problema text,
    videos_problema text,
    documentos_anexos text,
    prioridade character varying(30) NOT NULL,
    canal_abertura character varying(30) NOT NULL,
    cliente_solicitante character varying(255),
    contato_solicitante character varying(255),
    endereco_atendimento text,
    data_agendamento_analise timestamp without time zone,
    tecnico_responsavel_id bigint,
    data_inicio_analise timestamp without time zone,
    data_fim_analise timestamp without time zone,
    tempo_analise_horas integer,
    diagnostico_tecnico text,
    causa_identificada text,
    procedimento_realizado text,
    aprovada boolean,
    motivo_reprovacao text,
    valor_aprovado numeric(10,2),
    itens_substituidos text,
    servicos_refeitos text,
    custos_adicionais numeric(8,2) DEFAULT 0,
    justificativa_custos text,
    satisfacao_cliente integer,
    comentario_satisfacao text,
    status character varying(30) NOT NULL,
    data_resolucao timestamp without time zone,
    observacoes_internas text,
    aberta_por bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    nome_tecnico_responsavel character varying(255),
    CONSTRAINT chk_canal_abertura CHECK (((canal_abertura)::text = ANY ((ARRAY['PRESENCIAL'::character varying, 'TELEFONE'::character varying, 'WHATSAPP'::character varying, 'EMAIL'::character varying, 'SITE'::character varying, 'APP'::character varying])::text[]))),
    CONSTRAINT chk_prioridade CHECK (((prioridade)::text = ANY ((ARRAY['BAIXA'::character varying, 'MEDIA'::character varying, 'ALTA'::character varying, 'URGENTE'::character varying])::text[]))),
    CONSTRAINT chk_satisfacao_cliente CHECK (((satisfacao_cliente IS NULL) OR ((satisfacao_cliente >= 1) AND (satisfacao_cliente <= 5)))),
    CONSTRAINT chk_status_reclamacao CHECK (((status)::text = ANY ((ARRAY['ABERTA'::character varying, 'EM_ANALISE'::character varying, 'APROVADA'::character varying, 'REPROVADA'::character varying, 'EM_EXECUCAO'::character varying, 'CONCLUIDA'::character varying, 'CANCELADA'::character varying])::text[]))),
    CONSTRAINT chk_tipo_reclamacao CHECK (((tipo_reclamacao)::text = ANY ((ARRAY['DEFEITO'::character varying, 'MAU_FUNCIONAMENTO'::character varying, 'QUEBRA'::character varying, 'DESGASTE_PREMATURO'::character varying, 'OUTROS'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_gar_resolucoes_garantia_id
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.gar_resolucoes_garantia (
    id bigint DEFAULT nextval('public.seq_gar_resolucoes_garantia_id'::regclass) NOT NULL,
    reclamacao_id bigint NOT NULL,
    tipo_resolucao character varying(30) NOT NULL,
    descricao_resolucao text NOT NULL,
    servicos_executados text,
    produtos_fornecidos text,
    valor_servicos numeric(10,2) DEFAULT 0,
    valor_produtos numeric(8,2) DEFAULT 0,
    valor_total_resolucao numeric(10,2) DEFAULT 0,
    valor_cobrado_cliente numeric(8,2) DEFAULT 0,
    desconto_concedido numeric(8,2) DEFAULT 0,
    justificativa_cobranca text,
    nova_garantia_gerada boolean DEFAULT false,
    nova_garantia_id bigint,
    prazo_nova_garantia_dias integer,
    data_inicio_execucao timestamp without time zone,
    data_conclusao timestamp without time zone,
    tempo_resolucao_horas integer,
    funcionario_executor_id bigint,
    equipe_execucao text,
    qualidade_resolucao character varying(30),
    cliente_satisfeito boolean,
    observacoes_execucao text,
    fotos_apos_resolucao text,
    documentos_comprobatorios text,
    aprovada_gerencia boolean DEFAULT false,
    aprovada_por bigint,
    data_aprovacao timestamp without time zone,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    nome_funcionario_executor character varying(255),
    CONSTRAINT chk_qualidade_resolucao CHECK (((qualidade_resolucao IS NULL) OR ((qualidade_resolucao)::text = ANY ((ARRAY['EXCELENTE'::character varying, 'BOA'::character varying, 'REGULAR'::character varying, 'RUIM'::character varying])::text[])))),
    CONSTRAINT chk_tipo_resolucao CHECK (((tipo_resolucao)::text = ANY ((ARRAY['REPARO'::character varying, 'TROCA'::character varying, 'REEMBOLSO'::character varying, 'DESCONTO'::character varying, 'RETRABALHO'::character varying, 'SEM_ACAO'::character varying])::text[]))),
    CONSTRAINT chk_valor_total CHECK ((valor_total_resolucao = (valor_servicos + valor_produtos)))
);

CREATE SEQUENCE public.seq_gar_tipos_garantia_id
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.gar_tipos_garantia (
    id bigint DEFAULT nextval('public.seq_gar_tipos_garantia_id'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    nome character varying(100) NOT NULL,
    descricao text,
    prazo_dias integer NOT NULL,
    tipo_cobertura character varying(30) NOT NULL,
    percentual_cobertura numeric(5,2) DEFAULT 100.00,
    valor_maximo_cobertura numeric(10,2),
    condicoes_aplicacao text,
    restricoes text,
    documentacao_necessaria text,
    processo_acionamento text,
    sla_atendimento_horas integer DEFAULT 24,
    transferivel boolean DEFAULT false,
    renovavel boolean DEFAULT false,
    custos_adicionais text,
    exclusoes text,
    ativo boolean DEFAULT true,
    padrao_servicos boolean DEFAULT false,
    padrao_produtos boolean DEFAULT false,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT chk_percentual_cobertura CHECK (((percentual_cobertura >= (0)::numeric) AND (percentual_cobertura <= (100)::numeric))),
    CONSTRAINT chk_prazo_dias CHECK ((prazo_dias > 0)),
    CONSTRAINT chk_tipo_cobertura CHECK (((tipo_cobertura)::text = ANY ((ARRAY['TOTAL'::character varying, 'PARCIAL'::character varying, 'MAO_OBRA'::character varying, 'PECAS'::character varying, 'AMBOS'::character varying])::text[])))
);

CREATE TABLE public.grupos_pecas (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    descricao character varying(200) NOT NULL,
    area_id bigint NOT NULL,
    ativo boolean DEFAULT true NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT ck_grupos_pecas_descricao CHECK ((length(TRIM(BOTH FROM descricao)) > 0))
);

CREATE SEQUENCE public.grupos_pecas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.grupos_pecas_id_seq OWNED BY public.grupos_pecas.id;

CREATE TABLE public.grupos_usuarios (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    descricao character varying(120) NOT NULL,
    sistema boolean DEFAULT false NOT NULL,
    ativo boolean DEFAULT true NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    cliente_exportar character(1) DEFAULT 'N'::bpchar NOT NULL,
    forn_ver_itens character(1) DEFAULT 'N'::bpchar NOT NULL,
    os_imp_interno character(1) DEFAULT 'N'::bpchar NOT NULL,
    geral_agendamento_editar character(1) DEFAULT 'N'::bpchar NOT NULL,
    os_alt_situacao character(1) DEFAULT 'N'::bpchar NOT NULL,
    os_alt_status character(1) DEFAULT 'N'::bpchar NOT NULL,
    os_status_entregue character(1) DEFAULT 'N'::bpchar NOT NULL,
    pdv_gerar_nfce character(1) DEFAULT 'N'::bpchar NOT NULL,
    veiculo_exportar character(1) DEFAULT 'N'::bpchar NOT NULL,
    rel_contas character(1) DEFAULT 'N'::bpchar NOT NULL,
    fin_vis_rel_comissoes character(1) DEFAULT 'N'::bpchar NOT NULL,
    os_comentarios_outros character(1) DEFAULT 'N'::bpchar NOT NULL,
    geral_calendario character(1) DEFAULT 'N'::bpchar NOT NULL,
    mod_cpf_pesquisar character(1) DEFAULT 'N'::bpchar NOT NULL,
    alerta_adc_credito character(1) DEFAULT 'N'::bpchar NOT NULL,
    ps_alt_estoque character(1) DEFAULT 'N'::bpchar NOT NULL,
    pdv_alt_valor character(1) DEFAULT 'N'::bpchar NOT NULL,
    os_env_fotos character(1) DEFAULT 'N'::bpchar NOT NULL,
    geral_config_sistema character(1) DEFAULT 'N'::bpchar NOT NULL,
    fin_listar_contas character(1) DEFAULT 'N'::bpchar NOT NULL,
    forn_alt_status character(1) DEFAULT 'N'::bpchar NOT NULL,
    os_vis_itens_livres character(1) DEFAULT 'N'::bpchar NOT NULL,
    forn_edit_pedidos character(1) DEFAULT 'N'::bpchar NOT NULL,
    pdv_gerar_nfe character(1) DEFAULT 'N'::bpchar NOT NULL,
    fin_edit_conta character(1) DEFAULT 'N'::bpchar NOT NULL,
    os_editar character(1) DEFAULT 'N'::bpchar NOT NULL,
    cliente_excluir character(1) DEFAULT 'N'::bpchar NOT NULL,
    geral_agendamento_visualizar character(1) DEFAULT 'N'::bpchar NOT NULL,
    mod_cpf_ativar character(1) DEFAULT 'N'::bpchar NOT NULL,
    ps_exc_serv character(1) DEFAULT 'N'::bpchar NOT NULL,
    os_edit_checklist character(1) DEFAULT 'N'::bpchar NOT NULL,
    geral_meu_calendario character(1) DEFAULT 'N'::bpchar NOT NULL,
    forn_listar_pedidos character(1) DEFAULT 'N'::bpchar NOT NULL,
    pdv_listar_vendas character(1) DEFAULT 'N'::bpchar NOT NULL,
    fin_exp_vendas character(1) DEFAULT 'N'::bpchar NOT NULL,
    os_comissao character(1) DEFAULT 'N'::bpchar NOT NULL,
    cliente_editar character(1) DEFAULT 'N'::bpchar NOT NULL,
    geral_faturas character(1) DEFAULT 'N'::bpchar NOT NULL,
    os_alt_funcionario character(1) DEFAULT 'N'::bpchar NOT NULL,
    geral_config_site character(1) DEFAULT 'N'::bpchar NOT NULL,
    forn_exc_pedidos character(1) DEFAULT 'N'::bpchar NOT NULL,
    pdv_alt_func_resp character(1) DEFAULT 'N'::bpchar NOT NULL,
    alerta_criar_email character(1) DEFAULT 'N'::bpchar NOT NULL,
    veiculo_excluir character(1) DEFAULT 'N'::bpchar NOT NULL,
    os_adc_checklist character(1) DEFAULT 'N'::bpchar NOT NULL,
    rel_uso_sistema character(1) DEFAULT 'N'::bpchar NOT NULL,
    fin_fechamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    os_inc_itens character(1) DEFAULT 'N'::bpchar NOT NULL,
    forn_inc_pedidos character(1) DEFAULT 'N'::bpchar NOT NULL,
    rel_questionarios character(1) DEFAULT 'N'::bpchar NOT NULL,
    rel_vendas character(1) DEFAULT 'N'::bpchar NOT NULL,
    fin_desf_pagamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    mod_veiculo_ativar character(1) DEFAULT 'N'::bpchar NOT NULL,
    rel_estoque character(1) DEFAULT 'N'::bpchar NOT NULL,
    os_incluir character(1) DEFAULT 'N'::bpchar NOT NULL,
    os_vis_checklist character(1) DEFAULT 'N'::bpchar NOT NULL,
    os_comentarios character(1) DEFAULT 'N'::bpchar NOT NULL,
    ps_inc_serv character(1) DEFAULT 'N'::bpchar NOT NULL,
    alerta_criar_sms character(1) DEFAULT 'N'::bpchar NOT NULL,
    veiculo_criar character(1) DEFAULT 'N'::bpchar NOT NULL,
    rel_fluxo_caixa character(1) DEFAULT 'N'::bpchar NOT NULL,
    alerta_excluir_email character(1) DEFAULT 'N'::bpchar NOT NULL,
    pdv_gerar_cupom character(1) DEFAULT 'N'::bpchar NOT NULL,
    ps_inc_prod character(1) DEFAULT 'N'::bpchar NOT NULL,
    ps_listar_serv character(1) DEFAULT 'N'::bpchar NOT NULL,
    os_exp_csv character(1) DEFAULT 'N'::bpchar NOT NULL,
    geral_usuario character(1) DEFAULT 'N'::bpchar NOT NULL,
    os_vis_solicitacoes character(1) DEFAULT 'N'::bpchar NOT NULL,
    ps_exc_prod character(1) DEFAULT 'N'::bpchar NOT NULL,
    geral_orcamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    forn_imprimir character(1) DEFAULT 'N'::bpchar NOT NULL,
    ps_listar_prod character(1) DEFAULT 'N'::bpchar NOT NULL,
    alerta_excluir_sms character(1) DEFAULT 'N'::bpchar NOT NULL,
    fin_exc_contas character(1) DEFAULT 'N'::bpchar NOT NULL,
    os_neg_pagamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    fin_inc_nfe_compra character(1) DEFAULT 'N'::bpchar NOT NULL,
    os_excluir character(1) DEFAULT 'N'::bpchar NOT NULL,
    ps_calc_custo character(1) DEFAULT 'N'::bpchar NOT NULL,
    geral_config_checklist character(1) DEFAULT 'N'::bpchar NOT NULL,
    os_env_questionarios character(1) DEFAULT 'N'::bpchar NOT NULL,
    os_imp_cliente character(1) DEFAULT 'N'::bpchar NOT NULL,
    rel_graficos character(1) DEFAULT 'N'::bpchar NOT NULL,
    pdv_exc_vendas character(1) DEFAULT 'N'::bpchar NOT NULL,
    fin_vis_caixa character(1) DEFAULT 'N'::bpchar NOT NULL,
    ps_edit_prod character(1) DEFAULT 'N'::bpchar NOT NULL,
    pdv_realizar_vendas character(1) DEFAULT 'N'::bpchar NOT NULL,
    fin_fazer_transf character(1) DEFAULT 'N'::bpchar NOT NULL,
    alerta_editar_sms character(1) DEFAULT 'N'::bpchar NOT NULL,
    fin_inc_contas character(1) DEFAULT 'N'::bpchar NOT NULL,
    rel_estoque_sem_valor character(1) DEFAULT 'N'::bpchar NOT NULL,
    alerta_editar_email character(1) DEFAULT 'N'::bpchar NOT NULL,
    fin_exc_comissoes character(1) DEFAULT 'N'::bpchar NOT NULL,
    ps_ver_custo character(1) DEFAULT 'N'::bpchar NOT NULL,
    os_imp_acompanhamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    fin_inc_contas_comissao character(1) DEFAULT 'N'::bpchar NOT NULL,
    veiculo_editar character(1) DEFAULT 'N'::bpchar NOT NULL,
    os_exc_solicitacoes character(1) DEFAULT 'N'::bpchar NOT NULL,
    forn_inc_itens character(1) DEFAULT 'N'::bpchar NOT NULL,
    os_alt_localizacao character(1) DEFAULT 'N'::bpchar NOT NULL,
    ps_edit_serv character(1) DEFAULT 'N'::bpchar NOT NULL,
    ps_exp_serv character(1) DEFAULT 'N'::bpchar NOT NULL,
    cliente_criar character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_ler_predefinicao_tributaria character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_visualizar_nota_fiscal character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_inutilizar_faixa_numeracao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_manifestacao_destinatario character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_adicionar_sped_fiscal character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_gerenciar_sintegra character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_criar_relacionamento_cfop_entrada_x_saida character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_cancelar_nota_fiscal character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_editar_nota_fiscal character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_atualizar_predefinicao_tributaria character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_visualizar_valor_total_nota_listagem_notas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_excluir_relacionamento_cfop_entrada_ou_saida character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_relatorio_nota_fiscal character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_fiscal character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_excluir_sped_fiscal character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_criar_predefinicao_tributaria character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_visualizar_sped_fiscal character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_imprimir_nota_fiscal character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_gerar_sped_fiscal character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_relacao_cfop_entrada_x_saida character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_baixar_xml character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_alterar_ncm character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_visualizar_transportadora character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_adicionar_nota_fiscal character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_criar_transportadora character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_excluir_predefinicao_tributaria character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_excluir_item_nota_fiscal character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_excluir_transportadora character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_atualizar_transportadora character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_editar_sped_fiscal character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_excluir_nota_fiscal character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_nota_fiscal character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_transmitir_nota_fiscal character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_nota_fiscal_sped_fiscal character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_subarea_editar_subareas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_subarea_relatorios_subareas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_subarea_excluir_subareas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_subarea_adicionar_subareas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_subarea_cadastro_subareas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_subarea_visualizar_subareas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cliente_relatorios_clientes character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cliente_editar_clientes character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cliente_excluir_veiculo character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cliente_visualizar_veiculo character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cliente_criar_veiculo character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cliente_excluir_clientes character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cliente_visualizar_atestado_gnv character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cliente_ativar_inativar_cliente character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cliente_cancelar_atestado_gnv character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cliente_visualizar_agendamentos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cliente_editar_veiculo character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cliente_cadastro_clientes character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cliente_visualizar_clientes character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cliente_adicionar_clientes character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cliente_criar_e_emitir_atestado_gnv character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_compra_editar_compras character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_compra_devolucao_compra character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_compra_autorizar_compras character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_compra_relatorios_compras character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_compra_visualizar_compras character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_compra_movimentacao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_compra_partslink24 character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_compra_editar_item_compra character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_compra_gerar_financeiro_compras character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_compra_adicionar_compras character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_compra_adicionar_item_compra character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_compra_excluir_item_compra character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_compra_excluir_compras character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_compra_enviar_pedido_compra_por_email character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_compra_agrupamento_compras character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_compra_adicionar_formas_pagamento_compra character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_compra_visualizar_agrupamentos_compra character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_compra_informar_preco_venda_item_compra character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_compra_cancelar_compras character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_compra_importacao_xml_compras character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_compra_imprimir_pedido_compra character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_compra_movimentacao_compra character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_lista_verificacao_expressa_criar_veiculos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_lista_verificacao_expressa_visualizar_personalizado character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_lista_verificacao_expressa_visualizar_veiculos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_lista_verificacao_expressa_criar_personalizado character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_sped_fiscal_editar_configuracao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_sped_fiscal_visualizar_configuracao_sped character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_sped_fiscal_visualizar_documentos_sped character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_sped_fiscal_excluir_para character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_sped_fiscal_adicionar_documento_sped character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_sped_fiscal_consultar_relatorio_apuracao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_sped_fiscal_editar_documento_sped character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_sped_fiscal_criar_para character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_sped_fiscal_baixar_arquivo_gerado character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_sped_fiscal_consultar_apuracao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_sped_fiscal_importar_xmls_compras character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_sped_fiscal_importar_xmls_notas_fiscais character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_sped_fiscal_adicionar_configuracao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_sped_fiscal_geracao_arquivo character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_sped_fiscal_remover_xmls_compras character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_sped_fiscal_iniciar_apuracao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_sped_fiscal_excluir_documento_sped character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_sped_fiscal_remover_xmls_notas_fiscais character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_sped_fiscal_editar_para character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_sped_fiscal_consultar_arquivo_gerado character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_sped_fiscal_visualizar_para character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_centro_custo_visualizar_centro_custo character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_centro_custo_editar_centro_custo character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_centro_custo_cadastro_centro_custo character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_centro_custo_excluir_centro_custo character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_centro_custo_adicionar_centro_custo character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cupom_fiscal_visualizar_detalhe_cupom_fiscal character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cupom_fiscal_enviar_baixar_arquivo_sat character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cupom_fiscal_gerar_cupom_fiscal_pelo_orcamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cupom_fiscal_editar_dados_cupom_fiscal character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cupom_fiscal_remover_cupom_fiscal character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cupom_fiscal_emitir_cupom_fiscal character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cupom_fiscal_configurar_cupom_fiscal character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cupom_fiscal_imprimir_cupom_fiscal character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cupom_fiscal_cancelar_cupom_fiscal character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cupom_fiscal_visualizar_listagem_cupom_fiscal character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_atividades_remover_propria_observacao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_atividades_finalizar_servico character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_atividades_visualizar_historico_atividade character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_atividades_gerenciar_tempo_servico character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_atividades_movimentar_cartao_tela_acompanhamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_atividades_editar_atividade character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_atividades_editar_propria_observacao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_atividades_adicionar_observacao_atividade character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_atividades_remover_observacao_qualquer_usuario character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_atividades_adicionar_servico_atividade character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_atividades_editar_servico_atividade character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_atividades_visualizar_detalhe_atividade character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cotacao_visualizar_cotacoes character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cotacao_enviar_cotacao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cotacao_cancelar_cotacao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cotacao_cotacoes character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cotacao_editar_cotacao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cotacao_adicionar_cotacao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cotacao_excluir_cotacao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_cotacao_solicitar_compra character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_pagar_agrupamento_contas_pagar character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_pagar_liquidar_estornar_data_posterior character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_pagar_adicionar_contas_pagar character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_pagar_lancamento_contas_pagar character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_pagar_previsao_contas_pagar character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_pagar_visualizar_contas_pagar character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_pagar_financeiro character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_pagar_excluir_previsao_contas_pagar character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_pagar_editar_previsao_contas_pagar character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_pagar_liquidar_parcela_contas_pagar character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_pagar_estornar_parcela_pagar character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_pagar_gerar_contas_pagar character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_pagar_agrupar_contas_pagar character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_pagar_excluir_parcela_pagar character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_pagar_liquidar_estornar_data_anterior character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_pagar_editar_contas_pagar character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_pagar_editar_data_liquidacao_parcela_contas_pagar character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_pagar_adicionar_previsao_contas_pagar character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_pagar_visualizar_previsao_contas_pagar character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_visualizar_lista_verificacao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_permitir_adicionar_item_tipo_servico_orcamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_preencher_campo_km_saida_os_autorizada character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_gerar_financeiro character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_vender_item_abaixo_margem_lucro character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_dar_desconto_para_servicos_terceirizados character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_salvar_item_sem_informar_fornecedor character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_incluir_pecas_fornecidas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_salvar_item_sem_informar_funcionario character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_imprimir_relatorio_custo_s character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_ultracar_vision character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_comissao_acima_percentual_funcionario character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_adicionar_kits character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_restaurar_itens character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_alterar_valor_venda_servico character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_fechar_orcamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_fechar_os_servico_terceiro_sem_compra character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_orcamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_editar_data_fechamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_enviar_orcamento_por_e_mail character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_visualizar_custo_hora_relatorio_admin character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_visualizar_termos_personalizados character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_alterar_preco_custo_item_orcamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_visualizar_informacoes_item character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_permitir_data_saida_prevista_vazia character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_lancar_comissao_para_servico_terceiros character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_selecionar_outro_funcionario_orcamentista character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_visualizar_total_base_total_comissao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_autorizar_orcamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_imprimir_relatorio_administrativo character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_lancar_comissao_para_peca_fornecida character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_alterar_quantidade_item_adicionado character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_editar_data_entrada character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_salvar_item_sem_informar_custo character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_permitir_adicionar_item_tipo_peca_orcamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_editar_campos_corretor_e_contato_corretor character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_imprimir_orcamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_adicionar_funcionario_campo_comissao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_bloquear_alterar_incluir_franquia_os_fechada character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_alterar_valor_item_os_diferente_ab character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_visualizar_acompanhamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_alterar_valor_base_comissao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_reabrir_orcamento_fechado character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_alterar_valor_venda_peca character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_alterar_custo_item_os_diferente_ab character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_comissao_base_acima_valor_liquido_item character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_fechar_orcamento_pecas_sem_comissao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_visualizar_orcamentos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_desconto_acima_percentual_peca character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_adicionar_item_orcamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_reabrir_orcamento_cancelado character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_visualizar_cliente_lista_verificacao_impressa character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_visualizar_valores_acompanhamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_alterar_tipo_orcamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_importar_orcamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_desconto_acima_percentual_empresa character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_excluir_item_orcamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_lancar_valor_venda_abaixo_margem_minima character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_cancelar_orcamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_incluir_peca_servico_digitado character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_permitir_venda_abaixo_valor_custo character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_editar_item_os_aberta character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_adicionar_complemento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_alterar_desconto_item_os_diferente_ab character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_adicionar_orcamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_imprimir_mapa_cotacao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_editar_item_orcamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_alterar_quantidade_item_os_diferente_ab character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_consulta_comissoes_e_pagamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_lancar_comissao_para_s_fechada character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_fechar_orcamento_servicos_sem_comissao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_editar_orcamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_efetuar_venda_acima_limite_credito character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_imprimir_lista_verificacao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_gerar_nota_para_orcamentos_autorizados character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_alterar_valor_desconto_item character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_visualizar_indicadores_orcamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_editar_item_os_autorizada character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_imprimir_relatorio_para_oficina character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_alterar_descricao_item character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_permitir_gerenciar_orcamentos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_permitir_acesso_historico_s character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_editar_orcamento_s_outro_orcamentista character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_visualizar_preco_custo_peca character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_orcamento_permitir_fechar_os_com_peca_digitada character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_matriz_configuracoes character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_matriz_adicionar_usuario_grupo character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_matriz_atualizar_configuracao_cliente character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_matriz_excluir_grupo_usuario character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_matriz_gerenciar_grupos_usuario character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_matriz_gerenciar_permissoes_grupo character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_matriz_adicionar_configuracao_cliente character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_matriz_grupos_usuarios character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_matriz_visualizar_configuracao_cliente character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_matriz_adicionar_grupos_usuarios character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_matriz_excluir_usuario_grupo character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_matriz_visualizar_grupos_usuarios character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_diario_permissao_para_restaurar_atividade character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_diario_criar_situacao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_diario_ordenar_situacao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_diario_editar_situacao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_diario_remover_situacao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_diario_fechar_diario character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_diario_permissao_para_excluir_atividade character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_diario_movimentar_cartao_tela_patio character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_diario_editar_diario character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_diario_visualizar_tela_patio character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_diario_criar_diario character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_funcionario_habilitar_acesso_funcionario_gestao_patio character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_funcionario_relatorios_funcionarios character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_funcionario_visualizar_funcionarios character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_funcionario_permitir_editar_epi_vinculado_funcionario character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_funcionario_cadastro_funcionarios character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_funcionario_excluir_funcionarios character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_funcionario_adicionar_funcionarios character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_funcionario_editar_funcionarios character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_funcionario_permitir_criar_epi_vinculado_funcionario character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_funcionario_permitir_remover_epi_vinculado_funcionario character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_funcionario_reajustar_salario character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_funcionario_permitir_visualizar_epi_vinculado_funcionario character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_funcionario_cadastro_epis_vinculados_funcionarios character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_pagamento_editar_condicoes_pagamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_pagamento_excluir_condicoes_pagamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_pagamento_adicionar_condicoes_pagamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_pagamento_cadastro_condicoes_pagamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_pagamento_visualizar_condicoes_pagamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_fabricante_relatorios_fabricantes character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_fabricante_visualizar_fabricantes character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_fabricante_ativar_desativar_fabricantes character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_fornecedor_importar_fornecedores character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_fornecedor_relatorios_fornecedores character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_fornecedor_ativar_desativar_fornecedor character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_fornecedor_visualizar_fornecedores character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_fornecedor_cadastro_fornecedores character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_fornecedor_editar_fornecedores character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_fornecedor_excluir_fornecedores character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_fornecedor_adicionar_fornecedores character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_opcao_envio_criar_opcoes_envio character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_opcao_envio_visualizar_opcoes_envio character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_opcao_envio_atualizar_opcoes_envio character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_opcao_envio_remover_opcoes_envio character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_plano_contas_excluir_planos_contas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_plano_contas_cadastro_planos_conta character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_plano_contas_adicionar_planos_contas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_plano_contas_visualizar_restricao_financeiro character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_plano_contas_visualizar_planos_contas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_plano_contas_relatorios_planos_contas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_plano_contas_editar_planos_contas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_stone_criar_maquininha character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_stone_gerenciamento_stone character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_stone_criacao_pedido character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_stone_editar_maquininha character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_stone_remover_maquininha character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_area_cliente_acesso_area_cliente character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_acompanhamento_editar_status character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_acompanhamento_remover_status character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_acompanhamento_criar_status character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_acompanhamento_visualizar_tela_acompanhamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_acompanhamento_ordenar_status character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_acompanhamento_criar_atividade character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_empresa_excluir_empresas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_empresa_editar_disponibilidade_empresa character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_empresa_cadastro_empresas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_empresa_editar_empresas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_empresa_visualizar_periodos_limitacao_recursos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_empresa_adicionar_empresas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_empresa_visualizar_empresas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_empresa_remover_disponibilidade_empresa character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_empresa_visualizar_boletos_gerados character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_empresa_atualizar_termos_personalizados character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_empresa_criar_termos_personalizados character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_empresa_cadastro character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_empresa_criar_disponibilidade_empresa character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_empresa_remover_periodos_limitacao_recursos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_empresa_visualizar_disponibilidade_empresa character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_empresa_criar_periodos_limitacao_recursos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_empresa_excluir_termos_personalizados character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_usuario_usuarios character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_usuario_vinculacao_conta_amazon character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_usuario_editar_usuarios character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_usuario_visualizar_usuarios character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_usuario_editar_configuracoes_sistema character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_usuario_configuracoes_sistema character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_usuario_adicionar_usuarios character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_usuario_excluir_usuarios character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_ncm_excluir_ncms character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_ncm_cadastro_ncm character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_ncm_relatorio_ncms character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_ncm_visualizar_ncms character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_ncm_editar_ncms character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_ncm_adicionar_ncms character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_tipo_documento_excluir_tipos_documentos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_tipo_documento_adicionar_tipos_documentos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_tipo_documento_cadastro_tipos_documentos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_tipo_documento_relatorios_tipos_documentos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_tipo_documento_editar_tipos_documentos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_tipo_documento_visualizar_tipos_documentos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_tag_e_mail_remover_tags_email character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_tag_e_mail_atualizar_tags_email character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_tag_e_mail_criar_tags_email character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_tag_e_mail_visualizar_tags_email character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_pecas_visualizar_estoques character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_pecas_visualizar_precos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_pecas_visualizar_ultimas_compras character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_pecas_consulta_pecas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_pecas_visualizar_custos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_pecas_consultar_pecas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_pecas_visualizar_consulta_pecas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_area_cadastro_areas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_area_adicionar_areas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_area_visualizar_areas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_area_excluir_areas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_area_editar_areas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_area_relatorios_areas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_conta_bancaria_visualizar_banco character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_conta_bancaria_visualizar_contas_bancarias character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_conta_bancaria_excluir_contas_bancarias character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_conta_bancaria_editar_contas_bancarias character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_conta_bancaria_cadastro_contas_bancarias character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_conta_bancaria_adicionar_contas_bancarias character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_epi_epi character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_epi_editar_epi character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_epi_criar_epi character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_epi_visualizar_epi character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_epi_remover_epi character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_relatorio_visualizar_relatorio_dre character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_relatorio_visualizar_relatorios_gerenciais character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_relatorio_visualizar_relatorios character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_relatorio_visualizar_relatorios_orcamentos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_relatorio_visualizar_relatorios_produtivo character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_relatorio_visualizar_relatorios_venda_direta character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_relatorio_relatorios character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_relatorio_visualizar_relatorio_boletos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_relatorio_visualizar_relatorio_proximas_revisoes character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_relatorio_visualizar_relatorios_contas_pagar character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_relatorio_visualizar_relatorio_curva_abc character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_relatorio_visualizar_relatorios_contas_receber character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_relatorio_imprimir_relatorio_com_valores character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_relatorio_visualizar_relatorios_balancete character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_relatorio_visualizar_relatorios_compras character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_relatorio_visualizar_relatorios_comissao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_relatorio_visualizar_relatorios_estoque character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_relatorio_visualizar_relatorios_nota_fiscal character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_informativo_criar_informativo character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_informativo_gerenciar_detalhes_informativo character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_informativo_informativos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_informativo_excluir_mensagem_informativo character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_informativo_excluir_informativo character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_informativo_atualizar_mensagem_informativo character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_questao_visualizar_questao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_questao_remover_questao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_questao_criar_questao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_questao_atualizar_questao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_peca_adicionar_pecas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_peca_duplicar_pecas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_peca_visualizar_pecas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_peca_visualizar_precos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_peca_gerenciar_pecas_substitutas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_peca_alterar_precos_produtos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_peca_relatorios_produtos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_peca_cadastro_pecas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_peca_consultar_pecas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_peca_alterar_estoque_produtos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_peca_editar_pecas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_peca_excluir_pecas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_peca_gerenciar_aplicacoes_pecas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_venda_alterar_valor_venda_item character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_venda_criar_nova_venda character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_venda_efetuar_venda_acima_limite_credito character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_venda_editar_venda_impressa character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_venda_venda_direta character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_venda_editar_venda character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_venda_alterar_valor_desconto_item character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_venda_excluir_venda character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_venda_editar_item_venda character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_venda_vincular_vendedor_usuario_logado character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_venda_vender_item_abaixo_margem_lucro character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_venda_alterar_data_venda character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_venda_autorizar_venda character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_venda_visualizar_item_venda character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_venda_alterar_data_autorizacao_venda character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_venda_excluir_item_venda character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_venda_excluir_venda_cancelada character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_venda_desconto_acima_percentual_peca character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_venda_adicionar_item_venda character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_venda_cancelar_venda character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_venda_desconto_acima_percentual_empresa character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_venda_gerar_financeiro character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_venda_negociar_financeiro character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_venda_gerar_nota_fiscal character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_venda_visualizar_vendas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_venda_imprimir_venda character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_correcao_estoque_transferir_entre_empresas character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_correcao_estoque_correcao_estoque character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_responder_criar_resposta character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_responder_remover_resposta character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_responder_atualizar_resposta character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_responder_visualizar_resposta character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_acessorio_adicionar_acessorio character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_acessorio_visualizar_acessorios character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_acessorio_editar_acessorio character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_acessorio_cadastro_acessorios character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_acessorio_excluir_acessorio character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_diagnostico_diagnostico character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_diagnostico_excluir_diagnostico character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_diagnostico_editar_diagnostico character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_diagnostico_visualizar_diagnostico character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_diagnostico_criar_diagnostico character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_insumos_adicionar_insumos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_insumos_cadastro_insumos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_insumos_excluir_insumos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_insumos_relatorios_insumos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_insumos_alterar_estoque_insumos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_insumos_visualizar_insumos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_insumos_editar_insumos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_subgrupo_cadastro_subgrupos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_subgrupo_visualizar_subgrupos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_subgrupo_excluir_subgrupos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_subgrupo_adicionar_subgrupos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_subgrupo_editar_subgrupos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_subgrupo_relatorios_subgrupos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_servico_criar_valor_servico character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_servico_adicionar_aplicacao_servicos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_servico_visualizar_servicos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_servico_visualizar_valor_servico character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_servico_excluir_servicos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_servico_editar_servicos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_servico_excluir_valor_servico character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_servico_relatorios_servicos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_servico_excluir_aplicacao_servicos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_servico_adicionar_servicos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_servico_alterar_precos_servicos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_servico_visualizar_aplicacoes_servicos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_servico_cadastro_servicos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_lancamento_bancario_adicionar_lancamento_bancario character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_lancamento_bancario_adicionar_movimento_caixa character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_lancamento_bancario_movimento_caixa character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_lancamento_bancario_relatorio_movimento_caixa character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_lancamento_bancario_editar_lancamento_bancario character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_lancamento_bancario_visualizar_lancamento_bancario character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_lancamento_bancario_visualizar_movimento_caixa character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_lancamento_bancario_lancamento_bancario character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_lancamento_bancario_estornar_lancamento_bancario character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_notificacao_visualizar_notificacao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_notificacao_marcar_como_notificacao_lida character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_notificacao_excluir_notificacao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_conciliacao_bancaria_visualizar_conciliacao_bancaria character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_conciliacao_bancaria_editar_conciliacao_bancaria character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_conciliacao_bancaria_conciliacao_bancaria character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_conciliacao_bancaria_excluir_conciliacao_bancaria character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_conciliacao_bancaria_criar_conciliacao_bancaria character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_seguradora_editar_seguradora character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_seguradora_ativar_desativar_seguradora character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_seguradora_visualizar_seguradoras character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_seguradora_cadastro_seguradoras character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_seguradora_excluir_seguradora character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_seguradora_adicionar_seguradora character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_inventario_adicionar_inventario character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_inventario_visualizar_inventario character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_inventario_editar_inventario character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_inventario_inventario character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_inventario_excluir_inventario character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_receber_agrupar_contas_receber character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_receber_liquidar_parcela_receber character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_receber_liquidar_estornar_data_posterior character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_receber_editar_data_liquidacao_parcela character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_receber_estornar_parcela_receber character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_receber_lancamentos_contas_receber character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_receber_agrupamento_contas_receber character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_receber_adicionar_conta_receber character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_receber_renegociar_parcela_receber character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_receber_liquidar_estornar_data_anterior character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_receber_permitir_alterar_valor character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_receber_excluir_parcela_conta_receber character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_receber_editar_conta_receber character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_contas_receber_visualizar_contas_receber character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_resposta_criar_requisicao_resposta character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_resposta_visualizar_requisicao_resposta character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_resposta_remover_requisicao_resposta character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_resposta_atualizar_requisicao_resposta character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_kits_cadastro_kits character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_kits_editar_kits character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_kits_visualizar_kits character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_kits_excluir_kits character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_kits_alterar_precos_kits character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_plano_conta_padrao_atualizar_plano_contas_padrao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_plano_conta_padrao_criar_plano_contas_padrao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_plano_conta_padrao_excluir_plano_conta character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_plano_conta_padrao_visualizar_plano_contas_padrao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_grupo_relatorio_grupos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_grupo_adicionar_grupos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_grupo_cadastro_grupos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_grupo_editar_grupos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_grupo_visualizar_grupos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_grupo_excluir_grupos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_categoria_cliente_adicionar_categoria_cliente character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_categoria_cliente_editar_categoria_cliente character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_categoria_cliente_excluir_categoria_cliente character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_categoria_cliente_visualizar_categoria_cliente character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_crm_crm character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_padrao_integracao_fraga character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_padrao_visualizar_matriz character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_padrao_graficos_gerenciais character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_conta_visualizar_historico_boletos character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_conta_ler_arquivo_retorno character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_conta_boleto_bancario character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_conta_gerar_arquivo_remessa character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_conta_conciliacao_bancaria character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_visualizacao_painel_orcamento character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_visualizacao_painel_gerencial character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_visualizacao_painel_financeiro character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_visualizacao_painel_padrao character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_material_devolver_material character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_material_entregar_material character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_material_entrega_materiais character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_material_visualizar_entrega_materiais character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_gestao_patio_acesso_gestao_patio character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_comissao_funcionarios_visualizar_comissao_funcionarios character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_funcionalidades_configurar_credencial_bosch_core character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_funcionalidades_habilitar_criacao_diagnostico character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_tef_registrar_pagamentos_realizados_via_tef character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_tef_cancelar_pagamentos_realizados_via_tef character(1) DEFAULT 'N'::bpchar NOT NULL,
    perm_perfil_visualizar_permissoes character(1) DEFAULT 'N'::bpchar NOT NULL,
    CONSTRAINT grupos_usuarios_alerta_adc_credito_check CHECK ((alerta_adc_credito = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_alerta_criar_email_check CHECK ((alerta_criar_email = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_alerta_criar_sms_check CHECK ((alerta_criar_sms = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_alerta_editar_email_check CHECK ((alerta_editar_email = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_alerta_editar_sms_check CHECK ((alerta_editar_sms = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_alerta_excluir_email_check CHECK ((alerta_excluir_email = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_alerta_excluir_sms_check CHECK ((alerta_excluir_sms = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_cliente_criar_check CHECK ((cliente_criar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_cliente_editar_check CHECK ((cliente_editar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_cliente_excluir_check CHECK ((cliente_excluir = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_cliente_exportar_check CHECK ((cliente_exportar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_fin_desf_pagamento_check CHECK ((fin_desf_pagamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_fin_edit_conta_check CHECK ((fin_edit_conta = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_fin_exc_comissoes_check CHECK ((fin_exc_comissoes = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_fin_exc_contas_check CHECK ((fin_exc_contas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_fin_exp_vendas_check CHECK ((fin_exp_vendas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_fin_fazer_transf_check CHECK ((fin_fazer_transf = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_fin_fechamento_check CHECK ((fin_fechamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_fin_inc_contas_check CHECK ((fin_inc_contas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_fin_inc_contas_comissao_check CHECK ((fin_inc_contas_comissao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_fin_inc_nfe_compra_check CHECK ((fin_inc_nfe_compra = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_fin_listar_contas_check CHECK ((fin_listar_contas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_fin_vis_caixa_check CHECK ((fin_vis_caixa = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_fin_vis_rel_comissoes_check CHECK ((fin_vis_rel_comissoes = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_forn_alt_status_check CHECK ((forn_alt_status = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_forn_edit_pedidos_check CHECK ((forn_edit_pedidos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_forn_exc_pedidos_check CHECK ((forn_exc_pedidos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_forn_imprimir_check CHECK ((forn_imprimir = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_forn_inc_itens_check CHECK ((forn_inc_itens = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_forn_inc_pedidos_check CHECK ((forn_inc_pedidos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_forn_listar_pedidos_check CHECK ((forn_listar_pedidos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_forn_ver_itens_check CHECK ((forn_ver_itens = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_geral_agendamento_editar_check CHECK ((geral_agendamento_editar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_geral_agendamento_visualizar_check CHECK ((geral_agendamento_visualizar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_geral_calendario_check CHECK ((geral_calendario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_geral_config_checklist_check CHECK ((geral_config_checklist = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_geral_config_sistema_check CHECK ((geral_config_sistema = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_geral_config_site_check CHECK ((geral_config_site = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_geral_faturas_check CHECK ((geral_faturas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_geral_meu_calendario_check CHECK ((geral_meu_calendario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_geral_orcamento_check CHECK ((geral_orcamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_geral_usuario_check CHECK ((geral_usuario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_mod_cpf_ativar_check CHECK ((mod_cpf_ativar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_mod_cpf_pesquisar_check CHECK ((mod_cpf_pesquisar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_mod_veiculo_ativar_check CHECK ((mod_veiculo_ativar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_os_adc_checklist_check CHECK ((os_adc_checklist = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_os_alt_funcionario_check CHECK ((os_alt_funcionario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_os_alt_localizacao_check CHECK ((os_alt_localizacao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_os_alt_situacao_check CHECK ((os_alt_situacao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_os_alt_status_check CHECK ((os_alt_status = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_os_comentarios_check CHECK ((os_comentarios = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_os_comentarios_outros_check CHECK ((os_comentarios_outros = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_os_comissao_check CHECK ((os_comissao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_os_edit_checklist_check CHECK ((os_edit_checklist = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_os_editar_check CHECK ((os_editar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_os_env_fotos_check CHECK ((os_env_fotos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_os_env_questionarios_check CHECK ((os_env_questionarios = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_os_exc_solicitacoes_check CHECK ((os_exc_solicitacoes = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_os_excluir_check CHECK ((os_excluir = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_os_exp_csv_check CHECK ((os_exp_csv = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_os_imp_acompanhamento_check CHECK ((os_imp_acompanhamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_os_imp_cliente_check CHECK ((os_imp_cliente = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_os_imp_interno_check CHECK ((os_imp_interno = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_os_inc_itens_check CHECK ((os_inc_itens = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_os_incluir_check CHECK ((os_incluir = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_os_neg_pagamento_check CHECK ((os_neg_pagamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_os_status_entregue_check CHECK ((os_status_entregue = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_os_vis_checklist_check CHECK ((os_vis_checklist = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_os_vis_itens_livres_check CHECK ((os_vis_itens_livres = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_os_vis_solicitacoes_check CHECK ((os_vis_solicitacoes = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_pdv_alt_func_resp_check CHECK ((pdv_alt_func_resp = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_pdv_alt_valor_check CHECK ((pdv_alt_valor = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_pdv_exc_vendas_check CHECK ((pdv_exc_vendas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_pdv_gerar_cupom_check CHECK ((pdv_gerar_cupom = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_pdv_gerar_nfce_check CHECK ((pdv_gerar_nfce = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_pdv_gerar_nfe_check CHECK ((pdv_gerar_nfe = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_pdv_listar_vendas_check CHECK ((pdv_listar_vendas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_pdv_realizar_vendas_check CHECK ((pdv_realizar_vendas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_acessorio_adicionar_acessorio_check CHECK ((perm_acessorio_adicionar_acessorio = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_acessorio_cadastro_acessorios_check CHECK ((perm_acessorio_cadastro_acessorios = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_acessorio_editar_acessorio_check CHECK ((perm_acessorio_editar_acessorio = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_acessorio_excluir_acessorio_check CHECK ((perm_acessorio_excluir_acessorio = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_acessorio_visualizar_acessorios_check CHECK ((perm_acessorio_visualizar_acessorios = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_acompanhamento_criar_atividade_check CHECK ((perm_acompanhamento_criar_atividade = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_acompanhamento_criar_status_check CHECK ((perm_acompanhamento_criar_status = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_acompanhamento_editar_status_check CHECK ((perm_acompanhamento_editar_status = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_acompanhamento_ordenar_status_check CHECK ((perm_acompanhamento_ordenar_status = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_acompanhamento_remover_status_check CHECK ((perm_acompanhamento_remover_status = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_acompanhamento_visualizar_tela_acomp_check CHECK ((perm_acompanhamento_visualizar_tela_acompanhamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_area_adicionar_areas_check CHECK ((perm_area_adicionar_areas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_area_cadastro_areas_check CHECK ((perm_area_cadastro_areas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_area_cliente_acesso_area_cliente_check CHECK ((perm_area_cliente_acesso_area_cliente = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_area_editar_areas_check CHECK ((perm_area_editar_areas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_area_excluir_areas_check CHECK ((perm_area_excluir_areas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_area_relatorios_areas_check CHECK ((perm_area_relatorios_areas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_area_visualizar_areas_check CHECK ((perm_area_visualizar_areas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_atividades_adicionar_observacao_ativ_check CHECK ((perm_atividades_adicionar_observacao_atividade = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_atividades_adicionar_servico_ativida_check CHECK ((perm_atividades_adicionar_servico_atividade = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_atividades_editar_atividade_check CHECK ((perm_atividades_editar_atividade = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_atividades_editar_propria_observacao_check CHECK ((perm_atividades_editar_propria_observacao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_atividades_editar_servico_atividade_check CHECK ((perm_atividades_editar_servico_atividade = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_atividades_finalizar_servico_check CHECK ((perm_atividades_finalizar_servico = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_atividades_gerenciar_tempo_servico_check CHECK ((perm_atividades_gerenciar_tempo_servico = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_atividades_movimentar_cartao_tela_ac_check CHECK ((perm_atividades_movimentar_cartao_tela_acompanhamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_atividades_remover_observacao_qualqu_check CHECK ((perm_atividades_remover_observacao_qualquer_usuario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_atividades_remover_propria_observaca_check CHECK ((perm_atividades_remover_propria_observacao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_atividades_visualizar_detalhe_ativid_check CHECK ((perm_atividades_visualizar_detalhe_atividade = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_atividades_visualizar_historico_ativ_check CHECK ((perm_atividades_visualizar_historico_atividade = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_categoria_cliente_adicionar_categori_check CHECK ((perm_categoria_cliente_adicionar_categoria_cliente = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_categoria_cliente_editar_categoria_c_check CHECK ((perm_categoria_cliente_editar_categoria_cliente = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_categoria_cliente_excluir_categoria__check CHECK ((perm_categoria_cliente_excluir_categoria_cliente = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_categoria_cliente_visualizar_categor_check CHECK ((perm_categoria_cliente_visualizar_categoria_cliente = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_centro_custo_adicionar_centro_custo_check CHECK ((perm_centro_custo_adicionar_centro_custo = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_centro_custo_cadastro_centro_custo_check CHECK ((perm_centro_custo_cadastro_centro_custo = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_centro_custo_editar_centro_custo_check CHECK ((perm_centro_custo_editar_centro_custo = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_centro_custo_excluir_centro_custo_check CHECK ((perm_centro_custo_excluir_centro_custo = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_centro_custo_visualizar_centro_custo_check CHECK ((perm_centro_custo_visualizar_centro_custo = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cliente_adicionar_clientes_check CHECK ((perm_cliente_adicionar_clientes = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cliente_ativar_inativar_cliente_check CHECK ((perm_cliente_ativar_inativar_cliente = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cliente_cadastro_clientes_check CHECK ((perm_cliente_cadastro_clientes = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cliente_cancelar_atestado_gnv_check CHECK ((perm_cliente_cancelar_atestado_gnv = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cliente_criar_e_emitir_atestado_gnv_check CHECK ((perm_cliente_criar_e_emitir_atestado_gnv = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cliente_criar_veiculo_check CHECK ((perm_cliente_criar_veiculo = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cliente_editar_clientes_check CHECK ((perm_cliente_editar_clientes = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cliente_editar_veiculo_check CHECK ((perm_cliente_editar_veiculo = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cliente_excluir_clientes_check CHECK ((perm_cliente_excluir_clientes = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cliente_excluir_veiculo_check CHECK ((perm_cliente_excluir_veiculo = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cliente_relatorios_clientes_check CHECK ((perm_cliente_relatorios_clientes = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cliente_visualizar_agendamentos_check CHECK ((perm_cliente_visualizar_agendamentos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cliente_visualizar_atestado_gnv_check CHECK ((perm_cliente_visualizar_atestado_gnv = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cliente_visualizar_clientes_check CHECK ((perm_cliente_visualizar_clientes = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cliente_visualizar_veiculo_check CHECK ((perm_cliente_visualizar_veiculo = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_comissao_funcionarios_visualizar_com_check CHECK ((perm_comissao_funcionarios_visualizar_comissao_funcionarios = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_compra_adicionar_compras_check CHECK ((perm_compra_adicionar_compras = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_compra_adicionar_formas_pagamento_co_check CHECK ((perm_compra_adicionar_formas_pagamento_compra = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_compra_adicionar_item_compra_check CHECK ((perm_compra_adicionar_item_compra = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_compra_agrupamento_compras_check CHECK ((perm_compra_agrupamento_compras = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_compra_autorizar_compras_check CHECK ((perm_compra_autorizar_compras = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_compra_cancelar_compras_check CHECK ((perm_compra_cancelar_compras = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_compra_devolucao_compra_check CHECK ((perm_compra_devolucao_compra = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_compra_editar_compras_check CHECK ((perm_compra_editar_compras = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_compra_editar_item_compra_check CHECK ((perm_compra_editar_item_compra = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_compra_enviar_pedido_compra_por_emai_check CHECK ((perm_compra_enviar_pedido_compra_por_email = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_compra_excluir_compras_check CHECK ((perm_compra_excluir_compras = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_compra_excluir_item_compra_check CHECK ((perm_compra_excluir_item_compra = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_compra_gerar_financeiro_compras_check CHECK ((perm_compra_gerar_financeiro_compras = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_compra_importacao_xml_compras_check CHECK ((perm_compra_importacao_xml_compras = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_compra_imprimir_pedido_compra_check CHECK ((perm_compra_imprimir_pedido_compra = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_compra_informar_preco_venda_item_com_check CHECK ((perm_compra_informar_preco_venda_item_compra = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_compra_movimentacao_check CHECK ((perm_compra_movimentacao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_compra_movimentacao_compra_check CHECK ((perm_compra_movimentacao_compra = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_compra_partslink24_check CHECK ((perm_compra_partslink24 = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_compra_relatorios_compras_check CHECK ((perm_compra_relatorios_compras = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_compra_visualizar_agrupamentos_compr_check CHECK ((perm_compra_visualizar_agrupamentos_compra = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_compra_visualizar_compras_check CHECK ((perm_compra_visualizar_compras = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_conciliacao_bancaria_conciliacao_ban_check CHECK ((perm_conciliacao_bancaria_conciliacao_bancaria = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_conciliacao_bancaria_criar_conciliac_check CHECK ((perm_conciliacao_bancaria_criar_conciliacao_bancaria = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_conciliacao_bancaria_editar_concilia_check CHECK ((perm_conciliacao_bancaria_editar_conciliacao_bancaria = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_conciliacao_bancaria_excluir_concili_check CHECK ((perm_conciliacao_bancaria_excluir_conciliacao_bancaria = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_conciliacao_bancaria_visualizar_conc_check CHECK ((perm_conciliacao_bancaria_visualizar_conciliacao_bancaria = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_conta_bancaria_adicionar_contas_banc_check CHECK ((perm_conta_bancaria_adicionar_contas_bancarias = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_conta_bancaria_cadastro_contas_banca_check CHECK ((perm_conta_bancaria_cadastro_contas_bancarias = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_conta_bancaria_editar_contas_bancari_check CHECK ((perm_conta_bancaria_editar_contas_bancarias = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_conta_bancaria_excluir_contas_bancar_check CHECK ((perm_conta_bancaria_excluir_contas_bancarias = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_conta_bancaria_visualizar_banco_check CHECK ((perm_conta_bancaria_visualizar_banco = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_conta_bancaria_visualizar_contas_ban_check CHECK ((perm_conta_bancaria_visualizar_contas_bancarias = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_conta_boleto_bancario_check CHECK ((perm_conta_boleto_bancario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_conta_conciliacao_bancaria_check CHECK ((perm_conta_conciliacao_bancaria = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_conta_gerar_arquivo_remessa_check CHECK ((perm_conta_gerar_arquivo_remessa = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_conta_ler_arquivo_retorno_check CHECK ((perm_conta_ler_arquivo_retorno = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_conta_visualizar_historico_boletos_check CHECK ((perm_conta_visualizar_historico_boletos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_pagar_adicionar_contas_pagar_check CHECK ((perm_contas_pagar_adicionar_contas_pagar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_pagar_adicionar_previsao_cont_check CHECK ((perm_contas_pagar_adicionar_previsao_contas_pagar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_pagar_agrupamento_contas_paga_check CHECK ((perm_contas_pagar_agrupamento_contas_pagar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_pagar_agrupar_contas_pagar_check CHECK ((perm_contas_pagar_agrupar_contas_pagar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_pagar_editar_contas_pagar_check CHECK ((perm_contas_pagar_editar_contas_pagar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_pagar_editar_data_liquidacao__check CHECK ((perm_contas_pagar_editar_data_liquidacao_parcela_contas_pagar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_pagar_editar_previsao_contas__check CHECK ((perm_contas_pagar_editar_previsao_contas_pagar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_pagar_estornar_parcela_pagar_check CHECK ((perm_contas_pagar_estornar_parcela_pagar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_pagar_excluir_parcela_pagar_check CHECK ((perm_contas_pagar_excluir_parcela_pagar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_pagar_excluir_previsao_contas_check CHECK ((perm_contas_pagar_excluir_previsao_contas_pagar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_pagar_financeiro_check CHECK ((perm_contas_pagar_financeiro = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_pagar_gerar_contas_pagar_check CHECK ((perm_contas_pagar_gerar_contas_pagar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_pagar_lancamento_contas_pagar_check CHECK ((perm_contas_pagar_lancamento_contas_pagar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_pagar_liquidar_estornar_data__check CHECK ((perm_contas_pagar_liquidar_estornar_data_posterior = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_pagar_liquidar_estornar_data_check1 CHECK ((perm_contas_pagar_liquidar_estornar_data_anterior = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_pagar_liquidar_parcela_contas_check CHECK ((perm_contas_pagar_liquidar_parcela_contas_pagar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_pagar_previsao_contas_pagar_check CHECK ((perm_contas_pagar_previsao_contas_pagar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_pagar_visualizar_contas_pagar_check CHECK ((perm_contas_pagar_visualizar_contas_pagar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_pagar_visualizar_previsao_con_check CHECK ((perm_contas_pagar_visualizar_previsao_contas_pagar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_receber_adicionar_conta_receb_check CHECK ((perm_contas_receber_adicionar_conta_receber = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_receber_agrupamento_contas_re_check CHECK ((perm_contas_receber_agrupamento_contas_receber = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_receber_agrupar_contas_recebe_check CHECK ((perm_contas_receber_agrupar_contas_receber = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_receber_editar_conta_receber_check CHECK ((perm_contas_receber_editar_conta_receber = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_receber_editar_data_liquidaca_check CHECK ((perm_contas_receber_editar_data_liquidacao_parcela = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_receber_estornar_parcela_rece_check CHECK ((perm_contas_receber_estornar_parcela_receber = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_receber_excluir_parcela_conta_check CHECK ((perm_contas_receber_excluir_parcela_conta_receber = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_receber_lancamentos_contas_re_check CHECK ((perm_contas_receber_lancamentos_contas_receber = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_receber_liquidar_estornar_da_check1 CHECK ((perm_contas_receber_liquidar_estornar_data_anterior = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_receber_liquidar_estornar_dat_check CHECK ((perm_contas_receber_liquidar_estornar_data_posterior = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_receber_liquidar_parcela_rece_check CHECK ((perm_contas_receber_liquidar_parcela_receber = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_receber_permitir_alterar_valo_check CHECK ((perm_contas_receber_permitir_alterar_valor = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_receber_renegociar_parcela_re_check CHECK ((perm_contas_receber_renegociar_parcela_receber = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_contas_receber_visualizar_contas_rec_check CHECK ((perm_contas_receber_visualizar_contas_receber = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_correcao_estoque_correcao_estoque_check CHECK ((perm_correcao_estoque_correcao_estoque = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_correcao_estoque_transferir_entre_em_check CHECK ((perm_correcao_estoque_transferir_entre_empresas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cotacao_adicionar_cotacao_check CHECK ((perm_cotacao_adicionar_cotacao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cotacao_cancelar_cotacao_check CHECK ((perm_cotacao_cancelar_cotacao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cotacao_cotacoes_check CHECK ((perm_cotacao_cotacoes = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cotacao_editar_cotacao_check CHECK ((perm_cotacao_editar_cotacao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cotacao_enviar_cotacao_check CHECK ((perm_cotacao_enviar_cotacao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cotacao_excluir_cotacao_check CHECK ((perm_cotacao_excluir_cotacao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cotacao_solicitar_compra_check CHECK ((perm_cotacao_solicitar_compra = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cotacao_visualizar_cotacoes_check CHECK ((perm_cotacao_visualizar_cotacoes = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_crm_crm_check CHECK ((perm_crm_crm = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cupom_fiscal_cancelar_cupom_fiscal_check CHECK ((perm_cupom_fiscal_cancelar_cupom_fiscal = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cupom_fiscal_configurar_cupom_fiscal_check CHECK ((perm_cupom_fiscal_configurar_cupom_fiscal = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cupom_fiscal_editar_dados_cupom_fisc_check CHECK ((perm_cupom_fiscal_editar_dados_cupom_fiscal = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cupom_fiscal_emitir_cupom_fiscal_check CHECK ((perm_cupom_fiscal_emitir_cupom_fiscal = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cupom_fiscal_enviar_baixar_arquivo_s_check CHECK ((perm_cupom_fiscal_enviar_baixar_arquivo_sat = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cupom_fiscal_gerar_cupom_fiscal_pelo_check CHECK ((perm_cupom_fiscal_gerar_cupom_fiscal_pelo_orcamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cupom_fiscal_imprimir_cupom_fiscal_check CHECK ((perm_cupom_fiscal_imprimir_cupom_fiscal = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cupom_fiscal_remover_cupom_fiscal_check CHECK ((perm_cupom_fiscal_remover_cupom_fiscal = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cupom_fiscal_visualizar_detalhe_cupo_check CHECK ((perm_cupom_fiscal_visualizar_detalhe_cupom_fiscal = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_cupom_fiscal_visualizar_listagem_cup_check CHECK ((perm_cupom_fiscal_visualizar_listagem_cupom_fiscal = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_diagnostico_criar_diagnostico_check CHECK ((perm_diagnostico_criar_diagnostico = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_diagnostico_diagnostico_check CHECK ((perm_diagnostico_diagnostico = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_diagnostico_editar_diagnostico_check CHECK ((perm_diagnostico_editar_diagnostico = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_diagnostico_excluir_diagnostico_check CHECK ((perm_diagnostico_excluir_diagnostico = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_diagnostico_visualizar_diagnostico_check CHECK ((perm_diagnostico_visualizar_diagnostico = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_diario_criar_diario_check CHECK ((perm_diario_criar_diario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_diario_criar_situacao_check CHECK ((perm_diario_criar_situacao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_diario_editar_diario_check CHECK ((perm_diario_editar_diario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_diario_editar_situacao_check CHECK ((perm_diario_editar_situacao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_diario_fechar_diario_check CHECK ((perm_diario_fechar_diario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_diario_movimentar_cartao_tela_patio_check CHECK ((perm_diario_movimentar_cartao_tela_patio = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_diario_ordenar_situacao_check CHECK ((perm_diario_ordenar_situacao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_diario_permissao_para_excluir_ativid_check CHECK ((perm_diario_permissao_para_excluir_atividade = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_diario_permissao_para_restaurar_ativ_check CHECK ((perm_diario_permissao_para_restaurar_atividade = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_diario_remover_situacao_check CHECK ((perm_diario_remover_situacao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_diario_visualizar_tela_patio_check CHECK ((perm_diario_visualizar_tela_patio = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_empresa_adicionar_empresas_check CHECK ((perm_empresa_adicionar_empresas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_empresa_atualizar_termos_personaliza_check CHECK ((perm_empresa_atualizar_termos_personalizados = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_empresa_cadastro_check CHECK ((perm_empresa_cadastro = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_empresa_cadastro_empresas_check CHECK ((perm_empresa_cadastro_empresas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_empresa_criar_disponibilidade_empres_check CHECK ((perm_empresa_criar_disponibilidade_empresa = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_empresa_criar_periodos_limitacao_rec_check CHECK ((perm_empresa_criar_periodos_limitacao_recursos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_empresa_criar_termos_personalizados_check CHECK ((perm_empresa_criar_termos_personalizados = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_empresa_editar_disponibilidade_empre_check CHECK ((perm_empresa_editar_disponibilidade_empresa = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_empresa_editar_empresas_check CHECK ((perm_empresa_editar_empresas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_empresa_excluir_empresas_check CHECK ((perm_empresa_excluir_empresas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_empresa_excluir_termos_personalizado_check CHECK ((perm_empresa_excluir_termos_personalizados = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_empresa_remover_disponibilidade_empr_check CHECK ((perm_empresa_remover_disponibilidade_empresa = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_empresa_remover_periodos_limitacao_r_check CHECK ((perm_empresa_remover_periodos_limitacao_recursos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_empresa_visualizar_boletos_gerados_check CHECK ((perm_empresa_visualizar_boletos_gerados = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_empresa_visualizar_disponibilidade_e_check CHECK ((perm_empresa_visualizar_disponibilidade_empresa = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_empresa_visualizar_empresas_check CHECK ((perm_empresa_visualizar_empresas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_empresa_visualizar_periodos_limitaca_check CHECK ((perm_empresa_visualizar_periodos_limitacao_recursos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_epi_criar_epi_check CHECK ((perm_epi_criar_epi = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_epi_editar_epi_check CHECK ((perm_epi_editar_epi = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_epi_epi_check CHECK ((perm_epi_epi = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_epi_remover_epi_check CHECK ((perm_epi_remover_epi = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_epi_visualizar_epi_check CHECK ((perm_epi_visualizar_epi = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_fabricante_ativar_desativar_fabrican_check CHECK ((perm_fabricante_ativar_desativar_fabricantes = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_fabricante_relatorios_fabricantes_check CHECK ((perm_fabricante_relatorios_fabricantes = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_fabricante_visualizar_fabricantes_check CHECK ((perm_fabricante_visualizar_fabricantes = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_fornecedor_adicionar_fornecedores_check CHECK ((perm_fornecedor_adicionar_fornecedores = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_fornecedor_ativar_desativar_forneced_check CHECK ((perm_fornecedor_ativar_desativar_fornecedor = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_fornecedor_cadastro_fornecedores_check CHECK ((perm_fornecedor_cadastro_fornecedores = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_fornecedor_editar_fornecedores_check CHECK ((perm_fornecedor_editar_fornecedores = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_fornecedor_excluir_fornecedores_check CHECK ((perm_fornecedor_excluir_fornecedores = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_fornecedor_importar_fornecedores_check CHECK ((perm_fornecedor_importar_fornecedores = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_fornecedor_relatorios_fornecedores_check CHECK ((perm_fornecedor_relatorios_fornecedores = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_fornecedor_visualizar_fornecedores_check CHECK ((perm_fornecedor_visualizar_fornecedores = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_funcionalidades_configurar_credencia_check CHECK ((perm_funcionalidades_configurar_credencial_bosch_core = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_funcionalidades_habilitar_criacao_di_check CHECK ((perm_funcionalidades_habilitar_criacao_diagnostico = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_funcionario_adicionar_funcionarios_check CHECK ((perm_funcionario_adicionar_funcionarios = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_funcionario_cadastro_epis_vinculados_check CHECK ((perm_funcionario_cadastro_epis_vinculados_funcionarios = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_funcionario_cadastro_funcionarios_check CHECK ((perm_funcionario_cadastro_funcionarios = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_funcionario_editar_funcionarios_check CHECK ((perm_funcionario_editar_funcionarios = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_funcionario_excluir_funcionarios_check CHECK ((perm_funcionario_excluir_funcionarios = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_funcionario_habilitar_acesso_funcion_check CHECK ((perm_funcionario_habilitar_acesso_funcionario_gestao_patio = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_funcionario_permitir_criar_epi_vincu_check CHECK ((perm_funcionario_permitir_criar_epi_vinculado_funcionario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_funcionario_permitir_editar_epi_vinc_check CHECK ((perm_funcionario_permitir_editar_epi_vinculado_funcionario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_funcionario_permitir_remover_epi_vin_check CHECK ((perm_funcionario_permitir_remover_epi_vinculado_funcionario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_funcionario_permitir_visualizar_epi__check CHECK ((perm_funcionario_permitir_visualizar_epi_vinculado_funcionario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_funcionario_reajustar_salario_check CHECK ((perm_funcionario_reajustar_salario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_funcionario_relatorios_funcionarios_check CHECK ((perm_funcionario_relatorios_funcionarios = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_funcionario_visualizar_funcionarios_check CHECK ((perm_funcionario_visualizar_funcionarios = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_gestao_patio_acesso_gestao_patio_check CHECK ((perm_gestao_patio_acesso_gestao_patio = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_grupo_adicionar_grupos_check CHECK ((perm_grupo_adicionar_grupos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_grupo_cadastro_grupos_check CHECK ((perm_grupo_cadastro_grupos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_grupo_editar_grupos_check CHECK ((perm_grupo_editar_grupos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_grupo_excluir_grupos_check CHECK ((perm_grupo_excluir_grupos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_grupo_relatorio_grupos_check CHECK ((perm_grupo_relatorio_grupos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_grupo_visualizar_grupos_check CHECK ((perm_grupo_visualizar_grupos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_informativo_atualizar_mensagem_infor_check CHECK ((perm_informativo_atualizar_mensagem_informativo = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_informativo_criar_informativo_check CHECK ((perm_informativo_criar_informativo = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_informativo_excluir_informativo_check CHECK ((perm_informativo_excluir_informativo = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_informativo_excluir_mensagem_informa_check CHECK ((perm_informativo_excluir_mensagem_informativo = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_informativo_gerenciar_detalhes_infor_check CHECK ((perm_informativo_gerenciar_detalhes_informativo = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_informativo_informativos_check CHECK ((perm_informativo_informativos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_insumos_adicionar_insumos_check CHECK ((perm_insumos_adicionar_insumos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_insumos_alterar_estoque_insumos_check CHECK ((perm_insumos_alterar_estoque_insumos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_insumos_cadastro_insumos_check CHECK ((perm_insumos_cadastro_insumos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_insumos_editar_insumos_check CHECK ((perm_insumos_editar_insumos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_insumos_excluir_insumos_check CHECK ((perm_insumos_excluir_insumos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_insumos_relatorios_insumos_check CHECK ((perm_insumos_relatorios_insumos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_insumos_visualizar_insumos_check CHECK ((perm_insumos_visualizar_insumos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_inventario_adicionar_inventario_check CHECK ((perm_inventario_adicionar_inventario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_inventario_editar_inventario_check CHECK ((perm_inventario_editar_inventario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_inventario_excluir_inventario_check CHECK ((perm_inventario_excluir_inventario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_inventario_inventario_check CHECK ((perm_inventario_inventario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_inventario_visualizar_inventario_check CHECK ((perm_inventario_visualizar_inventario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_kits_alterar_precos_kits_check CHECK ((perm_kits_alterar_precos_kits = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_kits_cadastro_kits_check CHECK ((perm_kits_cadastro_kits = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_kits_editar_kits_check CHECK ((perm_kits_editar_kits = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_kits_excluir_kits_check CHECK ((perm_kits_excluir_kits = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_kits_visualizar_kits_check CHECK ((perm_kits_visualizar_kits = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_lancamento_bancario_adicionar_lancam_check CHECK ((perm_lancamento_bancario_adicionar_lancamento_bancario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_lancamento_bancario_adicionar_movime_check CHECK ((perm_lancamento_bancario_adicionar_movimento_caixa = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_lancamento_bancario_editar_lancament_check CHECK ((perm_lancamento_bancario_editar_lancamento_bancario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_lancamento_bancario_estornar_lancame_check CHECK ((perm_lancamento_bancario_estornar_lancamento_bancario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_lancamento_bancario_lancamento_banca_check CHECK ((perm_lancamento_bancario_lancamento_bancario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_lancamento_bancario_movimento_caixa_check CHECK ((perm_lancamento_bancario_movimento_caixa = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_lancamento_bancario_relatorio_movime_check CHECK ((perm_lancamento_bancario_relatorio_movimento_caixa = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_lancamento_bancario_visualizar_lanca_check CHECK ((perm_lancamento_bancario_visualizar_lancamento_bancario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_lancamento_bancario_visualizar_movim_check CHECK ((perm_lancamento_bancario_visualizar_movimento_caixa = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_lista_verificacao_expressa_criar_per_check CHECK ((perm_lista_verificacao_expressa_criar_personalizado = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_lista_verificacao_expressa_criar_vei_check CHECK ((perm_lista_verificacao_expressa_criar_veiculos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_lista_verificacao_expressa_visualiz_check1 CHECK ((perm_lista_verificacao_expressa_visualizar_veiculos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_lista_verificacao_expressa_visualiza_check CHECK ((perm_lista_verificacao_expressa_visualizar_personalizado = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_material_devolver_material_check CHECK ((perm_material_devolver_material = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_material_entrega_materiais_check CHECK ((perm_material_entrega_materiais = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_material_entregar_material_check CHECK ((perm_material_entregar_material = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_material_visualizar_entrega_materiai_check CHECK ((perm_material_visualizar_entrega_materiais = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_matriz_adicionar_configuracao_client_check CHECK ((perm_matriz_adicionar_configuracao_cliente = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_matriz_adicionar_grupos_usuarios_check CHECK ((perm_matriz_adicionar_grupos_usuarios = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_matriz_adicionar_usuario_grupo_check CHECK ((perm_matriz_adicionar_usuario_grupo = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_matriz_atualizar_configuracao_client_check CHECK ((perm_matriz_atualizar_configuracao_cliente = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_matriz_configuracoes_check CHECK ((perm_matriz_configuracoes = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_matriz_excluir_grupo_usuario_check CHECK ((perm_matriz_excluir_grupo_usuario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_matriz_excluir_usuario_grupo_check CHECK ((perm_matriz_excluir_usuario_grupo = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_matriz_gerenciar_grupos_usuario_check CHECK ((perm_matriz_gerenciar_grupos_usuario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_matriz_gerenciar_permissoes_grupo_check CHECK ((perm_matriz_gerenciar_permissoes_grupo = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_matriz_grupos_usuarios_check CHECK ((perm_matriz_grupos_usuarios = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_matriz_visualizar_configuracao_clien_check CHECK ((perm_matriz_visualizar_configuracao_cliente = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_matriz_visualizar_grupos_usuarios_check CHECK ((perm_matriz_visualizar_grupos_usuarios = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_ncm_adicionar_ncms_check CHECK ((perm_ncm_adicionar_ncms = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_ncm_cadastro_ncm_check CHECK ((perm_ncm_cadastro_ncm = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_ncm_editar_ncms_check CHECK ((perm_ncm_editar_ncms = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_ncm_excluir_ncms_check CHECK ((perm_ncm_excluir_ncms = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_ncm_relatorio_ncms_check CHECK ((perm_ncm_relatorio_ncms = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_ncm_visualizar_ncms_check CHECK ((perm_ncm_visualizar_ncms = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_adicionar_nota_fiscal_check CHECK ((perm_nota_fiscal_adicionar_nota_fiscal = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_adicionar_sped_fiscal_check CHECK ((perm_nota_fiscal_adicionar_sped_fiscal = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_alterar_ncm_check CHECK ((perm_nota_fiscal_alterar_ncm = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_atualizar_predefinicao_t_check CHECK ((perm_nota_fiscal_atualizar_predefinicao_tributaria = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_atualizar_transportadora_check CHECK ((perm_nota_fiscal_atualizar_transportadora = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_baixar_xml_check CHECK ((perm_nota_fiscal_baixar_xml = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_cancelar_nota_fiscal_check CHECK ((perm_nota_fiscal_cancelar_nota_fiscal = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_criar_predefinicao_tribu_check CHECK ((perm_nota_fiscal_criar_predefinicao_tributaria = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_criar_relacionamento_cfo_check CHECK ((perm_nota_fiscal_criar_relacionamento_cfop_entrada_x_saida = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_criar_transportadora_check CHECK ((perm_nota_fiscal_criar_transportadora = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_editar_nota_fiscal_check CHECK ((perm_nota_fiscal_editar_nota_fiscal = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_editar_sped_fiscal_check CHECK ((perm_nota_fiscal_editar_sped_fiscal = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_excluir_item_nota_fiscal_check CHECK ((perm_nota_fiscal_excluir_item_nota_fiscal = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_excluir_nota_fiscal_check CHECK ((perm_nota_fiscal_excluir_nota_fiscal = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_excluir_predefinicao_tri_check CHECK ((perm_nota_fiscal_excluir_predefinicao_tributaria = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_excluir_relacionamento_c_check CHECK ((perm_nota_fiscal_excluir_relacionamento_cfop_entrada_ou_saida = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_excluir_sped_fiscal_check CHECK ((perm_nota_fiscal_excluir_sped_fiscal = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_excluir_transportadora_check CHECK ((perm_nota_fiscal_excluir_transportadora = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_fiscal_check CHECK ((perm_nota_fiscal_fiscal = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_gerar_sped_fiscal_check CHECK ((perm_nota_fiscal_gerar_sped_fiscal = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_gerenciar_sintegra_check CHECK ((perm_nota_fiscal_gerenciar_sintegra = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_imprimir_nota_fiscal_check CHECK ((perm_nota_fiscal_imprimir_nota_fiscal = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_inutilizar_faixa_numerac_check CHECK ((perm_nota_fiscal_inutilizar_faixa_numeracao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_ler_predefinicao_tributa_check CHECK ((perm_nota_fiscal_ler_predefinicao_tributaria = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_manifestacao_destinatari_check CHECK ((perm_nota_fiscal_manifestacao_destinatario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_nota_fiscal_check CHECK ((perm_nota_fiscal_nota_fiscal = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_relacao_cfop_entrada_x_s_check CHECK ((perm_nota_fiscal_relacao_cfop_entrada_x_saida = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_relatorio_nota_fiscal_check CHECK ((perm_nota_fiscal_relatorio_nota_fiscal = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_sped_fiscal_check CHECK ((perm_nota_fiscal_sped_fiscal = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_transmitir_nota_fiscal_check CHECK ((perm_nota_fiscal_transmitir_nota_fiscal = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_visualizar_nota_fiscal_check CHECK ((perm_nota_fiscal_visualizar_nota_fiscal = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_visualizar_sped_fiscal_check CHECK ((perm_nota_fiscal_visualizar_sped_fiscal = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_visualizar_transportador_check CHECK ((perm_nota_fiscal_visualizar_transportadora = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_nota_fiscal_visualizar_valor_total_n_check CHECK ((perm_nota_fiscal_visualizar_valor_total_nota_listagem_notas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_notificacao_excluir_notificacao_check CHECK ((perm_notificacao_excluir_notificacao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_notificacao_marcar_como_notificacao__check CHECK ((perm_notificacao_marcar_como_notificacao_lida = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_notificacao_visualizar_notificacao_check CHECK ((perm_notificacao_visualizar_notificacao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_opcao_envio_atualizar_opcoes_envio_check CHECK ((perm_opcao_envio_atualizar_opcoes_envio = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_opcao_envio_criar_opcoes_envio_check CHECK ((perm_opcao_envio_criar_opcoes_envio = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_opcao_envio_remover_opcoes_envio_check CHECK ((perm_opcao_envio_remover_opcoes_envio = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_opcao_envio_visualizar_opcoes_envio_check CHECK ((perm_opcao_envio_visualizar_opcoes_envio = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_adicionar_complemento_check CHECK ((perm_orcamento_adicionar_complemento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_adicionar_funcionario_camp_check CHECK ((perm_orcamento_adicionar_funcionario_campo_comissao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_adicionar_item_orcamento_check CHECK ((perm_orcamento_adicionar_item_orcamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_adicionar_kits_check CHECK ((perm_orcamento_adicionar_kits = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_adicionar_orcamento_check CHECK ((perm_orcamento_adicionar_orcamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_alterar_custo_item_os_dife_check CHECK ((perm_orcamento_alterar_custo_item_os_diferente_ab = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_alterar_desconto_item_os_d_check CHECK ((perm_orcamento_alterar_desconto_item_os_diferente_ab = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_alterar_descricao_item_check CHECK ((perm_orcamento_alterar_descricao_item = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_alterar_preco_custo_item_o_check CHECK ((perm_orcamento_alterar_preco_custo_item_orcamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_alterar_quantidade_item_ad_check CHECK ((perm_orcamento_alterar_quantidade_item_adicionado = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_alterar_quantidade_item_os_check CHECK ((perm_orcamento_alterar_quantidade_item_os_diferente_ab = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_alterar_tipo_orcamento_check CHECK ((perm_orcamento_alterar_tipo_orcamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_alterar_valor_base_comissa_check CHECK ((perm_orcamento_alterar_valor_base_comissao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_alterar_valor_desconto_ite_check CHECK ((perm_orcamento_alterar_valor_desconto_item = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_alterar_valor_item_os_dife_check CHECK ((perm_orcamento_alterar_valor_item_os_diferente_ab = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_alterar_valor_venda_peca_check CHECK ((perm_orcamento_alterar_valor_venda_peca = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_alterar_valor_venda_servic_check CHECK ((perm_orcamento_alterar_valor_venda_servico = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_autorizar_orcamento_check CHECK ((perm_orcamento_autorizar_orcamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_bloquear_alterar_incluir_f_check CHECK ((perm_orcamento_bloquear_alterar_incluir_franquia_os_fechada = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_cancelar_orcamento_check CHECK ((perm_orcamento_cancelar_orcamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_comissao_acima_percentual__check CHECK ((perm_orcamento_comissao_acima_percentual_funcionario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_comissao_base_acima_valor__check CHECK ((perm_orcamento_comissao_base_acima_valor_liquido_item = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_consulta_comissoes_e_pagam_check CHECK ((perm_orcamento_consulta_comissoes_e_pagamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_dar_desconto_para_servicos_check CHECK ((perm_orcamento_dar_desconto_para_servicos_terceirizados = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_desconto_acima_percentual__check CHECK ((perm_orcamento_desconto_acima_percentual_peca = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_desconto_acima_percentual_check1 CHECK ((perm_orcamento_desconto_acima_percentual_empresa = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_editar_campos_corretor_e_c_check CHECK ((perm_orcamento_editar_campos_corretor_e_contato_corretor = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_editar_data_entrada_check CHECK ((perm_orcamento_editar_data_entrada = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_editar_data_fechamento_check CHECK ((perm_orcamento_editar_data_fechamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_editar_item_orcamento_check CHECK ((perm_orcamento_editar_item_orcamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_editar_item_os_aberta_check CHECK ((perm_orcamento_editar_item_os_aberta = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_editar_item_os_autorizada_check CHECK ((perm_orcamento_editar_item_os_autorizada = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_editar_orcamento_check CHECK ((perm_orcamento_editar_orcamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_editar_orcamento_s_outro_o_check CHECK ((perm_orcamento_editar_orcamento_s_outro_orcamentista = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_efetuar_venda_acima_limite_check CHECK ((perm_orcamento_efetuar_venda_acima_limite_credito = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_enviar_orcamento_por_e_mai_check CHECK ((perm_orcamento_enviar_orcamento_por_e_mail = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_excluir_item_orcamento_check CHECK ((perm_orcamento_excluir_item_orcamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_fechar_orcamento_check CHECK ((perm_orcamento_fechar_orcamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_fechar_orcamento_pecas_sem_check CHECK ((perm_orcamento_fechar_orcamento_pecas_sem_comissao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_fechar_orcamento_servicos__check CHECK ((perm_orcamento_fechar_orcamento_servicos_sem_comissao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_fechar_os_servico_terceiro_check CHECK ((perm_orcamento_fechar_os_servico_terceiro_sem_compra = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_gerar_financeiro_check CHECK ((perm_orcamento_gerar_financeiro = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_gerar_nota_para_orcamentos_check CHECK ((perm_orcamento_gerar_nota_para_orcamentos_autorizados = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_importar_orcamento_check CHECK ((perm_orcamento_importar_orcamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_imprimir_lista_verificacao_check CHECK ((perm_orcamento_imprimir_lista_verificacao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_imprimir_mapa_cotacao_check CHECK ((perm_orcamento_imprimir_mapa_cotacao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_imprimir_orcamento_check CHECK ((perm_orcamento_imprimir_orcamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_imprimir_relatorio_adminis_check CHECK ((perm_orcamento_imprimir_relatorio_administrativo = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_imprimir_relatorio_custo_s_check CHECK ((perm_orcamento_imprimir_relatorio_custo_s = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_imprimir_relatorio_para_of_check CHECK ((perm_orcamento_imprimir_relatorio_para_oficina = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_incluir_peca_servico_digit_check CHECK ((perm_orcamento_incluir_peca_servico_digitado = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_incluir_pecas_fornecidas_check CHECK ((perm_orcamento_incluir_pecas_fornecidas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_lancar_comissao_para_peca__check CHECK ((perm_orcamento_lancar_comissao_para_peca_fornecida = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_lancar_comissao_para_s_fec_check CHECK ((perm_orcamento_lancar_comissao_para_s_fechada = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_lancar_comissao_para_servi_check CHECK ((perm_orcamento_lancar_comissao_para_servico_terceiros = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_lancar_valor_venda_abaixo__check CHECK ((perm_orcamento_lancar_valor_venda_abaixo_margem_minima = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_orcamento_check CHECK ((perm_orcamento_orcamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_permitir_acesso_historico__check CHECK ((perm_orcamento_permitir_acesso_historico_s = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_permitir_adicionar_item_t_check1 CHECK ((perm_orcamento_permitir_adicionar_item_tipo_peca_orcamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_permitir_adicionar_item_ti_check CHECK ((perm_orcamento_permitir_adicionar_item_tipo_servico_orcamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_permitir_data_saida_previs_check CHECK ((perm_orcamento_permitir_data_saida_prevista_vazia = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_permitir_fechar_os_com_pec_check CHECK ((perm_orcamento_permitir_fechar_os_com_peca_digitada = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_permitir_gerenciar_orcamen_check CHECK ((perm_orcamento_permitir_gerenciar_orcamentos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_permitir_venda_abaixo_valo_check CHECK ((perm_orcamento_permitir_venda_abaixo_valor_custo = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_preencher_campo_km_saida_o_check CHECK ((perm_orcamento_preencher_campo_km_saida_os_autorizada = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_reabrir_orcamento_cancelad_check CHECK ((perm_orcamento_reabrir_orcamento_cancelado = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_reabrir_orcamento_fechado_check CHECK ((perm_orcamento_reabrir_orcamento_fechado = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_restaurar_itens_check CHECK ((perm_orcamento_restaurar_itens = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_salvar_item_sem_informar__check1 CHECK ((perm_orcamento_salvar_item_sem_informar_funcionario = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_salvar_item_sem_informar_c_check CHECK ((perm_orcamento_salvar_item_sem_informar_custo = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_salvar_item_sem_informar_f_check CHECK ((perm_orcamento_salvar_item_sem_informar_fornecedor = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_selecionar_outro_funcionar_check CHECK ((perm_orcamento_selecionar_outro_funcionario_orcamentista = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_ultracar_vision_check CHECK ((perm_orcamento_ultracar_vision = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_vender_item_abaixo_margem__check CHECK ((perm_orcamento_vender_item_abaixo_margem_lucro = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_visualizar_acompanhamento_check CHECK ((perm_orcamento_visualizar_acompanhamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_visualizar_cliente_lista_v_check CHECK ((perm_orcamento_visualizar_cliente_lista_verificacao_impressa = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_visualizar_custo_hora_rela_check CHECK ((perm_orcamento_visualizar_custo_hora_relatorio_admin = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_visualizar_indicadores_orc_check CHECK ((perm_orcamento_visualizar_indicadores_orcamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_visualizar_informacoes_ite_check CHECK ((perm_orcamento_visualizar_informacoes_item = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_visualizar_lista_verificac_check CHECK ((perm_orcamento_visualizar_lista_verificacao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_visualizar_orcamentos_check CHECK ((perm_orcamento_visualizar_orcamentos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_visualizar_preco_custo_pec_check CHECK ((perm_orcamento_visualizar_preco_custo_peca = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_visualizar_termos_personal_check CHECK ((perm_orcamento_visualizar_termos_personalizados = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_visualizar_total_base_tota_check CHECK ((perm_orcamento_visualizar_total_base_total_comissao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_orcamento_visualizar_valores_acompan_check CHECK ((perm_orcamento_visualizar_valores_acompanhamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_padrao_graficos_gerenciais_check CHECK ((perm_padrao_graficos_gerenciais = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_padrao_integracao_fraga_check CHECK ((perm_padrao_integracao_fraga = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_padrao_visualizar_matriz_check CHECK ((perm_padrao_visualizar_matriz = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_pagamento_adicionar_condicoes_pagame_check CHECK ((perm_pagamento_adicionar_condicoes_pagamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_pagamento_cadastro_condicoes_pagamen_check CHECK ((perm_pagamento_cadastro_condicoes_pagamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_pagamento_editar_condicoes_pagamento_check CHECK ((perm_pagamento_editar_condicoes_pagamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_pagamento_excluir_condicoes_pagament_check CHECK ((perm_pagamento_excluir_condicoes_pagamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_pagamento_visualizar_condicoes_pagam_check CHECK ((perm_pagamento_visualizar_condicoes_pagamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_peca_adicionar_pecas_check CHECK ((perm_peca_adicionar_pecas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_peca_alterar_estoque_produtos_check CHECK ((perm_peca_alterar_estoque_produtos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_peca_alterar_precos_produtos_check CHECK ((perm_peca_alterar_precos_produtos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_peca_cadastro_pecas_check CHECK ((perm_peca_cadastro_pecas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_peca_consultar_pecas_check CHECK ((perm_peca_consultar_pecas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_peca_duplicar_pecas_check CHECK ((perm_peca_duplicar_pecas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_peca_editar_pecas_check CHECK ((perm_peca_editar_pecas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_peca_excluir_pecas_check CHECK ((perm_peca_excluir_pecas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_peca_gerenciar_aplicacoes_pecas_check CHECK ((perm_peca_gerenciar_aplicacoes_pecas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_peca_gerenciar_pecas_substitutas_check CHECK ((perm_peca_gerenciar_pecas_substitutas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_peca_relatorios_produtos_check CHECK ((perm_peca_relatorios_produtos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_peca_visualizar_pecas_check CHECK ((perm_peca_visualizar_pecas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_peca_visualizar_precos_check CHECK ((perm_peca_visualizar_precos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_pecas_consulta_pecas_check CHECK ((perm_pecas_consulta_pecas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_pecas_consultar_pecas_check CHECK ((perm_pecas_consultar_pecas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_pecas_visualizar_consulta_pecas_check CHECK ((perm_pecas_visualizar_consulta_pecas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_pecas_visualizar_custos_check CHECK ((perm_pecas_visualizar_custos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_pecas_visualizar_estoques_check CHECK ((perm_pecas_visualizar_estoques = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_pecas_visualizar_precos_check CHECK ((perm_pecas_visualizar_precos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_pecas_visualizar_ultimas_compras_check CHECK ((perm_pecas_visualizar_ultimas_compras = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_perfil_visualizar_permissoes_check CHECK ((perm_perfil_visualizar_permissoes = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_plano_conta_padrao_atualizar_plano_c_check CHECK ((perm_plano_conta_padrao_atualizar_plano_contas_padrao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_plano_conta_padrao_criar_plano_conta_check CHECK ((perm_plano_conta_padrao_criar_plano_contas_padrao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_plano_conta_padrao_excluir_plano_con_check CHECK ((perm_plano_conta_padrao_excluir_plano_conta = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_plano_conta_padrao_visualizar_plano__check CHECK ((perm_plano_conta_padrao_visualizar_plano_contas_padrao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_plano_contas_adicionar_planos_contas_check CHECK ((perm_plano_contas_adicionar_planos_contas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_plano_contas_cadastro_planos_conta_check CHECK ((perm_plano_contas_cadastro_planos_conta = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_plano_contas_editar_planos_contas_check CHECK ((perm_plano_contas_editar_planos_contas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_plano_contas_excluir_planos_contas_check CHECK ((perm_plano_contas_excluir_planos_contas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_plano_contas_relatorios_planos_conta_check CHECK ((perm_plano_contas_relatorios_planos_contas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_plano_contas_visualizar_planos_conta_check CHECK ((perm_plano_contas_visualizar_planos_contas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_plano_contas_visualizar_restricao_fi_check CHECK ((perm_plano_contas_visualizar_restricao_financeiro = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_questao_atualizar_questao_check CHECK ((perm_questao_atualizar_questao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_questao_criar_questao_check CHECK ((perm_questao_criar_questao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_questao_remover_questao_check CHECK ((perm_questao_remover_questao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_questao_visualizar_questao_check CHECK ((perm_questao_visualizar_questao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_relatorio_imprimir_relatorio_com_val_check CHECK ((perm_relatorio_imprimir_relatorio_com_valores = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_relatorio_relatorios_check CHECK ((perm_relatorio_relatorios = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_relatorio_visualizar_relatorio_bolet_check CHECK ((perm_relatorio_visualizar_relatorio_boletos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_relatorio_visualizar_relatorio_curva_check CHECK ((perm_relatorio_visualizar_relatorio_curva_abc = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_relatorio_visualizar_relatorio_dre_check CHECK ((perm_relatorio_visualizar_relatorio_dre = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_relatorio_visualizar_relatorio_proxi_check CHECK ((perm_relatorio_visualizar_relatorio_proximas_revisoes = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_relatorio_visualizar_relatorios_bala_check CHECK ((perm_relatorio_visualizar_relatorios_balancete = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_relatorio_visualizar_relatorios_check CHECK ((perm_relatorio_visualizar_relatorios = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_relatorio_visualizar_relatorios_comi_check CHECK ((perm_relatorio_visualizar_relatorios_comissao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_relatorio_visualizar_relatorios_comp_check CHECK ((perm_relatorio_visualizar_relatorios_compras = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_relatorio_visualizar_relatorios_con_check1 CHECK ((perm_relatorio_visualizar_relatorios_contas_receber = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_relatorio_visualizar_relatorios_cont_check CHECK ((perm_relatorio_visualizar_relatorios_contas_pagar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_relatorio_visualizar_relatorios_esto_check CHECK ((perm_relatorio_visualizar_relatorios_estoque = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_relatorio_visualizar_relatorios_gere_check CHECK ((perm_relatorio_visualizar_relatorios_gerenciais = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_relatorio_visualizar_relatorios_nota_check CHECK ((perm_relatorio_visualizar_relatorios_nota_fiscal = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_relatorio_visualizar_relatorios_orca_check CHECK ((perm_relatorio_visualizar_relatorios_orcamentos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_relatorio_visualizar_relatorios_prod_check CHECK ((perm_relatorio_visualizar_relatorios_produtivo = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_relatorio_visualizar_relatorios_vend_check CHECK ((perm_relatorio_visualizar_relatorios_venda_direta = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_responder_atualizar_resposta_check CHECK ((perm_responder_atualizar_resposta = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_responder_criar_resposta_check CHECK ((perm_responder_criar_resposta = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_responder_remover_resposta_check CHECK ((perm_responder_remover_resposta = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_responder_visualizar_resposta_check CHECK ((perm_responder_visualizar_resposta = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_resposta_atualizar_requisicao_respos_check CHECK ((perm_resposta_atualizar_requisicao_resposta = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_resposta_criar_requisicao_resposta_check CHECK ((perm_resposta_criar_requisicao_resposta = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_resposta_remover_requisicao_resposta_check CHECK ((perm_resposta_remover_requisicao_resposta = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_resposta_visualizar_requisicao_respo_check CHECK ((perm_resposta_visualizar_requisicao_resposta = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_seguradora_adicionar_seguradora_check CHECK ((perm_seguradora_adicionar_seguradora = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_seguradora_ativar_desativar_segurado_check CHECK ((perm_seguradora_ativar_desativar_seguradora = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_seguradora_cadastro_seguradoras_check CHECK ((perm_seguradora_cadastro_seguradoras = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_seguradora_editar_seguradora_check CHECK ((perm_seguradora_editar_seguradora = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_seguradora_excluir_seguradora_check CHECK ((perm_seguradora_excluir_seguradora = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_seguradora_visualizar_seguradoras_check CHECK ((perm_seguradora_visualizar_seguradoras = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_servico_adicionar_aplicacao_servicos_check CHECK ((perm_servico_adicionar_aplicacao_servicos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_servico_adicionar_servicos_check CHECK ((perm_servico_adicionar_servicos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_servico_alterar_precos_servicos_check CHECK ((perm_servico_alterar_precos_servicos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_servico_cadastro_servicos_check CHECK ((perm_servico_cadastro_servicos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_servico_criar_valor_servico_check CHECK ((perm_servico_criar_valor_servico = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_servico_editar_servicos_check CHECK ((perm_servico_editar_servicos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_servico_excluir_aplicacao_servicos_check CHECK ((perm_servico_excluir_aplicacao_servicos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_servico_excluir_servicos_check CHECK ((perm_servico_excluir_servicos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_servico_excluir_valor_servico_check CHECK ((perm_servico_excluir_valor_servico = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_servico_relatorios_servicos_check CHECK ((perm_servico_relatorios_servicos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_servico_visualizar_aplicacoes_servic_check CHECK ((perm_servico_visualizar_aplicacoes_servicos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_servico_visualizar_servicos_check CHECK ((perm_servico_visualizar_servicos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_servico_visualizar_valor_servico_check CHECK ((perm_servico_visualizar_valor_servico = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_sped_fiscal_adicionar_configuracao_check CHECK ((perm_sped_fiscal_adicionar_configuracao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_sped_fiscal_adicionar_documento_sped_check CHECK ((perm_sped_fiscal_adicionar_documento_sped = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_sped_fiscal_baixar_arquivo_gerado_check CHECK ((perm_sped_fiscal_baixar_arquivo_gerado = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_sped_fiscal_consultar_apuracao_check CHECK ((perm_sped_fiscal_consultar_apuracao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_sped_fiscal_consultar_arquivo_gerado_check CHECK ((perm_sped_fiscal_consultar_arquivo_gerado = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_sped_fiscal_consultar_relatorio_apur_check CHECK ((perm_sped_fiscal_consultar_relatorio_apuracao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_sped_fiscal_criar_para_check CHECK ((perm_sped_fiscal_criar_para = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_sped_fiscal_editar_configuracao_check CHECK ((perm_sped_fiscal_editar_configuracao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_sped_fiscal_editar_documento_sped_check CHECK ((perm_sped_fiscal_editar_documento_sped = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_sped_fiscal_editar_para_check CHECK ((perm_sped_fiscal_editar_para = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_sped_fiscal_excluir_documento_sped_check CHECK ((perm_sped_fiscal_excluir_documento_sped = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_sped_fiscal_excluir_para_check CHECK ((perm_sped_fiscal_excluir_para = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_sped_fiscal_geracao_arquivo_check CHECK ((perm_sped_fiscal_geracao_arquivo = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_sped_fiscal_importar_xmls_compras_check CHECK ((perm_sped_fiscal_importar_xmls_compras = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_sped_fiscal_importar_xmls_notas_fisc_check CHECK ((perm_sped_fiscal_importar_xmls_notas_fiscais = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_sped_fiscal_iniciar_apuracao_check CHECK ((perm_sped_fiscal_iniciar_apuracao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_sped_fiscal_remover_xmls_compras_check CHECK ((perm_sped_fiscal_remover_xmls_compras = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_sped_fiscal_remover_xmls_notas_fisca_check CHECK ((perm_sped_fiscal_remover_xmls_notas_fiscais = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_sped_fiscal_visualizar_configuracao__check CHECK ((perm_sped_fiscal_visualizar_configuracao_sped = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_sped_fiscal_visualizar_documentos_sp_check CHECK ((perm_sped_fiscal_visualizar_documentos_sped = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_sped_fiscal_visualizar_para_check CHECK ((perm_sped_fiscal_visualizar_para = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_stone_criacao_pedido_check CHECK ((perm_stone_criacao_pedido = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_stone_criar_maquininha_check CHECK ((perm_stone_criar_maquininha = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_stone_editar_maquininha_check CHECK ((perm_stone_editar_maquininha = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_stone_gerenciamento_stone_check CHECK ((perm_stone_gerenciamento_stone = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_stone_remover_maquininha_check CHECK ((perm_stone_remover_maquininha = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_subarea_adicionar_subareas_check CHECK ((perm_subarea_adicionar_subareas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_subarea_cadastro_subareas_check CHECK ((perm_subarea_cadastro_subareas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_subarea_editar_subareas_check CHECK ((perm_subarea_editar_subareas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_subarea_excluir_subareas_check CHECK ((perm_subarea_excluir_subareas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_subarea_relatorios_subareas_check CHECK ((perm_subarea_relatorios_subareas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_subarea_visualizar_subareas_check CHECK ((perm_subarea_visualizar_subareas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_subgrupo_adicionar_subgrupos_check CHECK ((perm_subgrupo_adicionar_subgrupos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_subgrupo_cadastro_subgrupos_check CHECK ((perm_subgrupo_cadastro_subgrupos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_subgrupo_editar_subgrupos_check CHECK ((perm_subgrupo_editar_subgrupos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_subgrupo_excluir_subgrupos_check CHECK ((perm_subgrupo_excluir_subgrupos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_subgrupo_relatorios_subgrupos_check CHECK ((perm_subgrupo_relatorios_subgrupos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_subgrupo_visualizar_subgrupos_check CHECK ((perm_subgrupo_visualizar_subgrupos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_tag_e_mail_atualizar_tags_email_check CHECK ((perm_tag_e_mail_atualizar_tags_email = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_tag_e_mail_criar_tags_email_check CHECK ((perm_tag_e_mail_criar_tags_email = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_tag_e_mail_remover_tags_email_check CHECK ((perm_tag_e_mail_remover_tags_email = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_tag_e_mail_visualizar_tags_email_check CHECK ((perm_tag_e_mail_visualizar_tags_email = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_tef_cancelar_pagamentos_realizados_v_check CHECK ((perm_tef_cancelar_pagamentos_realizados_via_tef = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_tef_registrar_pagamentos_realizados__check CHECK ((perm_tef_registrar_pagamentos_realizados_via_tef = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_tipo_documento_adicionar_tipos_docum_check CHECK ((perm_tipo_documento_adicionar_tipos_documentos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_tipo_documento_cadastro_tipos_docume_check CHECK ((perm_tipo_documento_cadastro_tipos_documentos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_tipo_documento_editar_tipos_document_check CHECK ((perm_tipo_documento_editar_tipos_documentos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_tipo_documento_excluir_tipos_documen_check CHECK ((perm_tipo_documento_excluir_tipos_documentos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_tipo_documento_relatorios_tipos_docu_check CHECK ((perm_tipo_documento_relatorios_tipos_documentos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_tipo_documento_visualizar_tipos_docu_check CHECK ((perm_tipo_documento_visualizar_tipos_documentos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_usuario_adicionar_usuarios_check CHECK ((perm_usuario_adicionar_usuarios = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_usuario_configuracoes_sistema_check CHECK ((perm_usuario_configuracoes_sistema = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_usuario_editar_configuracoes_sistema_check CHECK ((perm_usuario_editar_configuracoes_sistema = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_usuario_editar_usuarios_check CHECK ((perm_usuario_editar_usuarios = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_usuario_excluir_usuarios_check CHECK ((perm_usuario_excluir_usuarios = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_usuario_usuarios_check CHECK ((perm_usuario_usuarios = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_usuario_vinculacao_conta_amazon_check CHECK ((perm_usuario_vinculacao_conta_amazon = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_usuario_visualizar_usuarios_check CHECK ((perm_usuario_visualizar_usuarios = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_venda_adicionar_item_venda_check CHECK ((perm_venda_adicionar_item_venda = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_venda_alterar_data_autorizacao_venda_check CHECK ((perm_venda_alterar_data_autorizacao_venda = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_venda_alterar_data_venda_check CHECK ((perm_venda_alterar_data_venda = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_venda_alterar_valor_desconto_item_check CHECK ((perm_venda_alterar_valor_desconto_item = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_venda_alterar_valor_venda_item_check CHECK ((perm_venda_alterar_valor_venda_item = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_venda_autorizar_venda_check CHECK ((perm_venda_autorizar_venda = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_venda_cancelar_venda_check CHECK ((perm_venda_cancelar_venda = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_venda_criar_nova_venda_check CHECK ((perm_venda_criar_nova_venda = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_venda_desconto_acima_percentual_empr_check CHECK ((perm_venda_desconto_acima_percentual_empresa = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_venda_desconto_acima_percentual_peca_check CHECK ((perm_venda_desconto_acima_percentual_peca = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_venda_editar_item_venda_check CHECK ((perm_venda_editar_item_venda = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_venda_editar_venda_check CHECK ((perm_venda_editar_venda = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_venda_editar_venda_impressa_check CHECK ((perm_venda_editar_venda_impressa = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_venda_efetuar_venda_acima_limite_cre_check CHECK ((perm_venda_efetuar_venda_acima_limite_credito = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_venda_excluir_item_venda_check CHECK ((perm_venda_excluir_item_venda = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_venda_excluir_venda_cancelada_check CHECK ((perm_venda_excluir_venda_cancelada = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_venda_excluir_venda_check CHECK ((perm_venda_excluir_venda = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_venda_gerar_financeiro_check CHECK ((perm_venda_gerar_financeiro = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_venda_gerar_nota_fiscal_check CHECK ((perm_venda_gerar_nota_fiscal = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_venda_imprimir_venda_check CHECK ((perm_venda_imprimir_venda = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_venda_negociar_financeiro_check CHECK ((perm_venda_negociar_financeiro = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_venda_venda_direta_check CHECK ((perm_venda_venda_direta = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_venda_vender_item_abaixo_margem_lucr_check CHECK ((perm_venda_vender_item_abaixo_margem_lucro = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_venda_vincular_vendedor_usuario_loga_check CHECK ((perm_venda_vincular_vendedor_usuario_logado = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_venda_visualizar_item_venda_check CHECK ((perm_venda_visualizar_item_venda = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_venda_visualizar_vendas_check CHECK ((perm_venda_visualizar_vendas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_visualizacao_painel_financeiro_check CHECK ((perm_visualizacao_painel_financeiro = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_visualizacao_painel_gerencial_check CHECK ((perm_visualizacao_painel_gerencial = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_visualizacao_painel_orcamento_check CHECK ((perm_visualizacao_painel_orcamento = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_perm_visualizacao_painel_padrao_check CHECK ((perm_visualizacao_painel_padrao = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_ps_alt_estoque_check CHECK ((ps_alt_estoque = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_ps_calc_custo_check CHECK ((ps_calc_custo = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_ps_edit_prod_check CHECK ((ps_edit_prod = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_ps_edit_serv_check CHECK ((ps_edit_serv = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_ps_exc_prod_check CHECK ((ps_exc_prod = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_ps_exc_serv_check CHECK ((ps_exc_serv = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_ps_exp_serv_check CHECK ((ps_exp_serv = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_ps_inc_prod_check CHECK ((ps_inc_prod = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_ps_inc_serv_check CHECK ((ps_inc_serv = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_ps_listar_prod_check CHECK ((ps_listar_prod = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_ps_listar_serv_check CHECK ((ps_listar_serv = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_ps_ver_custo_check CHECK ((ps_ver_custo = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_rel_contas_check CHECK ((rel_contas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_rel_estoque_check CHECK ((rel_estoque = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_rel_estoque_sem_valor_check CHECK ((rel_estoque_sem_valor = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_rel_fluxo_caixa_check CHECK ((rel_fluxo_caixa = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_rel_graficos_check CHECK ((rel_graficos = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_rel_questionarios_check CHECK ((rel_questionarios = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_rel_uso_sistema_check CHECK ((rel_uso_sistema = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_rel_vendas_check CHECK ((rel_vendas = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_veiculo_criar_check CHECK ((veiculo_criar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_veiculo_editar_check CHECK ((veiculo_editar = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_veiculo_excluir_check CHECK ((veiculo_excluir = ANY (ARRAY['S'::bpchar, 'N'::bpchar]))),
    CONSTRAINT grupos_usuarios_veiculo_exportar_check CHECK ((veiculo_exportar = ANY (ARRAY['S'::bpchar, 'N'::bpchar])))
);

CREATE SEQUENCE public.grupos_usuarios_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.grupos_usuarios_id_seq OWNED BY public.grupos_usuarios.id;

CREATE SEQUENCE public.seq_horarios_trabalho
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.horarios_trabalho (
    id bigint DEFAULT nextval('public.seq_horarios_trabalho'::regclass) NOT NULL,
    funcionario_id bigint NOT NULL,
    tipo_horario character varying(20),
    segunda_entrada time without time zone,
    segunda_saida time without time zone,
    segunda_intervalo_inicio time without time zone,
    segunda_intervalo_fim time without time zone,
    terca_entrada time without time zone,
    terca_saida time without time zone,
    terca_intervalo_inicio time without time zone,
    terca_intervalo_fim time without time zone,
    quarta_entrada time without time zone,
    quarta_saida time without time zone,
    quarta_intervalo_inicio time without time zone,
    quarta_intervalo_fim time without time zone,
    quinta_entrada time without time zone,
    quinta_saida time without time zone,
    quinta_intervalo_inicio time without time zone,
    quinta_intervalo_fim time without time zone,
    sexta_entrada time without time zone,
    sexta_saida time without time zone,
    sexta_intervalo_inicio time without time zone,
    sexta_intervalo_fim time without time zone,
    sabado_entrada time without time zone,
    sabado_saida time without time zone,
    sabado_intervalo_inicio time without time zone,
    sabado_intervalo_fim time without time zone,
    domingo_entrada time without time zone,
    domingo_saida time without time zone,
    domingo_intervalo_inicio time without time zone,
    domingo_intervalo_fim time without time zone,
    carga_horaria_semanal integer DEFAULT 44,
    tolerancia_entrada_minutos integer DEFAULT 10,
    tolerancia_saida_minutos integer DEFAULT 10,
    data_inicio_vigencia date NOT NULL,
    data_fim_vigencia date,
    ativo boolean DEFAULT true,
    observacoes text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    CONSTRAINT chk_horarios_tipo CHECK (((tipo_horario)::text = ANY ((ARRAY['FIXO'::character varying, 'FLEXIVEL'::character varying, 'ESCALA'::character varying, 'PLANTAO'::character varying])::text[])))
);

CREATE TABLE public.informativos (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    data_informativo date NOT NULL,
    mensagem character varying(1000) NOT NULL,
    criador_id bigint NOT NULL,
    responsavel_id bigint NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT ck_informativos_mensagem_nao_vazia CHECK ((length(TRIM(BOTH FROM mensagem)) > 0))
);

CREATE TABLE public.informativos_destinatarios (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    informativo_id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    grupo_id bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL
);

CREATE SEQUENCE public.informativos_destinatarios_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.informativos_destinatarios_id_seq OWNED BY public.informativos_destinatarios.id;

CREATE SEQUENCE public.informativos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.informativos_id_seq OWNED BY public.informativos.id;

CREATE TABLE public.inspecao_evidencias (
    id bigint NOT NULL,
    inspecao_item_id bigint NOT NULL,
    nome_arquivo character varying(255) NOT NULL,
    tipo_conteudo character varying(120) NOT NULL,
    tamanho_bytes bigint NOT NULL,
    conteudo bytea NOT NULL,
    criado_por bigint,
    data_cadastro timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT inspecao_evidencias_tamanho_bytes_check CHECK (((tamanho_bytes > 0) AND (tamanho_bytes <= 10485760)))
);

CREATE SEQUENCE public.inspecao_evidencias_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.inspecao_evidencias_id_seq OWNED BY public.inspecao_evidencias.id;

CREATE TABLE public.inspecao_itens (
    id bigint NOT NULL,
    inspecao_id bigint NOT NULL,
    item_modelo_id bigint,
    descricao character varying(255) NOT NULL,
    prioridade character varying(10) NOT NULL,
    resultado character varying(10) DEFAULT 'PENDENTE'::character varying NOT NULL,
    observacao text,
    produto_id bigint,
    servico_id bigint,
    quantidade_produto numeric(10,2) DEFAULT 1 NOT NULL,
    valor_produto numeric(12,2) DEFAULT 0 NOT NULL,
    quantidade_servico numeric(10,2) DEFAULT 1 NOT NULL,
    valor_servico numeric(12,2) DEFAULT 0 NOT NULL,
    ordem integer NOT NULL,
    criado_por bigint,
    atualizado_por bigint,
    data_cadastro timestamp with time zone DEFAULT now() NOT NULL,
    data_atualizacao timestamp with time zone DEFAULT now() NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT inspecao_itens_prioridade_check CHECK (((prioridade)::text = ANY ((ARRAY['ALTA'::character varying, 'MEDIA'::character varying, 'BAIXA'::character varying])::text[]))),
    CONSTRAINT inspecao_itens_resultado_check CHECK (((resultado)::text = ANY ((ARRAY['PENDENTE'::character varying, 'OK'::character varying, 'NAO_OK'::character varying])::text[])))
);

CREATE SEQUENCE public.inspecao_itens_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.inspecao_itens_id_seq OWNED BY public.inspecao_itens.id;

CREATE TABLE public.inspecoes_veiculos (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    veiculo_id bigint NOT NULL,
    checklist_id bigint NOT NULL,
    nome_checklist_snapshot character varying(255) NOT NULL,
    versao_template integer DEFAULT 0 NOT NULL,
    origem character varying(20) NOT NULL,
    status character varying(20) NOT NULL,
    prioridade character varying(20) NOT NULL,
    inspetor character varying(120) NOT NULL,
    revisor character varying(120),
    prazo timestamp with time zone,
    visibilidade character varying(30) NOT NULL,
    observacoes text,
    token_compartilhamento uuid,
    token_expira_em timestamp with time zone,
    resposta_cliente character varying(20),
    assinatura_cliente text,
    assinatura_registrada_em timestamp with time zone,
    resposta_ip character varying(45),
    ordem_servico_id bigint,
    data_fechamento timestamp with time zone,
    criado_por bigint,
    atualizado_por bigint,
    data_cadastro timestamp with time zone DEFAULT now() NOT NULL,
    data_atualizacao timestamp with time zone DEFAULT now() NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT inspecoes_veiculos_origem_check CHECK (((origem)::text = ANY ((ARRAY['CHECK_IN'::character varying, 'OS'::character varying, 'ORCAMENTO'::character varying, 'VEICULO'::character varying])::text[]))),
    CONSTRAINT inspecoes_veiculos_prioridade_check CHECK (((prioridade)::text = ANY ((ARRAY['NORMAL'::character varying, 'PRIORITARIA'::character varying, 'URGENTE'::character varying])::text[]))),
    CONSTRAINT inspecoes_veiculos_resposta_cliente_check CHECK (((resposta_cliente)::text = ANY ((ARRAY['APROVADO'::character varying, 'RECUSADO'::character varying])::text[]))),
    CONSTRAINT inspecoes_veiculos_status_check CHECK (((status)::text = ANY ((ARRAY['PENDENTE'::character varying, 'EM_EXECUCAO'::character varying, 'EM_REVISAO'::character varying, 'CONCLUIDA'::character varying, 'RECUSADA'::character varying])::text[]))),
    CONSTRAINT inspecoes_veiculos_visibilidade_check CHECK (((visibilidade)::text = ANY ((ARRAY['INTERNA'::character varying, 'CLIENTE_APOS_REVISAO'::character varying])::text[])))
);

CREATE SEQUENCE public.inspecoes_veiculos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.inspecoes_veiculos_id_seq OWNED BY public.inspecoes_veiculos.id;

CREATE SEQUENCE public.seq_integracoes_ativas
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.integracoes_ativas (
    id bigint DEFAULT nextval('public.seq_integracoes_ativas'::regclass) NOT NULL,
    empresa_id bigint,
    nome_integracao character varying(100) NOT NULL,
    tipo_integracao character varying(20),
    categoria character varying(20),
    sistema_externo character varying(100) NOT NULL,
    versao_api character varying(20),
    url_base character varying(500),
    endpoint_principal character varying(500),
    metodo_autenticacao character varying(20),
    credenciais_acesso text,
    headers_padrao text,
    parametros_padrao text,
    timeout_requisicao integer DEFAULT 30,
    retry_attempts integer DEFAULT 3,
    intervalo_retry integer DEFAULT 5,
    rate_limit_por_minuto integer,
    ativa boolean DEFAULT true,
    ambiente character varying(20),
    logs_habilitados boolean DEFAULT true,
    nivel_log character varying(10),
    webhook_url character varying(500),
    webhook_eventos text,
    webhook_secret character varying(255),
    mapeamento_campos text,
    transformacoes_dados text,
    validacoes_ativas text,
    frequencia_sincronizacao character varying(20),
    proximo_sync timestamp without time zone,
    ultima_sincronizacao timestamp without time zone,
    total_requisicoes bigint DEFAULT 0,
    total_erros bigint DEFAULT 0,
    uptime_percentual numeric(5,2),
    observacoes text,
    configurada_por bigint,
    data_configuracao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT integracoes_ativas_ambiente_check CHECK (((ambiente)::text = ANY ((ARRAY['PRODUCAO'::character varying, 'HOMOLOGACAO'::character varying, 'DESENVOLVIMENTO'::character varying])::text[]))),
    CONSTRAINT integracoes_ativas_categoria_check CHECK (((categoria)::text = ANY ((ARRAY['FISCAL'::character varying, 'BANCARIA'::character varying, 'PAGAMENTO'::character varying, 'COMUNICACAO'::character varying, 'ERP'::character varying, 'CRM'::character varying, 'OUTROS'::character varying])::text[]))),
    CONSTRAINT integracoes_ativas_frequencia_sincronizacao_check CHECK (((frequencia_sincronizacao)::text = ANY ((ARRAY['TEMPO_REAL'::character varying, 'MINUTO'::character varying, 'HORA'::character varying, 'DIA'::character varying, 'MANUAL'::character varying])::text[]))),
    CONSTRAINT integracoes_ativas_metodo_autenticacao_check CHECK (((metodo_autenticacao)::text = ANY ((ARRAY['API_KEY'::character varying, 'OAUTH2'::character varying, 'JWT'::character varying, 'BASIC'::character varying, 'BEARER'::character varying, 'CUSTOM'::character varying])::text[]))),
    CONSTRAINT integracoes_ativas_nivel_log_check CHECK (((nivel_log)::text = ANY ((ARRAY['DEBUG'::character varying, 'INFO'::character varying, 'WARN'::character varying, 'ERROR'::character varying])::text[]))),
    CONSTRAINT integracoes_ativas_tipo_integracao_check CHECK (((tipo_integracao)::text = ANY ((ARRAY['API_REST'::character varying, 'WEBHOOK'::character varying, 'FTP'::character varying, 'EMAIL'::character varying, 'ARQUIVO'::character varying, 'DATABASE'::character varying])::text[])))
);

CREATE SEQUENCE public.inventarios_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.inventarios (
    id bigint DEFAULT nextval('public.inventarios_seq'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    codigo character varying(30) NOT NULL,
    descricao character varying(255) NOT NULL,
    tipo_inventario character varying(20),
    data_inicio date NOT NULL,
    data_fim date,
    status character varying(20) DEFAULT 'PLANEJADO'::character varying NOT NULL,
    total_itens_planejados integer,
    total_itens_contados integer,
    total_divergencias integer,
    valor_total_sistema numeric(15,2),
    valor_total_contado numeric(15,2),
    diferenca_valor numeric(15,2),
    observacoes text,
    finalizado_por bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    atualizado_por bigint,
    versao integer DEFAULT 0,
    CONSTRAINT inventarios_status_check CHECK (((status)::text = ANY ((ARRAY['PLANEJADO'::character varying, 'EM_ANDAMENTO'::character varying, 'FINALIZADO'::character varying, 'CANCELADO'::character varying])::text[]))),
    CONSTRAINT inventarios_tipo_inventario_check CHECK (((tipo_inventario)::text = ANY ((ARRAY['GERAL'::character varying, 'PARCIAL'::character varying, 'CICLICO'::character varying, 'EMERGENCIAL'::character varying])::text[])))
);

CREATE TABLE public.it_checklist (
    id bigint NOT NULL,
    id_check_list bigint NOT NULL,
    ds_itchecklist character varying(255) NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0,
    prioridade character varying(10) DEFAULT 'ALTA'::character varying NOT NULL,
    produto_id bigint,
    servico_id bigint,
    CONSTRAINT ck_it_checklist_prioridade CHECK (((prioridade)::text = ANY ((ARRAY['ALTA'::character varying, 'MEDIA'::character varying, 'BAIXA'::character varying])::text[])))
);

CREATE SEQUENCE public.it_checklist_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.it_checklist_id_seq OWNED BY public.it_checklist.id;

CREATE SEQUENCE public.seq_it_questionario_id
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.it_questionario (
    id bigint DEFAULT nextval('public.seq_it_questionario_id'::regclass) NOT NULL,
    id_questionario bigint NOT NULL,
    ds_itquestionario character varying(255) NOT NULL,
    tp_itquestionario character varying(2) NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0,
    CONSTRAINT ck_it_questionario_tipo CHECK (((tp_itquestionario)::text = ANY ((ARRAY['SN'::character varying, 'AV'::character varying, 'AB'::character varying, 'UE'::character varying, 'ME'::character varying, 'CL'::character varying, 'CO'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_it_questionario_opcoes_id
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.it_questionario_opcoes (
    id bigint DEFAULT nextval('public.seq_it_questionario_opcoes_id'::regclass) NOT NULL,
    pergunta_id bigint NOT NULL,
    ds_opcao character varying(120) NOT NULL,
    sequencia integer NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL
);

CREATE SEQUENCE public.itens_cotacao_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.itens_cotacao (
    id bigint DEFAULT nextval('public.itens_cotacao_seq'::regclass) NOT NULL,
    cotacao_id bigint NOT NULL,
    produto_id bigint,
    ordem_servico_id bigint,
    numero_os character varying(30),
    tipo_item character varying(10) NOT NULL,
    descricao text NOT NULL,
    codigo_interno character varying(50),
    fabricante character varying(255),
    marca_modelo character varying(255),
    quantidade numeric(12,2) DEFAULT 1 NOT NULL,
    ordem integer DEFAULT 0 NOT NULL,
    criado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT itens_cotacao_quantidade_check CHECK ((quantidade > (0)::numeric)),
    CONSTRAINT itens_cotacao_tipo_item_check CHECK (((tipo_item)::text = ANY ((ARRAY['PECA'::character varying, 'INSUMO'::character varying, 'SERVICO'::character varying])::text[])))
);

CREATE TABLE public.itens_devolvidos_fornecedor (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    fornecedor_id bigint NOT NULL,
    pedido_id bigint NOT NULL,
    produto_id bigint NOT NULL,
    chave_nfe character varying(44),
    quantidade numeric(12,2) NOT NULL,
    valor numeric(12,2) NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_devolucao_fornecedor_qtd CHECK ((quantidade > (0)::numeric)),
    CONSTRAINT ck_devolucao_fornecedor_valor CHECK ((valor >= (0)::numeric))
);

CREATE SEQUENCE public.itens_devolvidos_fornecedor_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.itens_devolvidos_fornecedor_id_seq OWNED BY public.itens_devolvidos_fornecedor.id;

CREATE TABLE public.itens_entregas_materiais (
    id bigint NOT NULL,
    entrega_id bigint NOT NULL,
    produto_id bigint NOT NULL,
    item_os_produto_id bigint,
    ordem_servico_id bigint,
    item_entrega_origem_id bigint,
    tipo_produto character varying(12) NOT NULL,
    numero_os character varying(20),
    descricao character varying(255) NOT NULL,
    codigo_interno character varying(50),
    placa character varying(12),
    quantidade_solicitada numeric(10,2),
    quantidade numeric(10,2) NOT NULL,
    valor_unitario numeric(10,4) DEFAULT 0 NOT NULL,
    CONSTRAINT itens_entregas_materiais_quantidade_check CHECK ((quantidade > (0)::numeric)),
    CONSTRAINT itens_entregas_materiais_tipo_produto_check CHECK (((tipo_produto)::text = ANY ((ARRAY['PECA'::character varying, 'INSUMO'::character varying])::text[])))
);

CREATE SEQUENCE public.itens_entregas_materiais_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.itens_entregas_materiais_id_seq OWNED BY public.itens_entregas_materiais.id;

CREATE SEQUENCE public.itens_inventario_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.itens_inventario (
    id bigint DEFAULT nextval('public.itens_inventario_seq'::regclass) NOT NULL,
    inventario_id bigint NOT NULL,
    produto_id bigint NOT NULL,
    localizacao_id bigint,
    lote_numero character varying(50),
    quantidade_sistema numeric(10,2) NOT NULL,
    quantidade_contada numeric(10,2),
    diferenca numeric(10,2),
    valor_unitario numeric(10,4),
    valor_total_sistema numeric(15,2),
    valor_total_contado numeric(15,2),
    diferenca_valor numeric(15,2),
    status character varying(20) DEFAULT 'PENDENTE'::character varying,
    motivo_diferenca text,
    observacoes text,
    usuario_contagem bigint,
    data_contagem timestamp without time zone,
    usuario_conferencia bigint,
    data_conferencia timestamp without time zone,
    foto_comprovante_url character varying(500),
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    CONSTRAINT itens_inventario_status_check CHECK (((status)::text = ANY ((ARRAY['PENDENTE'::character varying, 'CONTADO'::character varying, 'CONFERIDO'::character varying, 'AJUSTADO'::character varying])::text[])))
);

CREATE TABLE public.itens_kits_produtos_servicos (
    id bigint NOT NULL,
    kit_id bigint NOT NULL,
    tipo_item character varying(10) NOT NULL,
    produto_id bigint,
    servico_id bigint,
    quantidade numeric(12,3) DEFAULT 1 NOT NULL,
    acrescimo_percentual numeric(7,2) DEFAULT 0 NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT itens_kits_produtos_servicos_check CHECK (((((tipo_item)::text = 'PECA'::text) AND (produto_id IS NOT NULL) AND (servico_id IS NULL)) OR (((tipo_item)::text = 'SERVICO'::text) AND (servico_id IS NOT NULL) AND (produto_id IS NULL)))),
    CONSTRAINT itens_kits_produtos_servicos_quantidade_check CHECK ((quantidade > (0)::numeric)),
    CONSTRAINT itens_kits_produtos_servicos_tipo_item_check CHECK (((tipo_item)::text = ANY ((ARRAY['PECA'::character varying, 'SERVICO'::character varying])::text[])))
);

CREATE SEQUENCE public.itens_kits_produtos_servicos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.itens_kits_produtos_servicos_id_seq OWNED BY public.itens_kits_produtos_servicos.id;

CREATE TABLE public.itens_lancamento_compra (
    id bigint NOT NULL,
    lancamento_id bigint NOT NULL,
    produto_id bigint,
    numero_os character varying(60),
    codigo_produto_fornecedor character varying(100),
    codigo_barras character varying(60),
    descricao character varying(500) NOT NULL,
    ncm character varying(20),
    cfop character varying(10),
    unidade character varying(20),
    quantidade numeric(14,4) DEFAULT 0 NOT NULL,
    valor_unitario numeric(14,4) DEFAULT 0 NOT NULL,
    desconto numeric(14,2) DEFAULT 0 NOT NULL,
    valor_total numeric(14,2) DEFAULT 0 NOT NULL,
    fabricante character varying(255),
    regime_tributario character varying(40),
    cst_icms character varying(10),
    origem_icms character varying(10),
    modalidade_bc_icms character varying(10),
    reducao_bc_icms numeric(14,4),
    base_calculo_icms numeric(14,2),
    aliquota_icms numeric(9,4),
    valor_icms numeric(14,2),
    base_calculo_fcp numeric(14,2),
    aliquota_fcp numeric(9,4),
    valor_fcp numeric(14,2),
    valor_icms_desonerado numeric(14,2),
    motivo_desoneracao_icms character varying(10),
    modalidade_bc_icms_st character varying(10),
    mva_icms_st numeric(9,4),
    reducao_bc_icms_st numeric(9,4),
    base_calculo_fcp_st numeric(14,2),
    aliquota_fcp_st numeric(9,4),
    valor_fcp_st numeric(14,2),
    base_icms_st_retido numeric(14,2),
    valor_icms_st_retido numeric(14,2),
    cst_ipi character varying(10),
    aliquota_ipi numeric(9,4),
    base_calculo_ipi numeric(14,2),
    valor_ipi numeric(14,2),
    cst_pis character varying(10),
    tipo_calculo_pis character varying(30),
    aliquota_pis numeric(9,4),
    base_calculo_pis numeric(14,2),
    valor_unidade_pis numeric(14,4),
    valor_total_pis numeric(14,2),
    tipo_calculo_pis_st character varying(30),
    aliquota_pis_st numeric(9,4),
    base_calculo_pis_st numeric(14,2),
    valor_unidade_pis_st numeric(14,4),
    valor_total_pis_st numeric(14,2),
    cst_cofins character varying(10),
    tipo_calculo_cofins character varying(30),
    aliquota_cofins numeric(9,4),
    base_calculo_cofins numeric(14,2),
    valor_unidade_cofins numeric(14,4),
    valor_total_cofins numeric(14,2),
    tipo_calculo_cofins_st character varying(30),
    aliquota_cofins_st numeric(9,4),
    base_calculo_cofins_st numeric(14,2),
    valor_unidade_cofins_st numeric(14,4),
    valor_total_cofins_st numeric(14,2),
    aliquota_icms_fcp_interestadual numeric(9,4),
    base_icms_interestadual numeric(14,2),
    aliquota_icms_uf_destino numeric(9,4),
    aliquota_icms_interestadual numeric(9,4),
    percentual_partilha_icms numeric(9,4),
    valor_icms_destinatario numeric(14,2),
    valor_icms_remetente numeric(14,2),
    valor_icms_fcp_interestadual numeric(14,2),
    CONSTRAINT ck_item_compra_pis_cofins_interestadual_nao_negativos CHECK (((COALESCE(aliquota_pis, (0)::numeric) >= (0)::numeric) AND (COALESCE(base_calculo_pis, (0)::numeric) >= (0)::numeric) AND (COALESCE(valor_unidade_pis, (0)::numeric) >= (0)::numeric) AND (COALESCE(valor_total_pis, (0)::numeric) >= (0)::numeric) AND (COALESCE(aliquota_pis_st, (0)::numeric) >= (0)::numeric) AND (COALESCE(base_calculo_pis_st, (0)::numeric) >= (0)::numeric) AND (COALESCE(valor_unidade_pis_st, (0)::numeric) >= (0)::numeric) AND (COALESCE(valor_total_pis_st, (0)::numeric) >= (0)::numeric) AND (COALESCE(aliquota_cofins, (0)::numeric) >= (0)::numeric) AND (COALESCE(base_calculo_cofins, (0)::numeric) >= (0)::numeric) AND (COALESCE(valor_unidade_cofins, (0)::numeric) >= (0)::numeric) AND (COALESCE(valor_total_cofins, (0)::numeric) >= (0)::numeric) AND (COALESCE(aliquota_cofins_st, (0)::numeric) >= (0)::numeric) AND (COALESCE(base_calculo_cofins_st, (0)::numeric) >= (0)::numeric) AND (COALESCE(valor_unidade_cofins_st, (0)::numeric) >= (0)::numeric) AND (COALESCE(valor_total_cofins_st, (0)::numeric) >= (0)::numeric) AND (COALESCE(aliquota_icms_fcp_interestadual, (0)::numeric) >= (0)::numeric) AND (COALESCE(base_icms_interestadual, (0)::numeric) >= (0)::numeric) AND (COALESCE(aliquota_icms_uf_destino, (0)::numeric) >= (0)::numeric) AND (COALESCE(aliquota_icms_interestadual, (0)::numeric) >= (0)::numeric) AND (COALESCE(percentual_partilha_icms, (0)::numeric) >= (0)::numeric) AND (COALESCE(valor_icms_destinatario, (0)::numeric) >= (0)::numeric) AND (COALESCE(valor_icms_remetente, (0)::numeric) >= (0)::numeric) AND (COALESCE(valor_icms_fcp_interestadual, (0)::numeric) >= (0)::numeric))),
    CONSTRAINT ck_item_compra_tributos_nao_negativos CHECK (((COALESCE(reducao_bc_icms, (0)::numeric) >= (0)::numeric) AND (COALESCE(base_calculo_icms, (0)::numeric) >= (0)::numeric) AND (COALESCE(aliquota_icms, (0)::numeric) >= (0)::numeric) AND (COALESCE(valor_icms, (0)::numeric) >= (0)::numeric) AND (COALESCE(base_calculo_fcp, (0)::numeric) >= (0)::numeric) AND (COALESCE(aliquota_fcp, (0)::numeric) >= (0)::numeric) AND (COALESCE(valor_fcp, (0)::numeric) >= (0)::numeric) AND (COALESCE(valor_icms_desonerado, (0)::numeric) >= (0)::numeric) AND (COALESCE(mva_icms_st, (0)::numeric) >= (0)::numeric) AND (COALESCE(reducao_bc_icms_st, (0)::numeric) >= (0)::numeric) AND (COALESCE(base_calculo_fcp_st, (0)::numeric) >= (0)::numeric) AND (COALESCE(aliquota_fcp_st, (0)::numeric) >= (0)::numeric) AND (COALESCE(valor_fcp_st, (0)::numeric) >= (0)::numeric) AND (COALESCE(base_icms_st_retido, (0)::numeric) >= (0)::numeric) AND (COALESCE(valor_icms_st_retido, (0)::numeric) >= (0)::numeric) AND (COALESCE(aliquota_ipi, (0)::numeric) >= (0)::numeric) AND (COALESCE(base_calculo_ipi, (0)::numeric) >= (0)::numeric) AND (COALESCE(valor_ipi, (0)::numeric) >= (0)::numeric))),
    CONSTRAINT ck_itens_lancamento_compra_quantidade CHECK ((quantidade >= (0)::numeric)),
    CONSTRAINT ck_itens_lancamento_compra_valores CHECK (((valor_unitario >= (0)::numeric) AND (desconto >= (0)::numeric) AND (valor_total >= (0)::numeric)))
);

CREATE SEQUENCE public.itens_lancamento_compra_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.itens_lancamento_compra_id_seq OWNED BY public.itens_lancamento_compra.id;

CREATE SEQUENCE public.seq_itens_os_produtos
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.itens_os_produtos (
    id bigint DEFAULT nextval('public.seq_itens_os_produtos'::regclass) NOT NULL,
    ordem_servico_id bigint NOT NULL,
    produto_id bigint,
    descricao text,
    quantidade numeric(10,2) NOT NULL,
    valor_unitario numeric(10,4) NOT NULL,
    valor_total numeric(10,2) NOT NULL,
    desconto_percentual numeric(5,2) DEFAULT 0,
    desconto_valor numeric(10,2) DEFAULT 0,
    valor_final numeric(10,2) NOT NULL,
    lote_numero character varying(50),
    localizacao_estoque_id bigint,
    quantidade_reservada numeric(10,2),
    quantidade_utilizada numeric(10,2),
    data_reserva timestamp without time zone,
    data_utilizacao timestamp without time zone,
    fornecedor_id bigint,
    preco_custo numeric(10,4),
    margem_lucro_realizada numeric(5,2),
    garantia_meses integer DEFAULT 0,
    numero_serie character varying(100),
    observacoes text,
    aprovado_cliente boolean DEFAULT false,
    data_aprovacao_cliente timestamp without time zone,
    devolvido boolean DEFAULT false,
    quantidade_devolvida numeric(10,2) DEFAULT 0,
    motivo_devolucao text,
    versao integer DEFAULT 0,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    empresa_id bigint
);

CREATE SEQUENCE public.seq_itens_os_servicos
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.itens_os_servicos (
    id bigint DEFAULT nextval('public.seq_itens_os_servicos'::regclass) NOT NULL,
    ordem_servico_id bigint NOT NULL,
    servico_id bigint,
    descricao text,
    quantidade numeric(8,2) DEFAULT 1,
    valor_unitario numeric(10,2) NOT NULL,
    valor_total numeric(10,2) NOT NULL,
    desconto_percentual numeric(5,2) DEFAULT 0,
    desconto_valor numeric(10,2) DEFAULT 0,
    valor_final numeric(10,2) NOT NULL,
    mecanico_executor_id bigint,
    tempo_execucao_previsto integer,
    tempo_execucao_real integer,
    data_inicio_execucao timestamp without time zone,
    data_fim_execucao timestamp without time zone,
    status_execucao character varying(20),
    garantia_dias integer DEFAULT 90,
    observacoes text,
    aprovado_cliente boolean DEFAULT false,
    data_aprovacao_cliente timestamp without time zone,
    comissao_percentual numeric(5,2),
    comissao_valor numeric(10,2),
    ordem_execucao integer DEFAULT 0,
    versao integer DEFAULT 0,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    empresa_id bigint,
    CONSTRAINT chk_itens_os_servicos_status CHECK (((status_execucao)::text = ANY ((ARRAY['PENDENTE'::character varying, 'EM_EXECUCAO'::character varying, 'CONCLUIDO'::character varying, 'CANCELADO'::character varying])::text[])))
);

CREATE TABLE public.itens_pedido_fornecedor (
    id bigint NOT NULL,
    pedido_id bigint NOT NULL,
    produto_id bigint NOT NULL,
    quantidade numeric(10,2) NOT NULL,
    preco_unitario numeric(10,2) NOT NULL,
    subtotal numeric(10,2),
    empresa_id bigint NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL
);

CREATE SEQUENCE public.itens_pedido_fornecedor_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.itens_pedido_fornecedor_id_seq OWNED BY public.itens_pedido_fornecedor.id;

CREATE TABLE public.itens_proposta_orcamento (
    id bigint NOT NULL,
    proposta_id bigint NOT NULL,
    item_pai_id bigint,
    tipo_item character varying(16) NOT NULL,
    servico_id bigint,
    produto_id bigint,
    descricao character varying(500) NOT NULL,
    quantidade numeric(10,2) DEFAULT 1 NOT NULL,
    valor_unitario numeric(12,4) DEFAULT 0 NOT NULL,
    desconto_percentual numeric(5,2) DEFAULT 0 NOT NULL,
    desconto_valor numeric(12,2) DEFAULT 0 NOT NULL,
    valor_final numeric(12,2) DEFAULT 0 NOT NULL,
    tempo_previsto_minutos integer,
    temporario boolean DEFAULT false NOT NULL,
    resposta_cliente character varying(16) DEFAULT 'PENDENTE'::character varying NOT NULL,
    motivo_rejeicao text,
    ordem integer DEFAULT 0 NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT ck_itens_proposta_catalogo CHECK ((((temporario = true) AND (servico_id IS NULL) AND (produto_id IS NULL)) OR ((temporario = false) AND ((((tipo_item)::text = 'SERVICO'::text) AND (servico_id IS NOT NULL) AND (produto_id IS NULL)) OR (((tipo_item)::text = 'PECA'::text) AND (produto_id IS NOT NULL) AND (servico_id IS NULL)))))),
    CONSTRAINT ck_itens_proposta_quantidade CHECK ((quantidade > (0)::numeric)),
    CONSTRAINT ck_itens_proposta_resposta CHECK (((resposta_cliente)::text = ANY ((ARRAY['PENDENTE'::character varying, 'APROVADO'::character varying, 'REJEITADO'::character varying])::text[]))),
    CONSTRAINT ck_itens_proposta_tipo CHECK (((tipo_item)::text = ANY ((ARRAY['SERVICO'::character varying, 'PECA'::character varying])::text[]))),
    CONSTRAINT ck_itens_proposta_valores CHECK (((valor_unitario >= (0)::numeric) AND ((desconto_percentual >= (0)::numeric) AND (desconto_percentual <= (100)::numeric)) AND (desconto_valor >= (0)::numeric) AND (valor_final >= (0)::numeric)))
);

ALTER TABLE public.itens_proposta_orcamento ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.itens_proposta_orcamento_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

CREATE TABLE public.kits_produtos_servicos (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    descricao character varying(255) NOT NULL,
    acrescimo_percentual numeric(7,2) DEFAULT 0 NOT NULL,
    ativo boolean DEFAULT true NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL
);

CREATE SEQUENCE public.kits_produtos_servicos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.kits_produtos_servicos_id_seq OWNED BY public.kits_produtos_servicos.id;

CREATE SEQUENCE public.seq_kpis_oficina
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.kpis_oficina (
    id bigint DEFAULT nextval('public.seq_kpis_oficina'::regclass) NOT NULL,
    empresa_id bigint,
    nome_kpi character varying(100) NOT NULL,
    categoria character varying(50),
    descricao text,
    formula_calculo text,
    valor_atual numeric(15,4),
    valor_meta numeric(15,4),
    valor_periodo_anterior numeric(15,4),
    unidade_medida character varying(20),
    frequencia_calculo character varying(20),
    periodo_referencia character varying(20) NOT NULL,
    data_calculo timestamp without time zone NOT NULL,
    percentual_meta_atingido numeric(8,4),
    variacao_periodo_anterior numeric(8,4),
    tendencia character varying(20),
    cor_indicador character varying(7),
    origem_dados text,
    observacoes text,
    ativo boolean DEFAULT true,
    ordem_exibicao integer DEFAULT 0,
    dashboard_publico boolean DEFAULT false,
    calculado_automaticamente boolean DEFAULT true,
    data_proxima_atualizacao timestamp without time zone,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT kpis_oficina_frequencia_calculo_check CHECK (((frequencia_calculo)::text = ANY ((ARRAY['DIARIO'::character varying, 'SEMANAL'::character varying, 'MENSAL'::character varying, 'TRIMESTRAL'::character varying, 'ANUAL'::character varying])::text[]))),
    CONSTRAINT kpis_oficina_tendencia_check CHECK (((tendencia)::text = ANY ((ARRAY['POSITIVA'::character varying, 'NEGATIVA'::character varying, 'ESTAVEL'::character varying])::text[])))
);

CREATE TABLE public.lancamentos_compra (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    fornecedor_id bigint,
    situacao character varying(20) DEFAULT 'ABERTA'::character varying NOT NULL,
    numero_documento character varying(60),
    serie_documento character varying(30),
    modelo_documento character varying(10),
    chave_nfe character varying(44),
    data_emissao date,
    data_lancamento date DEFAULT CURRENT_DATE NOT NULL,
    data_saida date,
    valor_total numeric(14,2) DEFAULT 0 NOT NULL,
    cnpj_fornecedor character varying(14),
    nome_fornecedor character varying(255),
    xml_nome_arquivo character varying(255),
    xml_conteudo text,
    agrupamento_id bigint,
    criado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    atualizado_em timestamp without time zone,
    dados_adicionais text,
    destino_operacao character varying(120) DEFAULT '1 - Operação interna'::character varying NOT NULL,
    tipo_documento character varying(120),
    tipo_frete character varying(80) DEFAULT 'Destinatário'::character varying NOT NULL,
    nota_fiscal_frete boolean DEFAULT false NOT NULL,
    frete_despesas_base_icms_st boolean DEFAULT false NOT NULL,
    frete_despesas_base_ipi boolean DEFAULT false NOT NULL,
    deduzir_icms_desonerado boolean DEFAULT false NOT NULL,
    despesas_individualizadas boolean DEFAULT false NOT NULL,
    valor_frete numeric(14,2) DEFAULT 0 NOT NULL,
    valor_despesas numeric(14,2) DEFAULT 0 NOT NULL,
    valor_desconto numeric(14,2) DEFAULT 0 NOT NULL,
    tipo_ente_governamental character varying(120),
    tipo_operacao_governamental character varying(120),
    autorizada_em timestamp without time zone,
    atualizar_preco_itens boolean DEFAULT false NOT NULL,
    CONSTRAINT ck_lancamentos_compra_situacao CHECK (((situacao)::text = ANY ((ARRAY['ABERTA'::character varying, 'AUTORIZADA'::character varying, 'CANCELADA'::character varying])::text[]))),
    CONSTRAINT ck_lancamentos_compra_valor CHECK ((valor_total >= (0)::numeric)),
    CONSTRAINT ck_lancamentos_compra_valores_adicionais CHECK (((valor_frete >= (0)::numeric) AND (valor_despesas >= (0)::numeric) AND (valor_desconto >= (0)::numeric)))
);

CREATE SEQUENCE public.lancamentos_compra_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.lancamentos_compra_id_seq OWNED BY public.lancamentos_compra.id;

CREATE TABLE public.localizacoes_empresa (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    descricao character varying(255) NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0
);

CREATE SEQUENCE public.localizacoes_empresa_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.localizacoes_empresa_id_seq OWNED BY public.localizacoes_empresa.id;

CREATE SEQUENCE public.localizacoes_estoque_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.localizacoes_estoque (
    id bigint DEFAULT nextval('public.localizacoes_estoque_seq'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    codigo character varying(20) NOT NULL,
    nome character varying(100) NOT NULL,
    descricao text,
    tipo_localizacao character varying(20),
    setor character varying(50),
    corredor character varying(10),
    prateleira character varying(10),
    posicao character varying(10),
    capacidade_maxima numeric(10,2),
    temperatura_controlada boolean DEFAULT false,
    temperatura_min numeric(4,1),
    temperatura_max numeric(4,1),
    umidade_controlada boolean DEFAULT false,
    umidade_min numeric(5,2),
    umidade_max numeric(5,2),
    acesso_restrito boolean DEFAULT false,
    usuarios_acesso jsonb,
    observacoes text,
    ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    atualizado_por bigint,
    versao integer DEFAULT 0,
    CONSTRAINT localizacoes_estoque_tipo_localizacao_check CHECK (((tipo_localizacao)::text = ANY ((ARRAY['PRATELEIRA'::character varying, 'GAVETA'::character varying, 'ARMARIO'::character varying, 'AREA'::character varying, 'DEPOSITO'::character varying, 'VITRINE'::character varying, 'OUTROS'::character varying])::text[])))
);

CREATE TABLE public.logs_acesso (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    usuario_id bigint,
    email_tentativa character varying(255),
    tipo_evento character varying(50) NOT NULL,
    ip_address character varying(45),
    user_agent character varying(500),
    detalhes text,
    data_evento timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL
);

CREATE SEQUENCE public.logs_acesso_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.logs_acesso_id_seq OWNED BY public.logs_acesso.id;

CREATE SEQUENCE public.seq_logs_alteracoes
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.logs_alteracoes (
    id bigint DEFAULT nextval('public.seq_logs_alteracoes'::regclass) NOT NULL,
    empresa_id bigint,
    tabela_afetada character varying(100) NOT NULL,
    registro_id bigint NOT NULL,
    operacao character varying(10),
    campos_alterados text,
    valores_antigos text,
    valores_novos text,
    usuario_responsavel bigint NOT NULL,
    ip_origem character varying(45),
    user_agent text,
    motivo_alteracao text,
    contexto_operacao character varying(255),
    dados_adicionais text,
    checkpoint_antes text,
    checkpoint_depois text,
    reversivel boolean DEFAULT false,
    comando_reversao text,
    data_alteracao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    auditado boolean DEFAULT false,
    data_auditoria timestamp without time zone,
    auditor_responsavel bigint,
    observacoes_auditoria text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT logs_alteracoes_operacao_check CHECK (((operacao)::text = ANY ((ARRAY['INSERT'::character varying, 'UPDATE'::character varying, 'DELETE'::character varying, 'SELECT'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_logs_integracoes
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.logs_integracoes (
    id bigint DEFAULT nextval('public.seq_logs_integracoes'::regclass) NOT NULL,
    integracao_id bigint,
    tipo_operacao character varying(20),
    metodo_http character varying(10),
    url_requisicao character varying(500),
    headers_requisicao text,
    payload_requisicao text,
    status_http integer,
    tempo_resposta_ms integer,
    headers_resposta text,
    payload_resposta text,
    sucesso boolean NOT NULL,
    codigo_erro character varying(50),
    mensagem_erro text,
    stack_trace text,
    dados_processados integer,
    dados_erro integer,
    tentativa_numero integer DEFAULT 1,
    reprocessado boolean DEFAULT false,
    data_reprocessamento timestamp without time zone,
    contexto_adicional text,
    usuario_origem bigint,
    ip_origem character varying(45),
    user_agent text,
    correlacao_id character varying(100),
    data_requisicao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT logs_integracoes_tipo_operacao_check CHECK (((tipo_operacao)::text = ANY ((ARRAY['ENVIO'::character varying, 'RECEBIMENTO'::character varying, 'SINCRONIZACAO'::character varying, 'WEBHOOK'::character varying, 'AUTENTICACAO'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_logs_sistema
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.logs_sistema (
    id bigint DEFAULT nextval('public.seq_logs_sistema'::regclass) NOT NULL,
    empresa_id bigint,
    nivel_log character varying(10),
    categoria character varying(50) NOT NULL,
    modulo character varying(50) NOT NULL,
    funcao character varying(100),
    mensagem text NOT NULL,
    stack_trace text,
    dados_contexto text,
    usuario_id bigint,
    sessao_id character varying(100),
    ip_origem character varying(45),
    user_agent text,
    url_requisicao character varying(500),
    metodo_http character varying(10),
    tempo_resposta_ms integer,
    memoria_utilizada_mb numeric(8,2),
    cpu_utilizada_percent numeric(5,2),
    exception_class character varying(255),
    exception_message text,
    correlacao_id character varying(100),
    thread_id character varying(50),
    servidor character varying(100),
    versao_aplicacao character varying(20),
    data_ocorrencia timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    resolvido boolean DEFAULT false,
    data_resolucao timestamp without time zone,
    responsavel_resolucao bigint,
    observacoes_resolucao text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    nome_responsavel_resolucao character varying(255),
    CONSTRAINT logs_sistema_nivel_log_check CHECK (((nivel_log)::text = ANY ((ARRAY['DEBUG'::character varying, 'INFO'::character varying, 'WARN'::character varying, 'ERROR'::character varying, 'FATAL'::character varying])::text[])))
);

CREATE SEQUENCE public.lotes_produtos_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.lotes_produtos (
    id bigint DEFAULT nextval('public.lotes_produtos_seq'::regclass) NOT NULL,
    produto_id bigint NOT NULL,
    numero_lote character varying(50) NOT NULL,
    data_fabricacao date,
    data_validade date,
    quantidade_inicial numeric(10,2) NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone
);

CREATE SEQUENCE public.seq_mapeamentos_dados
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.mapeamentos_dados (
    id bigint DEFAULT nextval('public.seq_mapeamentos_dados'::regclass) NOT NULL,
    integracao_id bigint,
    entidade_origem character varying(100) NOT NULL,
    campo_origem character varying(100) NOT NULL,
    entidade_destino character varying(100) NOT NULL,
    campo_destino character varying(100) NOT NULL,
    tipo_transformacao character varying(20),
    regra_transformacao text,
    valor_padrao text,
    obrigatorio boolean DEFAULT false,
    validacao_formato character varying(255),
    validacao_regex character varying(255),
    erro_transformacao text,
    ativo boolean DEFAULT true,
    ordem_processamento integer DEFAULT 0,
    observacoes text,
    criado_por bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT mapeamentos_dados_tipo_transformacao_check CHECK (((tipo_transformacao)::text = ANY ((ARRAY['DIRETO'::character varying, 'FORMATACAO'::character varying, 'CONVERSAO'::character varying, 'CALCULO'::character varying, 'LOOKUP'::character varying, 'CONDICIONAL'::character varying])::text[])))
);

CREATE TABLE public.marcas_veiculos (
    id bigint NOT NULL,
    nome character varying(100) NOT NULL,
    data_cadastro timestamp without time zone NOT NULL,
    data_atualizacao timestamp without time zone NOT NULL,
    criado_por bigint NOT NULL,
    atualizado_por bigint NOT NULL,
    empresa_id bigint,
    versao integer DEFAULT 0 NOT NULL
);

CREATE SEQUENCE public.marcas_veiculos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.marcas_veiculos_id_seq OWNED BY public.marcas_veiculos.id;

CREATE SEQUENCE public.seq_mecanicos
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.mecanicos (
    id bigint DEFAULT nextval('public.seq_mecanicos'::regclass) NOT NULL,
    funcionario_id bigint NOT NULL,
    codigo_mecanico character varying(20) NOT NULL,
    nivel_experiencia character varying(20),
    anos_experiencia integer DEFAULT 0,
    especialidades_principais jsonb,
    certificacoes_ativas jsonb,
    produtividade_media numeric(5,2),
    qualidade_media numeric(5,2),
    tempo_medio_servico integer,
    total_os_executadas integer DEFAULT 0,
    total_retrabalho integer DEFAULT 0,
    percentual_retrabalho numeric(5,2) DEFAULT 0,
    avaliacao_media_cliente numeric(3,2),
    capacidade_diagnostico character varying(20),
    pode_liderar_equipe boolean DEFAULT false,
    autorizado_test_drive boolean DEFAULT false,
    autorizado_equipamentos_especiais boolean DEFAULT true,
    meta_produtividade_mensal numeric(5,2),
    comissao_os_percentual numeric(5,2) DEFAULT 0,
    bonus_qualidade_percentual numeric(5,2) DEFAULT 0,
    observacoes_tecnicas text,
    ativo_execucao boolean DEFAULT true,
    data_ultima_avaliacao date,
    data_proxima_avaliacao date,
    versao integer DEFAULT 0,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    CONSTRAINT chk_mecanicos_capacidade CHECK (((capacidade_diagnostico)::text = ANY ((ARRAY['BASICA'::character varying, 'INTERMEDIARIA'::character varying, 'AVANCADA'::character varying, 'ESPECIALISTA'::character varying])::text[]))),
    CONSTRAINT chk_mecanicos_nivel CHECK (((nivel_experiencia)::text = ANY ((ARRAY['JUNIOR'::character varying, 'PLENO'::character varying, 'SENIOR'::character varying, 'ESPECIALISTA'::character varying])::text[])))
);

CREATE TABLE public.meios_contato_fornecedor (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    contato_id bigint NOT NULL,
    tipo character varying(20) NOT NULL,
    valor character varying(255) NOT NULL,
    whatsapp boolean DEFAULT false NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT ck_meio_contato_tipo CHECK (((tipo)::text = ANY ((ARRAY['EMAIL'::character varying, 'CELULAR'::character varying, 'TELEFONE'::character varying])::text[]))),
    CONSTRAINT ck_meio_contato_valor CHECK ((length(btrim((valor)::text)) > 0))
);

CREATE SEQUENCE public.meios_contato_fornecedor_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.meios_contato_fornecedor_id_seq OWNED BY public.meios_contato_fornecedor.id;

CREATE SEQUENCE public.seq_metricas_performance
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.metricas_performance (
    id bigint DEFAULT nextval('public.seq_metricas_performance'::regclass) NOT NULL,
    empresa_id bigint,
    metrica character varying(100) NOT NULL,
    categoria character varying(50),
    valor_numerico numeric(15,4),
    valor_texto character varying(255),
    unidade_medida character varying(20),
    data_medicao timestamp without time zone NOT NULL,
    periodo_referencia character varying(20),
    contexto_adicional text,
    servidor character varying(100),
    versao_aplicacao character varying(20),
    benchmark_anterior numeric(15,4),
    variacao_percentual numeric(8,4),
    tendencia character varying(20),
    alerta_gerado boolean DEFAULT false,
    limite_alerta_min numeric(15,4),
    limite_alerta_max numeric(15,4),
    observacoes text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT metricas_performance_tendencia_check CHECK (((tendencia)::text = ANY ((ARRAY['SUBINDO'::character varying, 'DESCENDO'::character varying, 'ESTAVEL'::character varying])::text[])))
);

CREATE TABLE public.modelos_documentos (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    tipo_documento character varying(20),
    nome character varying(100) NOT NULL,
    template_html text NOT NULL,
    template_css text,
    variaveis_disponiveis text,
    orientacao character varying(20) DEFAULT 'RETRATO'::character varying,
    tamanho_papel character varying(20) DEFAULT 'A4'::character varying,
    margens_cm character varying(20) DEFAULT '2,2,2,2'::character varying,
    cabecalho_padrao boolean DEFAULT true,
    rodape_padrao boolean DEFAULT true,
    numeracao_automatica boolean DEFAULT true,
    padrao boolean DEFAULT false,
    ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL
);

CREATE SEQUENCE public.modelos_documentos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.modelos_documentos_id_seq OWNED BY public.modelos_documentos.id;

CREATE TABLE public.modelos_veiculos (
    id bigint NOT NULL,
    marca_id bigint NOT NULL,
    nome character varying(150) NOT NULL,
    categoria character varying(20) NOT NULL,
    empresa_id bigint NOT NULL,
    data_cadastro timestamp without time zone NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    logo_url character varying(500),
    imagem_url character varying(500)
);

CREATE SEQUENCE public.modelos_veiculos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.modelos_veiculos_id_seq OWNED BY public.modelos_veiculos.id;

CREATE SEQUENCE public.movimentacoes_estoque_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.movimentacoes_estoque (
    id bigint DEFAULT nextval('public.movimentacoes_estoque_seq'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    produto_id bigint NOT NULL,
    tipo_movimentacao character varying(20) NOT NULL,
    subtipo_movimentacao character varying(50),
    quantidade numeric(10,2) NOT NULL,
    quantidade_anterior numeric(10,2),
    quantidade_atual numeric(10,2),
    valor_unitario numeric(10,4),
    valor_total numeric(15,2),
    localizacao_origem_id bigint,
    localizacao_destino_id bigint,
    documento_tipo character varying(50),
    documento_numero character varying(50),
    documento_id bigint,
    fornecedor_id bigint,
    lote_numero character varying(50),
    data_validade date,
    data_fabricacao date,
    motivo text,
    observacoes text,
    usuario_responsavel bigint NOT NULL,
    data_movimentacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    ordem_servico_id bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    data_emissao date,
    CONSTRAINT movimentacoes_estoque_tipo_movimentacao_check CHECK (((tipo_movimentacao)::text = ANY ((ARRAY['ENTRADA'::character varying, 'SAIDA'::character varying, 'TRANSFERENCIA'::character varying, 'AJUSTE'::character varying, 'INVENTARIO'::character varying, 'PERDA'::character varying, 'DEVOLUCAO'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_ncm_produtos
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.ncm_produtos (
    id bigint DEFAULT nextval('public.seq_ncm_produtos'::regclass) NOT NULL,
    codigo_ncm character varying(8) NOT NULL,
    descricao character varying(500) NOT NULL,
    unidade_estatistica character varying(10),
    aliquota_ipi_nacional numeric(5,2),
    aliquota_ipi_importacao numeric(5,2),
    ex_tipi character varying(3),
    tabela_incidencia character varying(2),
    inicio_vigencia date NOT NULL,
    fim_vigencia date,
    observacoes text,
    ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL
);

CREATE TABLE public.nfe_interna (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    ordem_servico_id bigint NOT NULL,
    numero bigint NOT NULL,
    serie character varying(10) NOT NULL,
    data_emissao timestamp without time zone NOT NULL,
    status character varying(20) NOT NULL,
    pdf_path character varying(1000),
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0
);

CREATE SEQUENCE public.nfe_interna_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.nfe_interna_id_seq OWNED BY public.nfe_interna.id;

CREATE SEQUENCE public.seq_observacoes_os
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.observacoes_os (
    id bigint DEFAULT nextval('public.seq_observacoes_os'::regclass) NOT NULL,
    ordem_servico_id bigint NOT NULL,
    tipo_observacao character varying(20),
    titulo character varying(255),
    conteudo text NOT NULL,
    prioridade character varying(20),
    visibilidade character varying(20),
    usuarios_acesso jsonb,
    anexos jsonb,
    data_validade date,
    ativo boolean DEFAULT true,
    fixar_topo boolean DEFAULT false,
    notificar_equipe boolean DEFAULT false,
    usuario_criacao_id bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    versao integer DEFAULT 0,
    criado_por bigint,
    atualizado_por bigint,
    CONSTRAINT chk_observacoes_os_prioridade CHECK (((prioridade)::text = ANY ((ARRAY['BAIXA'::character varying, 'MEDIA'::character varying, 'ALTA'::character varying, 'URGENTE'::character varying])::text[]))),
    CONSTRAINT chk_observacoes_os_tipo CHECK (((tipo_observacao)::text = ANY ((ARRAY['TECNICA'::character varying, 'COMERCIAL'::character varying, 'ATENDIMENTO'::character varying, 'GERAL'::character varying, 'INTERNA'::character varying, 'CLIENTE'::character varying])::text[]))),
    CONSTRAINT chk_observacoes_os_visibilidade CHECK (((visibilidade)::text = ANY ((ARRAY['PUBLICA'::character varying, 'INTERNA'::character varying, 'RESTRITA'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_orcamentos
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.orcamentos (
    id bigint DEFAULT nextval('public.seq_orcamentos'::regclass) NOT NULL,
    ordem_servico_id bigint NOT NULL,
    numero_orcamento character varying(20),
    versao integer DEFAULT 1,
    tipo_orcamento character varying(20),
    valor_servicos numeric(10,2) DEFAULT 0,
    valor_produtos numeric(10,2) DEFAULT 0,
    valor_mao_obra numeric(10,2) DEFAULT 0,
    valor_desconto numeric(10,2) DEFAULT 0,
    valor_acrescimo numeric(10,2) DEFAULT 0,
    valor_total numeric(10,2) NOT NULL,
    prazo_validade_dias integer DEFAULT 30,
    data_vencimento date,
    prazo_execucao_dias integer,
    data_prevista_conclusao date,
    condicoes_pagamento text,
    observacoes_comerciais text,
    termos_condicoes text,
    status character varying(20),
    data_envio_cliente timestamp without time zone,
    data_resposta_cliente timestamp without time zone,
    metodo_envio character varying(20),
    aprovado_por_cliente character varying(255),
    documento_cliente character varying(20),
    assinatura_digital_cliente text,
    ip_aprovacao character varying(45),
    data_aprovacao timestamp without time zone,
    motivo_rejeicao text,
    responsavel_orcamento_id bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    versao_registro integer DEFAULT 0,
    criado_por bigint,
    atualizado_por bigint,
    CONSTRAINT chk_orcamentos_metodo_envio CHECK (((metodo_envio)::text = ANY ((ARRAY['EMAIL'::character varying, 'WHATSAPP'::character varying, 'PRESENCIAL'::character varying, 'POSTAL'::character varying])::text[]))),
    CONSTRAINT chk_orcamentos_status CHECK (((status)::text = ANY ((ARRAY['RASCUNHO'::character varying, 'ENVIADO'::character varying, 'APROVADO'::character varying, 'REJEITADO'::character varying, 'EXPIRADO'::character varying, 'CANCELADO'::character varying])::text[]))),
    CONSTRAINT chk_orcamentos_tipo CHECK (((tipo_orcamento)::text = ANY ((ARRAY['SIMPLES'::character varying, 'DETALHADO'::character varying, 'COMPARATIVO'::character varying])::text[])))
);

CREATE SEQUENCE public.seq_ordens_servico
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.ordens_servico (
    id bigint DEFAULT nextval('public.seq_ordens_servico'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    numero_os character varying(20) NOT NULL,
    cliente_id bigint,
    veiculo_id bigint,
    status_id bigint,
    tipo_os character varying(20) NOT NULL,
    prioridade character varying(20),
    data_abertura timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_promessa timestamp without time zone,
    data_inicio_execucao timestamp without time zone,
    data_fim_execucao timestamp without time zone,
    data_entrega timestamp without time zone,
    quilometragem_entrada integer,
    quilometragem_saida integer,
    nivel_combustivel_entrada character varying(10),
    nivel_combustivel_saida character varying(10),
    consultor_responsavel_id bigint,
    mecanico_responsavel_id bigint,
    equipe_execucao jsonb,
    problema_relatado text,
    solucao_aplicada text,
    observacoes_internas text,
    observacoes_cliente text,
    valor_servicos numeric(10,2) DEFAULT 0,
    valor_produtos numeric(10,2) DEFAULT 0,
    valor_desconto numeric(10,2) DEFAULT 0,
    valor_acrescimo numeric(10,2) DEFAULT 0,
    valor_total numeric(10,2) NOT NULL,
    forma_pagamento_id bigint,
    condicao_pagamento_id bigint,
    valor_entrada numeric(10,2) DEFAULT 0,
    valor_financiado numeric(10,2) DEFAULT 0,
    aprovado_cliente boolean DEFAULT false,
    data_aprovacao_cliente timestamp without time zone,
    metodo_aprovacao character varying(20),
    assinatura_digital_cliente text,
    garantia_dias integer DEFAULT 90,
    data_vencimento_garantia date,
    nfe_emitida boolean DEFAULT false,
    numero_nfe character varying(20),
    chave_nfe character varying(44),
    url_danfe character varying(500),
    nota_avaliacao_cliente integer,
    comentario_avaliacao_cliente text,
    data_avaliacao_cliente timestamp without time zone,
    tempo_total_execucao_minutos integer,
    margem_lucro_realizada numeric(5,2),
    custo_total_real numeric(10,2),
    rentabilidade_os numeric(10,2),
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0,
    comentarios jsonb,
    situacao_venda character varying(20),
    CONSTRAINT chk_ordens_servico_metodo_aprovacao CHECK (((metodo_aprovacao)::text = ANY ((ARRAY['PRESENCIAL'::character varying, 'TELEFONE'::character varying, 'WHATSAPP'::character varying, 'EMAIL'::character varying, 'APP'::character varying])::text[]))),
    CONSTRAINT chk_ordens_servico_nivel_combustivel_entrada CHECK (((nivel_combustivel_entrada)::text = ANY ((ARRAY['VAZIO'::character varying, 'RESERVA'::character varying, '1/4'::character varying, '1/2'::character varying, '3/4'::character varying, 'CHEIO'::character varying])::text[]))),
    CONSTRAINT chk_ordens_servico_nivel_combustivel_saida CHECK (((nivel_combustivel_saida)::text = ANY ((ARRAY['VAZIO'::character varying, 'RESERVA'::character varying, '1/4'::character varying, '1/2'::character varying, '3/4'::character varying, 'CHEIO'::character varying])::text[]))),
    CONSTRAINT chk_ordens_servico_nota_avaliacao CHECK (((nota_avaliacao_cliente >= 1) AND (nota_avaliacao_cliente <= 5))),
    CONSTRAINT chk_ordens_servico_prioridade CHECK (((prioridade)::text = ANY ((ARRAY['BAIXA'::character varying, 'NORMAL'::character varying, 'ALTA'::character varying, 'URGENTE'::character varying])::text[]))),
    CONSTRAINT chk_ordens_servico_tipo CHECK (((tipo_os)::text = ANY ((ARRAY['MANUTENCAO'::character varying, 'REPARO'::character varying, 'REVISAO'::character varying, 'DIAGNOSTICO'::character varying, 'ORCAMENTO'::character varying, 'GARANTIA'::character varying, 'RECALL'::character varying, 'VENDA_PRODUTO'::character varying, 'CORTESIA'::character varying, 'PERDA_TOTAL'::character varying])::text[]))),
    CONSTRAINT ck_ordens_servico_situacao_venda CHECK (((situacao_venda IS NULL) OR ((situacao_venda)::text = ANY ((ARRAY['ABERTA'::character varying, 'AUTORIZADA'::character varying, 'CANCELADA'::character varying])::text[]))))
);

CREATE SEQUENCE public.os_checklist_items_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.os_checklist_items (
    id bigint DEFAULT nextval('public.os_checklist_items_seq'::regclass) NOT NULL,
    ordem_servico_id bigint NOT NULL,
    checklist_id bigint,
    it_checklist_id bigint,
    descricao character varying(255) NOT NULL,
    feito boolean DEFAULT false,
    ordem integer,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0
);

CREATE TABLE public.os_fotos (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    ordem_servico_id bigint NOT NULL,
    arquivo_url character varying(1000),
    arquivo_path character varying(1000),
    content_type character varying(200),
    tamanho bigint,
    descricao character varying(500),
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0
);

CREATE SEQUENCE public.os_fotos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.os_fotos_id_seq OWNED BY public.os_fotos.id;

CREATE SEQUENCE public.seq_parametros_relatorios
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.parametros_relatorios (
    id bigint DEFAULT nextval('public.seq_parametros_relatorios'::regclass) NOT NULL,
    relatorio_id bigint NOT NULL,
    nome_parametro character varying(100) NOT NULL,
    tipo_parametro character varying(20),
    obrigatorio boolean DEFAULT false,
    valor_padrao text,
    opcoes_lista text,
    validacao_regex character varying(255),
    mensagem_erro character varying(255),
    ordem_exibicao integer DEFAULT 0,
    grupo_parametro character varying(50),
    dependente_de bigint,
    condicao_dependencia text,
    ajuda_usuario text,
    ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT parametros_relatorios_tipo_parametro_check CHECK (((tipo_parametro)::text = ANY ((ARRAY['STRING'::character varying, 'INTEGER'::character varying, 'DECIMAL'::character varying, 'DATE'::character varying, 'DATETIME'::character varying, 'BOOLEAN'::character varying, 'LIST'::character varying, 'MULTISELECT'::character varying])::text[])))
);

CREATE TABLE public.parcelas_lancamento_compra (
    id bigint NOT NULL,
    financeiro_id bigint NOT NULL,
    sequencia integer NOT NULL,
    descricao character varying(255) NOT NULL,
    numero_documento character varying(60),
    tipo_documento character varying(60),
    conta_bancaria_id bigint,
    vencimento date NOT NULL,
    valor numeric(14,2) NOT NULL,
    conta_pagar_id bigint,
    CONSTRAINT parcelas_lancamento_compra_sequencia_check CHECK ((sequencia > 0)),
    CONSTRAINT parcelas_lancamento_compra_valor_check CHECK ((valor >= (0)::numeric))
);

CREATE SEQUENCE public.parcelas_lancamento_compra_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.parcelas_lancamento_compra_id_seq OWNED BY public.parcelas_lancamento_compra.id;

CREATE TABLE public.patio_ajustes_tempo (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    item_os_servico_id bigint NOT NULL,
    tempo_execucao_id bigint NOT NULL,
    chave uuid NOT NULL,
    delta_minutos integer NOT NULL,
    motivo character varying(500) NOT NULL,
    usuario_responsavel bigint NOT NULL,
    versao_item_antes integer NOT NULL,
    criado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT patio_ajustes_tempo_delta_minutos_check CHECK (((delta_minutos <> 0) AND ((delta_minutos >= '-1440'::integer) AND (delta_minutos <= 1440)))),
    CONSTRAINT patio_ajustes_tempo_motivo_check CHECK ((length(TRIM(BOTH FROM motivo)) >= 10))
);

CREATE SEQUENCE public.patio_ajustes_tempo_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.patio_ajustes_tempo_id_seq OWNED BY public.patio_ajustes_tempo.id;

CREATE TABLE public.patio_alerta_eventos (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    alerta_id bigint NOT NULL,
    estado_antes character varying(20),
    estado_depois character varying(20) NOT NULL,
    usuario_responsavel bigint,
    motivo character varying(500) NOT NULL,
    criado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE public.patio_alerta_eventos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.patio_alerta_eventos_id_seq OWNED BY public.patio_alerta_eventos.id;

CREATE TABLE public.patio_alertas (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    ordem_servico_id bigint NOT NULL,
    tipo character varying(40) NOT NULL,
    dedupe_key character varying(100) NOT NULL,
    severidade character varying(10) NOT NULL,
    estado character varying(20) NOT NULL,
    motivo character varying(255) NOT NULL,
    detectado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    adiado_ate timestamp without time zone,
    resolvido_em timestamp without time zone,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT patio_alertas_estado_check CHECK (((estado)::text = ANY ((ARRAY['OPEN'::character varying, 'ACKNOWLEDGED'::character varying, 'SNOOZED'::character varying, 'RESOLVED'::character varying])::text[]))),
    CONSTRAINT patio_alertas_severidade_check CHECK (((severidade)::text = ANY ((ARRAY['BAIXA'::character varying, 'MEDIA'::character varying, 'ALTA'::character varying, 'CRITICA'::character varying])::text[])))
);

CREATE SEQUENCE public.patio_alertas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.patio_alertas_id_seq OWNED BY public.patio_alertas.id;

CREATE TABLE public.patio_atividade_eventos (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    atividade_id bigint NOT NULL,
    usuario_id bigint,
    tipo character varying(30) NOT NULL,
    descricao character varying(1000) NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE public.patio_atividade_eventos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.patio_atividade_eventos_id_seq OWNED BY public.patio_atividade_eventos.id;

CREATE TABLE public.patio_atividade_midias (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    atividade_id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    nome_arquivo character varying(255) NOT NULL,
    caminho_armazenamento character varying(500) NOT NULL,
    tipo_mime character varying(100) NOT NULL,
    tamanho_bytes bigint NOT NULL,
    visibilidade character varying(12) DEFAULT 'TODOS'::character varying NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT patio_atividade_midias_tamanho_bytes_check CHECK (((tamanho_bytes > 0) AND (tamanho_bytes <= 31457280))),
    CONSTRAINT patio_atividade_midias_visibilidade_check CHECK (((visibilidade)::text = ANY ((ARRAY['TODOS'::character varying, 'INTERNO'::character varying])::text[])))
);

CREATE SEQUENCE public.patio_atividade_midias_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.patio_atividade_midias_id_seq OWNED BY public.patio_atividade_midias.id;

CREATE TABLE public.patio_atividade_observacoes (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    atividade_id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    observacao character varying(2000) NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_patio_observacao_texto CHECK ((length(TRIM(BOTH FROM observacao)) > 0))
);

CREATE SEQUENCE public.patio_atividade_observacoes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.patio_atividade_observacoes_id_seq OWNED BY public.patio_atividade_observacoes.id;

CREATE TABLE public.patio_atividade_servicos (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    atividade_id bigint NOT NULL,
    servico_id bigint NOT NULL,
    funcionario_id bigint,
    ordem_execucao integer DEFAULT 0 NOT NULL,
    situacao character varying(15) DEFAULT 'AGUARDANDO'::character varying NOT NULL,
    minutos_previstos integer DEFAULT 0 NOT NULL,
    criado_por bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT patio_atividade_servicos_minutos_previstos_check CHECK ((minutos_previstos >= 0)),
    CONSTRAINT patio_atividade_servicos_situacao_check CHECK (((situacao)::text = ANY ((ARRAY['AGUARDANDO'::character varying, 'EM_EXECUCAO'::character varying, 'CONCLUIDO'::character varying, 'CANCELADO'::character varying])::text[])))
);

CREATE SEQUENCE public.patio_atividade_servicos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.patio_atividade_servicos_id_seq OWNED BY public.patio_atividade_servicos.id;

CREATE TABLE public.patio_atividades (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    cliente_id bigint NOT NULL,
    veiculo_id bigint NOT NULL,
    orcamentista_id bigint NOT NULL,
    status_os_id bigint NOT NULL,
    situacao_id bigint,
    diario_id bigint,
    ordem_servico_id bigint,
    data_entrada timestamp without time zone NOT NULL,
    saida_prevista timestamp without time zone NOT NULL,
    saida_real timestamp without time zone,
    observacao_inicial character varying(2000),
    estado character varying(12) DEFAULT 'ATIVA'::character varying NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    criado_por bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    atualizado_por bigint,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_patio_atividade_datas CHECK ((saida_prevista >= data_entrada)),
    CONSTRAINT patio_atividades_estado_check CHECK (((estado)::text = ANY ((ARRAY['ATIVA'::character varying, 'CONCLUIDA'::character varying, 'CANCELADA'::character varying])::text[])))
);

CREATE SEQUENCE public.patio_atividades_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.patio_atividades_id_seq OWNED BY public.patio_atividades.id;

CREATE TABLE public.patio_diarios (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    data_diario date NOT NULL,
    estado character varying(12) DEFAULT 'ABERTO'::character varying NOT NULL,
    aberto_por bigint,
    aberto_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    fechado_por bigint,
    fechado_em timestamp without time zone,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT chk_patio_diarios_fechamento CHECK (((((estado)::text = 'ABERTO'::text) AND (fechado_em IS NULL)) OR (((estado)::text = 'FECHADO'::text) AND (fechado_em IS NOT NULL)))),
    CONSTRAINT patio_diarios_estado_check CHECK (((estado)::text = ANY ((ARRAY['ABERTO'::character varying, 'FECHADO'::character varying])::text[])))
);

CREATE SEQUENCE public.patio_diarios_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.patio_diarios_id_seq OWNED BY public.patio_diarios.id;

CREATE TABLE public.patio_situacoes (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    nome character varying(80) NOT NULL,
    cor character varying(7) DEFAULT '#4F46E5'::character varying NOT NULL,
    ordem_exibicao integer DEFAULT 0 NOT NULL,
    padrao boolean DEFAULT false NOT NULL,
    ativo boolean DEFAULT true NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    criado_por bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    atualizado_por bigint,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_patio_situacoes_cor CHECK (((cor)::text ~ '^#[0-9A-Fa-f]{6}$'::text))
);

CREATE SEQUENCE public.patio_situacoes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.patio_situacoes_id_seq OWNED BY public.patio_situacoes.id;

CREATE TABLE public.patio_timer_comandos (
    empresa_id bigint NOT NULL,
    chave uuid NOT NULL,
    acao character varying(12) NOT NULL,
    ator_id bigint NOT NULL,
    resultado jsonb,
    criado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE public.pedidos_fornecedor (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    fornecedor_id bigint NOT NULL,
    numero_pedido bigint NOT NULL,
    responsavel character varying(255) NOT NULL,
    data_previsao date,
    numero_nf character varying(100),
    observacao text,
    descricao_interna text,
    status character varying(20) DEFAULT 'PENDENTE'::character varying NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0,
    transportadora_id bigint,
    documento_rastreio character varying(120),
    CONSTRAINT chk_status_pedido_fornecedor CHECK (((status)::text = ANY ((ARRAY['PENDENTE'::character varying, 'ENVIADO'::character varying, 'RECEBIDO'::character varying, 'CANCELADO'::character varying])::text[])))
);

CREATE SEQUENCE public.pedidos_fornecedor_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.pedidos_fornecedor_id_seq OWNED BY public.pedidos_fornecedor.id;

CREATE SEQUENCE public.perdas_estoque_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.perdas_estoque (
    id bigint DEFAULT nextval('public.perdas_estoque_seq'::regclass) NOT NULL,
    produto_id bigint NOT NULL,
    lote_numero character varying(50),
    quantidade_perdida numeric(10,2) NOT NULL,
    tipo_perda character varying(30),
    descricao text NOT NULL,
    valor_perda numeric(10,2),
    responsavel_perda character varying(255),
    localizacao_id bigint,
    foi_segurado boolean DEFAULT false,
    numero_sinistro character varying(50),
    valor_indenizado numeric(10,2),
    data_ocorrencia date NOT NULL,
    data_descoberta date,
    boletim_ocorrencia character varying(100),
    fotos_comprovantes_url jsonb,
    observacoes text,
    aprovado_por bigint,
    data_aprovacao timestamp without time zone,
    usuario_cadastro bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    CONSTRAINT perdas_estoque_tipo_perda_check CHECK (((tipo_perda)::text = ANY ((ARRAY['VENCIMENTO'::character varying, 'DETERIORACAO'::character varying, 'FURTO'::character varying, 'ROUBO'::character varying, 'QUEBRA'::character varying, 'ACIDENTE'::character varying, 'ERRO_MANUSEIO'::character varying, 'OUTROS'::character varying])::text[])))
);

CREATE TABLE public.perfis_usuario (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    avatar_url character varying(500),
    telefone character varying(20),
    cargo character varying(100),
    departamento character varying(100),
    preferencias jsonb,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL
);

CREATE SEQUENCE public.perfis_usuario_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.perfis_usuario_id_seq OWNED BY public.perfis_usuario.id;

CREATE TABLE public.permissoes (
    id bigint NOT NULL,
    chave character varying(100) NOT NULL,
    descricao character varying(255),
    valor character varying(50),
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL
);

CREATE SEQUENCE public.permissoes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.permissoes_id_seq OWNED BY public.permissoes.id;

CREATE TABLE public.pesquisa_resposta_itens (
    id bigint NOT NULL,
    resposta_id bigint NOT NULL,
    pergunta_id bigint NOT NULL,
    pergunta_texto character varying(255) NOT NULL,
    pergunta_tipo character varying(2) NOT NULL,
    resposta_texto character varying(1000) NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT ck_pesquisa_resposta_tipo CHECK (((pergunta_tipo)::text = ANY ((ARRAY['SN'::character varying, 'AV'::character varying, 'AB'::character varying, 'UE'::character varying, 'ME'::character varying, 'CL'::character varying, 'CO'::character varying])::text[])))
);

CREATE SEQUENCE public.pesquisa_resposta_itens_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.pesquisa_resposta_itens_id_seq OWNED BY public.pesquisa_resposta_itens.id;

CREATE TABLE public.pesquisa_respostas (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    questionario_id bigint NOT NULL,
    cliente_id bigint NOT NULL,
    chave_idempotencia character varying(36) NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL
);

CREATE SEQUENCE public.pesquisa_respostas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.pesquisa_respostas_id_seq OWNED BY public.pesquisa_respostas.id;

CREATE TABLE public.planos_assinatura (
    id bigint NOT NULL,
    nome character varying(100) NOT NULL,
    descricao text,
    preco_mensal numeric(10,2) NOT NULL,
    preco_anual numeric(10,2),
    max_usuarios integer DEFAULT 5,
    max_clientes integer DEFAULT 1000,
    max_veiculos integer DEFAULT 5000,
    max_os_mes integer DEFAULT 500,
    max_produtos integer DEFAULT 10000,
    max_fornecedores integer DEFAULT 100,
    possui_app_mobile boolean DEFAULT false,
    possui_api boolean DEFAULT false,
    possui_integracao_nfe boolean DEFAULT false,
    possui_backup_automatico boolean DEFAULT true,
    storage_gb integer DEFAULT 5,
    suporte_tecnico character varying(20),
    periodo_teste_dias integer DEFAULT 14,
    ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    nivel integer DEFAULT 1
);

CREATE SEQUENCE public.planos_assinatura_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.planos_assinatura_id_seq OWNED BY public.planos_assinatura.id;

CREATE TABLE public.precos_servico_empresa (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    servico_id bigint NOT NULL,
    preco numeric(12,2) DEFAULT 0 NOT NULL,
    custo_fixo numeric(12,2) DEFAULT 0 NOT NULL,
    comissao_percentual numeric(5,2) DEFAULT 0 NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT precos_servico_empresa_check CHECK (((preco >= (0)::numeric) AND (custo_fixo >= (0)::numeric) AND ((comissao_percentual >= (0)::numeric) AND (comissao_percentual <= (100)::numeric))))
);

CREATE SEQUENCE public.precos_servico_empresa_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.precos_servico_empresa_id_seq OWNED BY public.precos_servico_empresa.id;

CREATE TABLE public.preferencias_clientes_empresa (
    empresa_id bigint NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    atualizado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    categoria_em_contas_receber boolean,
    categoria_em_contas_receber_ativo boolean,
    categoria_em_venda_direta boolean,
    categoria_em_venda_direta_ativo boolean,
    categoria_em_nota_fiscal boolean,
    categoria_em_nota_fiscal_ativo boolean,
    categoria_em_ordem_servico boolean,
    categoria_em_ordem_servico_ativo boolean,
    categoria_em_listagem boolean,
    categoria_em_listagem_ativo boolean
);

CREATE TABLE public.preferencias_compras_empresa (
    empresa_id bigint NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    atualizado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    alterar_preco_compra character varying(20),
    alterar_preco_compra_ativo boolean,
    enviar_custo_compra_os boolean,
    enviar_custo_compra_os_ativo boolean,
    atualizar_fabricante_compra boolean,
    atualizar_fabricante_compra_ativo boolean,
    atualizar_origem_compra boolean,
    atualizar_origem_compra_ativo boolean,
    atualizar_ncm_importacao boolean,
    atualizar_ncm_importacao_ativo boolean
);

CREATE TABLE public.preferencias_crm_empresa (
    empresa_id bigint NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    atualizado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    calculo_revisao_crm character varying(20),
    calculo_revisao_crm_ativo boolean,
    nome_remetente_crm character varying(120),
    nome_remetente_crm_ativo boolean,
    email_resposta_crm character varying(254),
    email_resposta_crm_ativo boolean,
    crm_aniversario boolean,
    crm_aniversario_ativo boolean,
    crm_servicos_futuros boolean,
    crm_servicos_futuros_ativo boolean,
    crm_proximas_revisoes boolean,
    crm_proximas_revisoes_ativo boolean,
    crm_clientes_sem_movimento boolean,
    crm_clientes_sem_movimento_ativo boolean,
    crm_pesquisa_satisfacao boolean,
    crm_pesquisa_satisfacao_ativo boolean,
    crm_cobranca_dividas boolean,
    crm_cobranca_dividas_ativo boolean,
    crm_via_smtp boolean,
    crm_via_smtp_ativo boolean
);

CREATE TABLE public.preferencias_financeiras_empresa (
    empresa_id bigint NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    atualizado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    liquidar_boleto_no_vencimento boolean,
    liquidar_boleto_no_vencimento_ativo boolean,
    liquidacao_automatica_boleto boolean,
    liquidacao_automatica_boleto_ativo boolean,
    orientacao_impressao_boleto character varying(12),
    orientacao_impressao_boleto_ativo boolean
);

CREATE TABLE public.preferencias_fiscais_empresa (
    empresa_id bigint NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    atualizado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    nota_fiscal_outra_empresa boolean,
    nota_fiscal_outra_empresa_ativo boolean
);

CREATE TABLE public.preferencias_operacionais_empresa (
    empresa_id bigint NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    atualizado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    locale character varying(10),
    locale_ativo boolean,
    precisao_quantidades smallint,
    precisao_quantidades_ativo boolean,
    validade_orcamento_dias smallint,
    validade_orcamento_dias_ativo boolean,
    avisos_ativos boolean,
    avisos_ativos_ativo boolean,
    retencao_historico_dias smallint,
    retencao_historico_dias_ativo boolean,
    codigo_padrao_pecas character varying(20),
    codigo_padrao_pecas_ativo boolean,
    km_obrigatorio boolean,
    km_obrigatorio_ativo boolean,
    atualizar_km_automaticamente boolean,
    atualizar_km_automaticamente_ativo boolean,
    ordem_selecao_avaria character varying(30),
    ordem_selecao_avaria_ativo boolean,
    periodo_expiracao_senhas character varying(20),
    periodo_expiracao_senhas_ativo boolean
);

CREATE TABLE public.preferencias_relatorios_empresa (
    empresa_id bigint NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    atualizado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    relatorio_quadro_anotacoes boolean,
    relatorio_quadro_anotacoes_ativo boolean,
    relatorio_separar_areas boolean,
    relatorio_separar_areas_ativo boolean,
    relatorio_dados_cliente boolean,
    relatorio_dados_cliente_ativo boolean,
    ordenacao_relatorio character varying(20),
    ordenacao_relatorio_ativo boolean,
    base_calculo_comissao character varying(12),
    base_calculo_comissao_ativo boolean
);

CREATE TABLE public.preferencias_venda_direta_empresa (
    empresa_id bigint NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    atualizado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    estoque_todas_empresas_venda boolean,
    estoque_todas_empresas_venda_ativo boolean
);

CREATE TABLE public.produtos (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    categoria_id bigint,
    codigo_interno character varying(50) NOT NULL,
    codigo_barras character varying(50),
    codigo_fabricante character varying(50),
    nome character varying(255) NOT NULL,
    descricao text,
    descricao_detalhada text,
    marca character varying(100),
    modelo character varying(100),
    aplicacao text,
    especificacoes_tecnicas json,
    unidade_medida_id bigint,
    peso_liquido numeric(8,3),
    peso_bruto numeric(8,3),
    dimensoes_comprimento numeric(8,2),
    dimensoes_largura numeric(8,2),
    dimensoes_altura numeric(8,2),
    preco_custo numeric(10,4) NOT NULL,
    preco_venda numeric(10,2) NOT NULL,
    margem_lucro_percentual numeric(5,2),
    estoque_minimo numeric(10,2) DEFAULT 0,
    estoque_maximo numeric(10,2),
    ponto_reposicao numeric(10,2),
    controla_lote boolean DEFAULT false,
    controla_validade boolean DEFAULT false,
    dias_validade integer,
    ncm character varying(8),
    cest character varying(7),
    origem_produto character varying(1),
    foto_principal_url character varying(500),
    garantia_meses integer DEFAULT 0,
    observacoes text,
    ativo boolean DEFAULT true,
    destaque boolean DEFAULT false,
    promocional boolean DEFAULT false,
    pontos_fidelidade integer DEFAULT 0,
    comissao_venda_percentual numeric(5,2),
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0,
    endereco_estoque character varying(100),
    setor character varying(100),
    data_vencimento date,
    codigo_substituto_1 character varying(50),
    codigo_substituto_2 character varying(50),
    desconto_fornecedor_percentual numeric(5,2),
    preco_compra numeric(10,4),
    tipo_produto character varying(20) DEFAULT 'PECA'::character varying NOT NULL,
    codigo_empresa character varying(50),
    codigo_localiza character varying(50),
    quilometragem_manutencao integer,
    unidade_alternativa character varying(10),
    fator_conversao numeric(15,4),
    disponivel_diagnostico boolean DEFAULT false NOT NULL,
    CONSTRAINT ck_produtos_tipo_produto CHECK (((tipo_produto)::text = ANY ((ARRAY['PECA'::character varying, 'INSUMO'::character varying])::text[])))
);

CREATE SEQUENCE public.produtos_fiscais_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.produtos_fiscais (
    id bigint DEFAULT nextval('public.produtos_fiscais_seq'::regclass) NOT NULL,
    produto_id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    cean_trib character varying(50),
    cfop character varying(10),
    ncm character varying(20),
    cest character varying(20),
    un_comercial character varying(10),
    qtd_comercial numeric(15,4),
    valor_unit_comercial numeric(15,4),
    un_trib character varying(10),
    qtd_trib numeric(15,4),
    valor_unit_tributavel numeric(15,4),
    total_seguro numeric(15,4),
    desconto numeric(15,4),
    total_frete numeric(15,4),
    outras_despesas numeric(15,4),
    valor_total_bruto numeric(15,4),
    ex_tipi character varying(10),
    indicador_escala_relevante character varying(50),
    cnpj_fabricante character varying(20),
    codigo_beneficio_fiscal character varying(50),
    valor_bruto_compoe_total boolean,
    pedido_compra character varying(50),
    item_pedido_compra integer,
    numero_fci character varying(50),
    imposto_federal_aprox numeric(5,2),
    imposto_estadual_aprox numeric(5,2),
    ipi_sit_trib character varying(100),
    ipi_classe_enquadramento character varying(50),
    ipi_cod_enquadramento character varying(50),
    ipi_cnpj_produtor character varying(20),
    ipi_cod_selo_controle character varying(50),
    ipi_qtd_selo integer,
    ipi_tipo_calculo character varying(50),
    ipi_base_calc numeric(15,4),
    ipi_aliquota numeric(5,2),
    ipi_valor_unid_trib numeric(15,4),
    ipi_valor numeric(15,4),
    icms_sit_trib character varying(100),
    icms_origem character varying(100),
    icms_mod_bc character varying(50),
    icms_red_bc numeric(5,2),
    icms_base_calc numeric(15,4),
    icms_aliquota numeric(5,2),
    icms_motivo_desoneracao character varying(50),
    icms_valor_desoneracao numeric(15,4),
    icms_valor numeric(15,4),
    icms_bc_st_uf_origem numeric(15,4),
    icms_retido_antes numeric(15,4),
    icms_bc_st_uf_dest numeric(15,4),
    icms_st_uf_destino numeric(15,4),
    icms_aliq_calc_credito numeric(5,2),
    icms_valor_credito numeric(15,4),
    icms_mod_bc_st character varying(50),
    icms_margem_valor_adicionado numeric(5,2),
    icms_preco_unit_pauta_st numeric(15,4),
    icms_red_bc_st numeric(5,2),
    icms_base_calc_st numeric(15,4),
    icms_aliquota_st numeric(5,2),
    icms_valor_st numeric(15,4),
    icms_perc_bc_op_propria numeric(5,2),
    icms_uf_pgto_st character varying(2),
    icms_perc_fcp numeric(5,2),
    icms_valor_fcp numeric(15,4),
    icms_bc_fcp numeric(15,4),
    icms_valor_bc_ret_st numeric(15,4),
    icms_perc_fcp_ret_st numeric(5,2),
    icms_vb_calc_fcp_ret_ant_st numeric(15,4),
    icms_perc_fcp_ret_ant_st numeric(5,2),
    icms_valor_bc_fcp_uf_dest numeric(15,4),
    pis_sit_trib character varying(100),
    pis_tipo_calculo character varying(50),
    pis_base_calc numeric(15,4),
    pis_aliquota numeric(5,2),
    pis_qv numeric(15,4),
    pis_rv numeric(15,4),
    pis_rvbc numeric(15,4),
    pis_valor_unid_trib numeric(15,4),
    pis_tipo_calculo_st character varying(50),
    pis_aliquota_st numeric(5,2),
    pis_valor_unid_trib_st numeric(15,4),
    cofins_sit_trib character varying(100),
    cofins_base_calc numeric(15,4),
    cofins_aliquota numeric(5,2),
    cofins_valor_unid_trib numeric(15,4),
    cofins_valor numeric(15,4),
    cofins_tipo_calculo_st character varying(50),
    cofins_aliquota_st numeric(5,2),
    cofins_valor_unid_trib_st numeric(15,4),
    import_valor_bc numeric(15,4),
    import_valor_desp_aduaneiras numeric(15,4),
    import_valor_imposto numeric(15,4),
    import_valor_iof numeric(15,4),
    comb_cod_anp character varying(50),
    comb_perc_glp numeric(5,2),
    comb_cod_autorizacao_codif character varying(50),
    comb_uf_consumo character varying(2),
    comb_bc_cide numeric(15,4),
    comb_aliquota_cide numeric(15,4),
    comb_valor_cide numeric(15,4),
    comb_desc_anp character varying(255),
    comb_perc_glp_deriv_petroleo numeric(5,2),
    comb_perc_gas_nac numeric(5,2),
    comb_perc_gas_imp numeric(5,2),
    comb_valor_partida numeric(15,4),
    ibs_sit_trib character varying(50),
    ibs_classificacao_trib character varying(50),
    ibs_aliquota_uf numeric(5,2),
    ibs_perc_diferimento_uf numeric(5,2),
    ibs_perc_red_aliquota_uf numeric(5,2),
    ibs_aliquota_municipio numeric(5,2),
    cbs_aliquota numeric(5,2),
    cbs_perc_diferimento numeric(5,2),
    cbs_perc_red_aliquota numeric(5,2),
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    atualizado_por bigint,
    versao bigint DEFAULT 0
);

CREATE TABLE public.produtos_fornecedores (
    id bigint NOT NULL,
    produto_id bigint NOT NULL,
    fornecedor_id bigint NOT NULL,
    codigo_fornecedor character varying(50),
    descricao_fornecedor character varying(255),
    preco_custo numeric(10,4) NOT NULL,
    preco_custo_anterior numeric(10,4),
    data_ultimo_preco date,
    prazo_entrega_dias integer DEFAULT 7,
    quantidade_minima numeric(10,2) DEFAULT 1,
    desconto_quantidade json,
    moeda character varying(3) DEFAULT 'BRL'::character varying,
    principal boolean DEFAULT false,
    ativo boolean DEFAULT true,
    observacoes text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    versao integer DEFAULT 0,
    criado_por bigint,
    atualizado_por bigint
);

CREATE SEQUENCE public.produtos_fornecedores_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.produtos_fornecedores_id_seq OWNED BY public.produtos_fornecedores.id;

CREATE SEQUENCE public.produtos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.produtos_id_seq OWNED BY public.produtos.id;

CREATE TABLE public.promocoes (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    nome character varying(255) NOT NULL,
    descricao text,
    tipo_promocao character varying(30),
    valor_desconto numeric(10,2),
    percentual_desconto numeric(5,2),
    quantidade_leve integer,
    quantidade_pague integer,
    valor_minimo_pedido numeric(10,2),
    data_inicio timestamp without time zone NOT NULL,
    data_fim timestamp without time zone NOT NULL,
    limite_uso_total integer,
    limite_uso_cliente integer,
    vezes_utilizada integer DEFAULT 0,
    codigo_cupom character varying(20),
    aplicacao_automatica boolean DEFAULT false,
    categorias_aplicaveis json,
    produtos_aplicaveis json,
    clientes_aplicaveis json,
    canais_venda json,
    observacoes text,
    ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    versao integer DEFAULT 0,
    atualizado_por bigint
);

CREATE SEQUENCE public.promocoes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.promocoes_id_seq OWNED BY public.promocoes.id;

CREATE TABLE public.propostas_orcamento (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    cliente_id bigint NOT NULL,
    veiculo_id bigint NOT NULL,
    ordem_servico_id bigint,
    numero_proposta character varying(30) NOT NULL,
    status character varying(24) DEFAULT 'RASCUNHO'::character varying NOT NULL,
    problema_relatado text,
    total_servicos numeric(12,2) DEFAULT 0 NOT NULL,
    total_pecas numeric(12,2) DEFAULT 0 NOT NULL,
    total_desconto numeric(12,2) DEFAULT 0 NOT NULL,
    valor_total numeric(12,2) DEFAULT 0 NOT NULL,
    token_cliente_hash character(64),
    token_expira_em timestamp without time zone,
    data_envio timestamp without time zone,
    data_resposta timestamp without time zone,
    aprovado_por_cliente character varying(255),
    documento_cliente character varying(20),
    ip_resposta character varying(45),
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT ck_propostas_orcamento_status CHECK (((status)::text = ANY ((ARRAY['RASCUNHO'::character varying, 'ENVIADO'::character varying, 'APROVADO'::character varying, 'REJEITADO'::character varying, 'CANCELADO'::character varying, 'EXPIRADO'::character varying])::text[]))),
    CONSTRAINT ck_propostas_orcamento_totais CHECK (((total_servicos >= (0)::numeric) AND (total_pecas >= (0)::numeric) AND (total_desconto >= (0)::numeric) AND (valor_total >= (0)::numeric)))
);

ALTER TABLE public.propostas_orcamento ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.propostas_orcamento_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

CREATE SEQUENCE public.seq_questionario_id
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.questionario (
    id bigint DEFAULT nextval('public.seq_questionario_id'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    ds_questionario character varying(255) NOT NULL,
    url_imagem character varying(500),
    sn_ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0,
    status_pesquisa character varying(20) DEFAULT 'DRAFT'::character varying NOT NULL,
    mensagem_inicial text,
    mensagem_final text,
    CONSTRAINT ck_questionario_status_pesquisa CHECK (((status_pesquisa)::text = ANY ((ARRAY['DRAFT'::character varying, 'PUBLISHED'::character varying, 'PAUSED'::character varying, 'CLOSED'::character varying])::text[])))
);

CREATE TABLE public.recomendacoes_cliente (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    descricao character varying(100) NOT NULL,
    cor character varying(9) NOT NULL,
    criado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE public.recomendacoes_cliente_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.recomendacoes_cliente_id_seq OWNED BY public.recomendacoes_cliente.id;

CREATE TABLE public.recuperacao_senha_tentativas (
    id bigint NOT NULL,
    email_hash character varying(64) NOT NULL,
    ip_hash character varying(64) NOT NULL,
    criado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE public.recuperacao_senha_tentativas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.recuperacao_senha_tentativas_id_seq OWNED BY public.recuperacao_senha_tentativas.id;

CREATE SEQUENCE public.seq_regimes_tributarios
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.regimes_tributarios (
    id bigint DEFAULT nextval('public.seq_regimes_tributarios'::regclass) NOT NULL,
    codigo character varying(20) NOT NULL,
    nome character varying(100) NOT NULL,
    descricao text,
    aliquotas_padrao text,
    obrigacoes_acessorias text,
    limites_faturamento text,
    anexos_aplicaveis text,
    ativo boolean DEFAULT true,
    data_vigencia_inicio date NOT NULL,
    data_vigencia_fim date,
    observacoes text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL
);

CREATE SEQUENCE public.seq_relatorios_salvos
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.relatorios_salvos (
    id bigint DEFAULT nextval('public.seq_relatorios_salvos'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    nome_relatorio character varying(255) NOT NULL,
    descricao text,
    tipo_relatorio character varying(100) NOT NULL,
    categoria character varying(50),
    consulta_sql text,
    parametros_relatorio text,
    campos_exibidos text,
    ordenacao_padrao character varying(255),
    filtros_padrao text,
    formato_saida character varying(20),
    orientacao_pagina character varying(20),
    template_layout text,
    agrupamentos text,
    totalizadores text,
    graficos_inclusos text,
    publico boolean DEFAULT false,
    compartilhado_com text,
    agendamento_ativo boolean DEFAULT false,
    frequencia_agendamento character varying(20),
    proximo_envio timestamp without time zone,
    emails_envio text,
    pasta_destino character varying(255),
    ativo boolean DEFAULT true,
    total_execucoes integer DEFAULT 0,
    data_ultima_execucao timestamp without time zone,
    tempo_medio_execucao integer,
    tamanho_medio_arquivo bigint,
    criado_por bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT relatorios_salvos_formato_saida_check CHECK (((formato_saida)::text = ANY ((ARRAY['PDF'::character varying, 'EXCEL'::character varying, 'CSV'::character varying, 'HTML'::character varying, 'JSON'::character varying])::text[]))),
    CONSTRAINT relatorios_salvos_frequencia_agendamento_check CHECK (((frequencia_agendamento)::text = ANY ((ARRAY['DIARIO'::character varying, 'SEMANAL'::character varying, 'MENSAL'::character varying, 'TRIMESTRAL'::character varying])::text[]))),
    CONSTRAINT relatorios_salvos_orientacao_pagina_check CHECK (((orientacao_pagina)::text = ANY ((ARRAY['RETRATO'::character varying, 'PAISAGEM'::character varying])::text[])))
);

CREATE SEQUENCE public.reservas_estoque_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.reservas_estoque (
    id bigint DEFAULT nextval('public.reservas_estoque_seq'::regclass) NOT NULL,
    produto_id bigint NOT NULL,
    quantidade_reservada numeric(10,2) NOT NULL,
    tipo_reserva character varying(30),
    documento_id bigint NOT NULL,
    documento_tipo character varying(50) NOT NULL,
    data_reserva timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_validade_reserva timestamp without time zone,
    status character varying(20) DEFAULT 'ATIVA'::character varying,
    usuario_responsavel bigint,
    observacoes text,
    data_utilizacao timestamp without time zone,
    data_cancelamento timestamp without time zone,
    motivo_cancelamento text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    CONSTRAINT reservas_estoque_status_check CHECK (((status)::text = ANY ((ARRAY['ATIVA'::character varying, 'UTILIZADA'::character varying, 'CANCELADA'::character varying, 'EXPIRADA'::character varying])::text[]))),
    CONSTRAINT reservas_estoque_tipo_reserva_check CHECK (((tipo_reserva)::text = ANY ((ARRAY['ORDEM_SERVICO'::character varying, 'ORCAMENTO'::character varying, 'PEDIDO_COMPRA'::character varying, 'TRANSFERENCIA'::character varying, 'OUTROS'::character varying])::text[])))
);

CREATE TABLE public.rh_epi_entregas (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    funcionario_id bigint,
    epi_id bigint NOT NULL,
    data_entrega date NOT NULL,
    data_validade date,
    observacao text,
    registrado_por bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    nome_funcionario character varying(255),
    CONSTRAINT ck_rh_epi_entrega_validade CHECK (((data_validade IS NULL) OR (data_validade >= data_entrega)))
);

CREATE SEQUENCE public.rh_epi_entregas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.rh_epi_entregas_id_seq OWNED BY public.rh_epi_entregas.id;

CREATE TABLE public.rh_epis (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    nome character varying(160) NOT NULL,
    numero_ca character varying(32),
    categoria character varying(90),
    fabricante character varying(120),
    tamanho character varying(40),
    especificacoes text,
    descricao text,
    ativo boolean DEFAULT true NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT ck_rh_epis_nome CHECK ((length(TRIM(BOTH FROM nome)) >= 2))
);

CREATE SEQUENCE public.rh_epis_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.rh_epis_id_seq OWNED BY public.rh_epis.id;

CREATE TABLE public.rh_funcionario_contato_meios (
    id bigint NOT NULL,
    contato_id bigint NOT NULL,
    tipo character varying(16) NOT NULL,
    valor character varying(255) NOT NULL,
    CONSTRAINT chk_contato_meio_valor CHECK ((length(btrim((valor)::text)) >= 3)),
    CONSTRAINT rh_funcionario_contato_meios_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['EMAIL'::character varying, 'WHATSAPP'::character varying, 'CELULAR'::character varying, 'TELEFONE'::character varying])::text[])))
);

CREATE SEQUENCE public.rh_funcionario_contato_meios_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.rh_funcionario_contato_meios_id_seq OWNED BY public.rh_funcionario_contato_meios.id;

CREATE TABLE public.rh_funcionario_contatos (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    funcionario_id bigint NOT NULL,
    nome character varying(160) NOT NULL,
    sexo character varying(1),
    data_nascimento date,
    principal boolean DEFAULT false NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT chk_contato_nome CHECK ((length(btrim((nome)::text)) >= 2))
);

CREATE SEQUENCE public.rh_funcionario_contatos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.rh_funcionario_contatos_id_seq OWNED BY public.rh_funcionario_contatos.id;

CREATE SEQUENCE public.seq_rh_regras_comissao
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.rh_regras_comissao (
    id bigint DEFAULT nextval('public.seq_rh_regras_comissao'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    funcionario_id bigint NOT NULL,
    setor_id bigint,
    percentual numeric(5,2) NOT NULL,
    sobre_servico character varying(20) DEFAULT 'NAO'::character varying,
    sobre_produtos character varying(20) DEFAULT 'NAO'::character varying,
    faturamento_geral character varying(50) DEFAULT 'NAO'::character varying,
    ativo boolean DEFAULT true,
    data_inicio timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_final timestamp without time zone,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0
);

CREATE TABLE public.segredos_conectores_empresa (
    empresa_id bigint NOT NULL,
    integracao character varying(40) NOT NULL,
    segredo_cifrado bytea NOT NULL,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE public.seguradoras (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    nome_fantasia character varying(255),
    razao_social character varying(255) NOT NULL,
    cnpj character varying(18),
    email character varying(255),
    ativo boolean DEFAULT true NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    inscricao_estadual character varying(50),
    inscricao_municipal character varying(50),
    margem_refatoramento numeric(5,2),
    site character varying(500),
    retencao_iss boolean DEFAULT false NOT NULL,
    observacoes text,
    estado character(2),
    cidade character varying(100),
    CONSTRAINT ck_seguradoras_estado_uf CHECK (((estado IS NULL) OR (estado ~ '^[A-Z]{2}$'::text))),
    CONSTRAINT ck_seguradoras_margem_refatoramento CHECK (((margem_refatoramento IS NULL) OR ((margem_refatoramento >= (0)::numeric) AND (margem_refatoramento <= (100)::numeric)))),
    CONSTRAINT ck_seguradoras_razao_social CHECK ((length(btrim((razao_social)::text)) > 0))
);

CREATE SEQUENCE public.seguradoras_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.seguradoras_id_seq OWNED BY public.seguradoras.id;

CREATE TABLE public.seguradoras_os (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    seguradora_id bigint NOT NULL,
    ordem_servico_id bigint NOT NULL,
    tipo_vinculo character varying(15) NOT NULL,
    criado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_seguradoras_os_tipo CHECK (((tipo_vinculo)::text = ANY ((ARRAY['CONVENIO'::character varying, 'REEMBOLSO'::character varying])::text[])))
);

CREATE SEQUENCE public.seguradoras_os_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.seguradoras_os_id_seq OWNED BY public.seguradoras_os.id;

CREATE SEQUENCE public.seq_com_notificacoes_sistema_id
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.seq_com_notificacoes_sistema_id OWNED BY public.com_notificacoes_sistema.id;

CREATE SEQUENCE public.seq_funcionarios
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.seq_funcionarios OWNED BY public.funcionarios.id;

CREATE SEQUENCE public.seq_funcionarios_registro_interno
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE SEQUENCE public.seq_pedido_fornecedor_numero
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE SEQUENCE public.seq_sincronizacoes
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE SEQUENCE public.seq_sped_fiscal
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE SEQUENCE public.seq_status_os
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE SEQUENCE public.seq_tempos_execucao
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE SEQUENCE public.seq_tokens_api
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE SEQUENCE public.seq_treinamentos
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE SEQUENCE public.seq_videos_servicos
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE SEQUENCE public.seq_webhooks
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE SEQUENCE public.seq_workflow_os
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.series_documentos_fiscais_empresa (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    tipo_documento character varying(10) NOT NULL,
    serie character varying(20) NOT NULL,
    numero_inicial bigint NOT NULL,
    principal boolean DEFAULT false NOT NULL,
    ordem integer NOT NULL,
    CONSTRAINT ck_series_documentos_tipo CHECK (((tipo_documento)::text = ANY ((ARRAY['NFE'::character varying, 'NFCE'::character varying, 'NFSE'::character varying])::text[])))
);

CREATE SEQUENCE public.series_documentos_fiscais_empresa_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.series_documentos_fiscais_empresa_id_seq OWNED BY public.series_documentos_fiscais_empresa.id;

CREATE TABLE public.servicos (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    nome character varying(255) NOT NULL,
    preco_base numeric(10,2) NOT NULL,
    instrucoes_execucao text,
    ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0,
    custo numeric(10,2) DEFAULT 0 NOT NULL,
    codigo character varying(50),
    area_id bigint,
    unidade character varying(30),
    tempo_previsto_horas numeric(8,2),
    aliquota_iss numeric(5,2),
    codigo_servico_municipal character varying(30),
    vida_util_dias integer,
    km_manutencao integer,
    nbs character varying(30),
    CONSTRAINT chk_servicos_km_nao_negativo CHECK (((km_manutencao IS NULL) OR (km_manutencao >= 0))),
    CONSTRAINT chk_servicos_tempo_positivo CHECK (((tempo_previsto_horas IS NULL) OR (tempo_previsto_horas > (0)::numeric))),
    CONSTRAINT chk_servicos_valores_nao_negativos CHECK (((preco_base >= (0)::numeric) AND (custo >= (0)::numeric) AND ((aliquota_iss IS NULL) OR (aliquota_iss >= (0)::numeric)))),
    CONSTRAINT chk_servicos_vida_util_nao_negativa CHECK (((vida_util_dias IS NULL) OR (vida_util_dias >= 0)))
);

CREATE SEQUENCE public.servicos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.servicos_id_seq OWNED BY public.servicos.id;

CREATE TABLE public.sessoes_usuario (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    token_sessao text NOT NULL,
    refresh_token text,
    ip_address character varying(45),
    user_agent character varying(500),
    dispositivo_tipo character varying(50),
    sistema_operacional character varying(50),
    navegador character varying(50),
    data_inicio timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    ultimo_acesso timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_expiracao timestamp without time zone,
    ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL
);

CREATE SEQUENCE public.sessoes_usuario_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.sessoes_usuario_id_seq OWNED BY public.sessoes_usuario.id;

CREATE TABLE public.setores_empresa (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    nome character varying(255) NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0,
    ativo boolean DEFAULT true
);

CREATE SEQUENCE public.setores_empresa_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.setores_empresa_id_seq OWNED BY public.setores_empresa.id;

CREATE TABLE public.sincronizacoes (
    id bigint DEFAULT nextval('public.seq_sincronizacoes'::regclass) NOT NULL,
    integracao_id bigint,
    tipo_sincronizacao character varying(20),
    direcao character varying(20),
    entidade_origem character varying(100),
    entidade_destino character varying(100),
    filtros_aplicados text,
    data_inicio timestamp without time zone NOT NULL,
    data_fim timestamp without time zone,
    status character varying(20),
    total_registros_origem integer,
    registros_processados integer,
    registros_sucesso integer,
    registros_erro integer,
    registros_ignorados integer,
    progresso_percentual integer DEFAULT 0,
    velocidade_registros_segundo numeric(8,2),
    tempo_estimado_restante integer,
    erros_encontrados text,
    relatorio_execucao text,
    checkpoint_dados text,
    pode_retomar boolean DEFAULT false,
    automatica boolean DEFAULT false,
    agendamento_origem character varying(100),
    executada_por bigint,
    observacoes text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT sincronizacoes_direcao_check CHECK (((direcao)::text = ANY ((ARRAY['IMPORT'::character varying, 'EXPORT'::character varying, 'BIDIRECTIONAL'::character varying])::text[]))),
    CONSTRAINT sincronizacoes_status_check CHECK (((status)::text = ANY ((ARRAY['EM_ANDAMENTO'::character varying, 'CONCLUIDA'::character varying, 'FALHOU'::character varying, 'CANCELADA'::character varying, 'PARCIAL'::character varying])::text[]))),
    CONSTRAINT sincronizacoes_tipo_sincronizacao_check CHECK (((tipo_sincronizacao)::text = ANY ((ARRAY['FULL'::character varying, 'INCREMENTAL'::character varying, 'DIFERENCIAL'::character varying])::text[])))
);

CREATE TABLE public.situacao (
    id bigint NOT NULL,
    nm_situacao character varying(255) NOT NULL,
    ds_situacao character varying(1000),
    cor_situacao character varying(7),
    empresa_id bigint NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0,
    tipo_status character varying(20) DEFAULT 'ABERTURA'::character varying NOT NULL,
    ordem_exibicao integer DEFAULT 0 NOT NULL,
    CONSTRAINT ck_situacao_tipo_status CHECK (((tipo_status)::text = ANY ((ARRAY['ABERTURA'::character varying, 'PROGRESSO'::character varying, 'FINALIZACAO'::character varying, 'CONCLUIDO'::character varying])::text[])))
);

CREATE SEQUENCE public.situacao_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.situacao_id_seq OWNED BY public.situacao.id;

CREATE TABLE public.sped_fiscal (
    id bigint DEFAULT nextval('public.seq_sped_fiscal'::regclass) NOT NULL,
    empresa_id bigint,
    periodo_referencia character varying(6) NOT NULL,
    data_inicial date NOT NULL,
    data_final date NOT NULL,
    versao_layout character varying(10) DEFAULT '016'::character varying,
    finalidade_arquivo character varying(1) DEFAULT '0'::character varying,
    perfil_apresentacao character varying(1) DEFAULT 'A'::character varying,
    atividade_preponderante character varying(7),
    codigo_versao character varying(6),
    nome_arquivo_gerado character varying(255),
    caminho_arquivo character varying(500),
    tamanho_arquivo_bytes bigint,
    total_registros integer,
    hash_arquivo character varying(128),
    data_inicio_geracao timestamp without time zone,
    data_fim_geracao timestamp without time zone,
    status character varying(20),
    erros_validacao text,
    protocolo_envio character varying(50),
    data_transmissao timestamp without time zone,
    recibo_entrega character varying(100),
    observacoes text,
    gerado_por bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT sped_fiscal_finalidade_arquivo_check CHECK (((finalidade_arquivo)::text = ANY ((ARRAY['0'::character varying, '1'::character varying])::text[]))),
    CONSTRAINT sped_fiscal_perfil_apresentacao_check CHECK (((perfil_apresentacao)::text = ANY ((ARRAY['A'::character varying, 'B'::character varying, 'C'::character varying])::text[]))),
    CONSTRAINT sped_fiscal_status_check CHECK (((status)::text = ANY ((ARRAY['EM_PROCESSAMENTO'::character varying, 'GERADO'::character varying, 'TRANSMITIDO'::character varying, 'ERRO'::character varying, 'VALIDADO'::character varying])::text[])))
);

CREATE TABLE public.status_os (
    id bigint DEFAULT nextval('public.seq_status_os'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    nome character varying(100) NOT NULL,
    descricao text,
    codigo character varying(20) NOT NULL,
    cor_identificacao character varying(7),
    icone character varying(50),
    ordem_exibicao integer,
    permite_edicao boolean DEFAULT true,
    notifica_cliente boolean DEFAULT false,
    template_notificacao_id bigint,
    exige_aprovacao boolean DEFAULT false,
    finaliza_os boolean DEFAULT false,
    cancela_os boolean DEFAULT false,
    sistema boolean DEFAULT false,
    ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint
);

CREATE TABLE public.subareas_oficina (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    area_id bigint NOT NULL,
    descricao character varying(200) NOT NULL,
    ativo boolean DEFAULT true NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT ck_subarea_nome CHECK ((length(TRIM(BOTH FROM descricao)) > 0))
);

CREATE SEQUENCE public.subareas_oficina_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.subareas_oficina_id_seq OWNED BY public.subareas_oficina.id;

CREATE TABLE public.subgrupos_pecas (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    grupo_id bigint NOT NULL,
    descricao character varying(200) NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT ck_subgrupos_pecas_descricao CHECK ((length(TRIM(BOTH FROM descricao)) > 0))
);

CREATE SEQUENCE public.subgrupos_pecas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.subgrupos_pecas_id_seq OWNED BY public.subgrupos_pecas.id;

CREATE TABLE public.tabelas_precos (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    nome character varying(100) NOT NULL,
    descricao text,
    tipo_tabela character varying(20),
    grupo_cliente_id bigint,
    margem_lucro_padrao numeric(5,2),
    desconto_maximo_permitido numeric(5,2) DEFAULT 0,
    data_inicio date,
    data_fim date,
    ativo boolean DEFAULT true,
    padrao boolean DEFAULT false,
    observacoes text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0
);

CREATE SEQUENCE public.tabelas_precos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.tabelas_precos_id_seq OWNED BY public.tabelas_precos.id;

CREATE TABLE public.tags_itens_ordem_servico_empresa (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    descricao character varying(100) NOT NULL,
    cor character varying(9) NOT NULL,
    criado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE public.tags_itens_ordem_servico_empresa_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.tags_itens_ordem_servico_empresa_id_seq OWNED BY public.tags_itens_ordem_servico_empresa.id;

CREATE TABLE public.tempos_execucao (
    id bigint DEFAULT nextval('public.seq_tempos_execucao'::regclass) NOT NULL,
    ordem_servico_id bigint,
    etapa_workflow_id bigint,
    servico_id bigint,
    funcionario_id bigint,
    tipo_tempo character varying(20),
    data_inicio timestamp without time zone NOT NULL,
    data_fim timestamp without time zone,
    duracao_minutos integer,
    descricao_atividade text,
    produtivo boolean DEFAULT true,
    motivo_improdutivo text,
    observacoes text,
    pausas_realizadas jsonb,
    equipamentos_utilizados jsonb,
    eficiencia_percentual numeric(5,2),
    versao integer DEFAULT 0,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    empresa_id bigint,
    item_os_servico_id bigint,
    estado character varying(20),
    segundos_ativos bigint DEFAULT 0 NOT NULL,
    trecho_inicio timestamp without time zone,
    nome_funcionario character varying(255),
    CONSTRAINT chk_patio_tempo_estado CHECK (((estado IS NULL) OR ((estado)::text = ANY ((ARRAY['EM_EXECUCAO'::character varying, 'PAUSADO'::character varying, 'FINALIZADO'::character varying])::text[])))),
    CONSTRAINT chk_patio_tempo_segundos CHECK ((segundos_ativos >= 0)),
    CONSTRAINT chk_tempos_execucao_tipo CHECK (((tipo_tempo)::text = ANY ((ARRAY['DIAGNOSTICO'::character varying, 'EXECUCAO'::character varying, 'TESTE'::character varying, 'ESPERA'::character varying, 'RETRABALHO'::character varying])::text[])))
);

CREATE TABLE public.tentativas_login (
    id bigint NOT NULL,
    empresa_id bigint,
    email character varying(255) NOT NULL,
    ip_address character varying(45) NOT NULL,
    sucesso boolean DEFAULT false,
    data_tentativa timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL
);

CREATE SEQUENCE public.tentativas_login_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.tentativas_login_id_seq OWNED BY public.tentativas_login.id;

CREATE TABLE public.termos_empresa (
    empresa_id bigint NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    atualizado_por bigint,
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    termo_lgpd text,
    termo_garantia text,
    termo_quitacao text,
    termo_pecas_fornecidas text,
    termo_responsabilidade text,
    declaracao_permanencia text,
    termo_corte_selo_placa text,
    declaracao_assinatura_os text
);

CREATE TABLE public.tipos_combustivel (
    id bigint NOT NULL,
    nome character varying(30) NOT NULL,
    versao integer DEFAULT 0,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint
);

CREATE SEQUENCE public.tipos_combustivel_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.tipos_combustivel_id_seq OWNED BY public.tipos_combustivel.id;

CREATE TABLE public.tokens_api (
    id bigint DEFAULT nextval('public.seq_tokens_api'::regclass) NOT NULL,
    empresa_id bigint,
    integracao_id bigint,
    nome_token character varying(100) NOT NULL,
    tipo_token character varying(20),
    valor_token text NOT NULL,
    escopo_permissoes text,
    data_criacao timestamp without time zone NOT NULL,
    data_expiracao timestamp without time zone,
    renovacao_automatica boolean DEFAULT false,
    token_renovacao text,
    endpoint_renovacao character varying(500),
    status character varying(20),
    ultimo_uso timestamp without time zone,
    total_usos bigint DEFAULT 0,
    limite_uso_diario integer,
    usos_hoje integer DEFAULT 0,
    ip_restricoes text,
    observacoes text,
    criado_por bigint,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT tokens_api_status_check CHECK (((status)::text = ANY ((ARRAY['ATIVO'::character varying, 'EXPIRADO'::character varying, 'REVOGADO'::character varying, 'SUSPENSO'::character varying])::text[]))),
    CONSTRAINT tokens_api_tipo_token_check CHECK (((tipo_token)::text = ANY ((ARRAY['ACCESS_TOKEN'::character varying, 'REFRESH_TOKEN'::character varying, 'API_KEY'::character varying, 'CLIENT_SECRET'::character varying])::text[])))
);

CREATE TABLE public.tokens_recuperacao_senha (
    id bigint NOT NULL,
    token character varying(255) NOT NULL,
    usuario_id bigint NOT NULL,
    data_criacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_expiracao timestamp without time zone NOT NULL,
    usado boolean DEFAULT false NOT NULL,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL
);

CREATE SEQUENCE public.tokens_recuperacao_senha_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.tokens_recuperacao_senha_id_seq OWNED BY public.tokens_recuperacao_senha.id;

CREATE TABLE public.treinamentos (
    id bigint DEFAULT nextval('public.seq_treinamentos'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    nome_treinamento character varying(255) NOT NULL,
    descricao text,
    categoria character varying(100),
    tipo_treinamento character varying(20),
    instrutor_interno_id bigint,
    instrutor_externo character varying(255),
    empresa_treinamento character varying(255),
    carga_horaria integer NOT NULL,
    data_inicio date NOT NULL,
    data_fim date NOT NULL,
    local_realizacao character varying(255),
    capacidade_maxima integer,
    custo_total numeric(10,2),
    custo_por_participante numeric(8,2),
    objetivo_treinamento text,
    conteudo_programatico text,
    material_necessario text,
    certificacao_emitida boolean DEFAULT false,
    nome_certificacao character varying(255),
    validade_certificacao_meses integer,
    obrigatorio boolean DEFAULT false,
    cargos_obrigatorios jsonb,
    departamentos_obrigatorios jsonb,
    status character varying(20),
    avaliacao_media numeric(3,2),
    observacoes text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint,
    nome_instrutor_funcionario character varying(255),
    CONSTRAINT chk_treinamentos_status CHECK (((status)::text = ANY ((ARRAY['PLANEJADO'::character varying, 'EM_ANDAMENTO'::character varying, 'CONCLUIDO'::character varying, 'CANCELADO'::character varying, 'ADIADO'::character varying])::text[]))),
    CONSTRAINT chk_treinamentos_tipo CHECK (((tipo_treinamento)::text = ANY ((ARRAY['INTERNO'::character varying, 'EXTERNO'::character varying, 'ONLINE'::character varying, 'PRESENCIAL'::character varying, 'EAD'::character varying])::text[])))
);

CREATE TABLE public.trial_aceites_legais (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    versao character varying(80) NOT NULL,
    celular character varying(20) NOT NULL,
    aceito_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE public.trial_aceites_legais_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.trial_aceites_legais_id_seq OWNED BY public.trial_aceites_legais.id;

CREATE TABLE public.trial_cadastro_tentativas (
    id bigint NOT NULL,
    ip_hash character(64) NOT NULL,
    email_hash character(64) NOT NULL,
    criado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE public.trial_cadastro_tentativas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.trial_cadastro_tentativas_id_seq OWNED BY public.trial_cadastro_tentativas.id;

CREATE TABLE public.tributos_reforma_item_compra (
    item_compra_id bigint NOT NULL,
    ii_base_calculo numeric(14,2),
    ii_despesas_aduaneiras numeric(14,2),
    ii_valor numeric(14,2),
    ii_iof numeric(14,2),
    cst_ibs_cbs character varying(10),
    classificacao_tributaria character varying(30),
    base_calculo numeric(14,2),
    ibs_uf_aliquota numeric(9,4),
    ibs_uf_reducao_aliquota numeric(9,4),
    ibs_uf_aliquota_efetiva numeric(9,4),
    ibs_uf_percentual_diferimento numeric(9,4),
    ibs_uf_valor_diferimento numeric(14,2),
    ibs_uf_cashback numeric(14,2),
    ibs_uf_valor numeric(14,2),
    ibs_municipio_aliquota numeric(9,4),
    ibs_municipio_reducao_aliquota numeric(9,4),
    ibs_municipio_aliquota_efetiva numeric(9,4),
    ibs_municipio_percentual_diferimento numeric(9,4),
    ibs_municipio_valor_diferimento numeric(14,2),
    ibs_municipio_cashback numeric(14,2),
    ibs_municipio_valor numeric(14,2),
    cbs_aliquota numeric(9,4),
    cbs_reducao_aliquota numeric(9,4),
    cbs_aliquota_efetiva numeric(9,4),
    cbs_percentual_diferimento numeric(9,4),
    cbs_valor_diferimento numeric(14,2),
    cbs_cashback numeric(14,2),
    cbs_valor numeric(14,2),
    ibs_valor_total numeric(14,2),
    codigo_credito_presumido character varying(30),
    credito_presumido_base_calculo numeric(14,2),
    credito_presumido_ibs_aliquota numeric(9,4),
    credito_presumido_ibs_valor numeric(14,2),
    credito_presumido_ibs_suspensivo numeric(14,2),
    credito_presumido_cbs_aliquota numeric(9,4),
    credito_presumido_cbs_valor numeric(14,2),
    credito_presumido_cbs_suspensivo numeric(14,2),
    zfm_periodo_apuracao character varying(20),
    zfm_classificacao_apropriacao character varying(30),
    zfm_valor_saldo_devedor numeric(14,2),
    cst_regular character varying(10),
    classificacao_regular character varying(30),
    regular_ibs_uf_aliquota numeric(9,4),
    regular_ibs_uf_valor numeric(14,2),
    regular_ibs_municipio_aliquota numeric(9,4),
    regular_ibs_municipio_valor numeric(14,2),
    regular_cbs_aliquota numeric(9,4),
    regular_cbs_valor numeric(14,2),
    governamental_ibs_uf_aliquota numeric(9,4),
    governamental_ibs_uf_valor numeric(14,2),
    governamental_ibs_municipio_aliquota numeric(9,4),
    governamental_ibs_municipio_valor numeric(14,2),
    governamental_cbs_aliquota numeric(9,4),
    governamental_cbs_valor numeric(14,2),
    monofasico_quantidade numeric(14,4),
    monofasico_ibs_aliquota_ad_rem numeric(14,4),
    monofasico_ibs_valor numeric(14,2),
    monofasico_cbs_aliquota_ad_rem numeric(14,4),
    monofasico_cbs_valor numeric(14,2),
    monofasico_retencao_quantidade numeric(14,4),
    monofasico_retencao_ibs_aliquota_ad_rem numeric(14,4),
    monofasico_retencao_ibs_valor numeric(14,2),
    monofasico_retencao_cbs_aliquota_ad_rem numeric(14,4),
    monofasico_retencao_cbs_valor numeric(14,2),
    monofasico_anterior_quantidade numeric(14,4),
    monofasico_anterior_ibs_aliquota_ad_rem numeric(14,4),
    monofasico_anterior_ibs_valor numeric(14,2),
    monofasico_anterior_cbs_aliquota_ad_rem numeric(14,4),
    monofasico_anterior_cbs_valor numeric(14,2),
    diferimento_ibs_percentual numeric(9,4),
    diferimento_ibs_valor numeric(14,2),
    diferimento_cbs_percentual numeric(9,4),
    diferimento_cbs_valor numeric(14,2),
    diferimento_ibs_total numeric(14,2),
    diferimento_cbs_total numeric(14,2),
    ajuste_periodo_apuracao character varying(20),
    ajuste_valor_ibs numeric(14,2),
    ajuste_valor_cbs numeric(14,2),
    transferencia_ibs_valor numeric(14,2),
    transferencia_cbs_valor numeric(14,2),
    estorno_ibs_valor numeric(14,2),
    estorno_cbs_valor numeric(14,2),
    atualizado_em timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE public.unidades_medida (
    id bigint NOT NULL,
    nome character varying(50) NOT NULL,
    sigla character varying(10) NOT NULL,
    ativo boolean DEFAULT true,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    empresa_id bigint NOT NULL,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL
);

CREATE SEQUENCE public.unidades_medida_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.unidades_medida_id_seq OWNED BY public.unidades_medida.id;

CREATE TABLE public.usuarios (
    id bigint NOT NULL,
    empresa_id bigint NOT NULL,
    nome_completo character varying(255) NOT NULL,
    email character varying(255) NOT NULL,
    senha character varying(255) NOT NULL,
    ativo boolean DEFAULT true,
    bloqueado boolean DEFAULT false,
    data_bloqueio timestamp without time zone,
    motivo_bloqueio character varying(255),
    deve_trocar_senha boolean DEFAULT false,
    ultimo_acesso timestamp without time zone,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    login character varying(80) NOT NULL,
    grupo_id bigint NOT NULL,
    CONSTRAINT ck_usuarios_login_formato CHECK ((((login)::text = lower((login)::text)) AND ((login)::text ~ '^[a-z0-9._-]{3,80}$'::text)))
);

CREATE SEQUENCE public.usuarios_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.usuarios_id_seq OWNED BY public.usuarios.id;

CREATE TABLE public.veiculos (
    id bigint NOT NULL,
    empresa_id bigint,
    cliente_id bigint NOT NULL,
    marca_id bigint,
    modelo_id bigint,
    ano_modelo_id bigint,
    placa character varying(10) NOT NULL,
    renavam character varying(11),
    chassi character varying(17),
    numero_motor character varying(50),
    cor_externa character varying(50),
    quilometragem_atual integer DEFAULT 0,
    quilometragem_cadastro integer DEFAULT 0,
    data_ultima_revisao date,
    proxima_revisao_km integer,
    proxima_revisao_data date,
    status character varying(20),
    observacoes text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0,
    combustivel_id bigint,
    direcao character varying(30),
    cambio character varying(30),
    ar_condicionado boolean,
    portas integer,
    geracao character varying(40),
    frota character varying(80),
    tipo_veiculo character varying(80),
    acessorios character varying(2000),
    cilindrada numeric(5,2),
    quantidade_valvulas integer,
    quantidade_cilindros integer,
    nome_motor character varying(100),
    codigo_motor character varying(80),
    potencias_cv character varying(180),
    linha character varying(80),
    entrada_ar character varying(80),
    sistema_freios character varying(80),
    sistema_tracao character varying(80),
    sistema_injecao character varying(80),
    configuracao_motor character varying(80),
    freio_dianteiro character varying(80),
    freio_traseiro character varying(80)
);

CREATE SEQUENCE public.veiculos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.veiculos_id_seq OWNED BY public.veiculos.id;

CREATE TABLE public.videos_servicos (
    id bigint DEFAULT nextval('public.seq_videos_servicos'::regclass) NOT NULL,
    ordem_servico_id bigint,
    diagnostico_id bigint,
    tipo_video character varying(20),
    titulo character varying(255) NOT NULL,
    descricao text,
    arquivo_url character varying(500) NOT NULL,
    arquivo_nome character varying(255),
    arquivo_tamanho bigint,
    duracao_segundos integer,
    formato character varying(10),
    qualidade character varying(10),
    thumbnail_url character varying(500),
    data_video timestamp without time zone,
    usuario_upload_id bigint,
    visivel_cliente boolean DEFAULT true,
    observacoes text,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    criado_por bigint,
    atualizado_por bigint,
    CONSTRAINT chk_videos_servicos_tipo CHECK (((tipo_video)::text = ANY ((ARRAY['EXPLICATIVO'::character varying, 'DEMONSTRATIVO'::character varying, 'PROBLEMA'::character varying, 'TESTE'::character varying, 'OUTROS'::character varying])::text[])))
);

CREATE VIEW public.vw_aprovacoes_pendentes AS
 SELECT ac.id,
    ac.ordem_servico_id,
    os.numero_os,
    os.empresa_id,
    ac.tipo_aprovacao,
    ac.descricao,
    ac.valor_aprovado,
    ac.data_solicitacao,
    ac.data_expiracao,
    ac.metodo_aprovacao,
    (EXTRACT(epoch FROM ((ac.data_expiracao)::timestamp with time zone - CURRENT_TIMESTAMP)) / (3600)::numeric) AS horas_ate_expiracao
   FROM (public.aprovacoes_cliente ac
     JOIN public.ordens_servico os ON ((ac.ordem_servico_id = os.id)))
  WHERE (((ac.status)::text = 'PENDENTE'::text) AND (ac.data_expiracao > CURRENT_TIMESTAMP))
  ORDER BY ac.data_expiracao;

CREATE VIEW public.vw_avaliacoes_desempenho AS
 SELECT a.id,
    f.empresa_id,
    f.nome_completo AS funcionario_nome,
    f.matricula,
    c.nome AS cargo_nome,
    a.periodo_avaliacao,
    a.tipo_avaliacao,
    a.nota_geral,
    a.recomendacao,
    a.data_avaliacao,
    a.aprovada_rh,
    av.nome_completo AS avaliador_nome
   FROM (((public.avaliacoes_funcionarios a
     JOIN public.funcionarios f ON ((a.funcionario_id = f.id)))
     LEFT JOIN public.cargos c ON ((f.cargo_id = c.id)))
     LEFT JOIN public.funcionarios av ON ((a.avaliador_id = av.id)))
  ORDER BY a.data_avaliacao DESC;

CREATE VIEW public.vw_certificacoes_vencendo AS
 SELECT c.id,
    f.nome_completo AS funcionario_nome,
    f.matricula,
    c.nome_certificacao,
    c.entidade_certificadora,
    c.data_validade,
    (c.data_validade - CURRENT_DATE) AS dias_para_vencer
   FROM (public.certificacoes c
     JOIN public.funcionarios f ON ((c.funcionario_id = f.id)))
  WHERE (((c.status)::text = 'VALIDA'::text) AND (c.tem_validade = true) AND ((c.data_validade >= CURRENT_DATE) AND (c.data_validade <= (CURRENT_DATE + '30 days'::interval))))
  ORDER BY c.data_validade;

CREATE VIEW public.vw_comissoes_pendentes AS
 SELECT c.id,
    c.empresa_id,
    f.nome_completo AS funcionario_nome,
    f.matricula,
    c.tipo_comissao,
    c.periodo_referencia,
    c.valor_comissao,
    c.valor_liquido,
    c.status_pagamento,
    c.data_competencia
   FROM (public.comissoes c
     JOIN public.funcionarios f ON ((c.funcionario_id = f.id)))
  WHERE ((c.status_pagamento)::text = ANY ((ARRAY['CALCULADA'::character varying, 'APROVADA'::character varying])::text[]))
  ORDER BY c.data_competencia DESC;

CREATE VIEW public.vw_diagnosticos_resumo AS
 SELECT d.ordem_servico_id,
    os.numero_os,
    os.empresa_id,
    count(*) AS total_diagnosticos,
    sum(
        CASE
            WHEN ((d.urgencia)::text = 'CRITICA'::text) THEN 1
            ELSE 0
        END) AS total_criticos,
    sum(
        CASE
            WHEN d.impacto_seguranca THEN 1
            ELSE 0
        END) AS total_impacto_seguranca,
    sum(
        CASE
            WHEN d.aprovado_cliente THEN 1
            ELSE 0
        END) AS total_aprovados,
    sum(d.custo_estimado) AS custo_total_estimado
   FROM (public.diagnosticos d
     JOIN public.ordens_servico os ON ((d.ordem_servico_id = os.id)))
  GROUP BY d.ordem_servico_id, os.numero_os, os.empresa_id;

CREATE VIEW public.vw_ferias_programadas AS
 SELECT f.id,
    func.empresa_id,
    func.nome_completo AS funcionario_nome,
    func.matricula,
    d.nome AS departamento_nome,
    f.data_inicio_ferias,
    f.data_fim_ferias,
    f.dias_usufruir,
    f.status,
    sub.nome_completo AS substituto_nome
   FROM (((public.ferias_funcionarios f
     JOIN public.funcionarios func ON ((f.funcionario_id = func.id)))
     LEFT JOIN public.departamentos d ON ((func.departamento_id = d.id)))
     LEFT JOIN public.funcionarios sub ON ((f.substituido_por = sub.id)))
  WHERE ((f.status)::text = ANY ((ARRAY['PROGRAMADAS'::character varying, 'EM_ANDAMENTO'::character varying])::text[]))
  ORDER BY f.data_inicio_ferias;

CREATE VIEW public.vw_funcionarios_ativos AS
 SELECT f.id,
    f.empresa_id,
    f.matricula,
    f.nome_completo,
    f.cpf,
    f.data_admissao,
    f.status,
    c.nome AS cargo_nome,
    d.nome AS departamento_nome,
    f.salario_base
   FROM ((public.funcionarios f
     LEFT JOIN public.cargos c ON ((f.cargo_id = c.id)))
     LEFT JOIN public.departamentos d ON ((f.departamento_id = d.id)))
  WHERE ((f.status)::text = 'ATIVO'::text);

CREATE VIEW public.vw_mecanicos_disponiveis AS
 SELECT m.id,
    f.empresa_id,
    f.nome_completo,
    m.codigo_mecanico,
    m.nivel_experiencia,
    m.anos_experiencia,
    m.produtividade_media,
    m.qualidade_media,
    m.avaliacao_media_cliente,
    m.total_os_executadas,
    m.percentual_retrabalho,
    m.ativo_execucao
   FROM (public.mecanicos m
     JOIN public.funcionarios f ON ((m.funcionario_id = f.id)))
  WHERE ((m.ativo_execucao = true) AND ((f.status)::text = 'ATIVO'::text))
  ORDER BY m.produtividade_media DESC;

CREATE VIEW public.vw_ordens_servico_com_avaliacao AS
 SELECT os.id,
    os.numero_os,
    os.empresa_id,
    os.cliente_id,
    os.veiculo_id,
    os.data_abertura,
    os.data_entrega,
    os.valor_total,
    av.nota_geral,
    av.nota_atendimento,
    av.nota_qualidade_servico,
    av.nota_prazo_entrega,
    av.comentario_positivo,
    av.comentario_negativo,
    av.recomendaria_oficina,
    av.data_avaliacao
   FROM (public.ordens_servico os
     LEFT JOIN public.avaliacoes_servico av ON ((os.id = av.ordem_servico_id)));

CREATE VIEW public.vw_ordens_servico_por_status AS
 SELECT os.empresa_id,
    s.nome AS status_nome,
    s.codigo AS status_codigo,
    count(*) AS total_ordens,
    sum(os.valor_total) AS valor_total,
    avg(os.valor_total) AS valor_medio,
    sum(
        CASE
            WHEN os.aprovado_cliente THEN 1
            ELSE 0
        END) AS total_aprovadas,
    avg(os.tempo_total_execucao_minutos) AS tempo_medio_execucao
   FROM (public.ordens_servico os
     JOIN public.status_os s ON ((os.status_id = s.id)))
  GROUP BY os.empresa_id, s.id, s.nome, s.codigo;

CREATE TABLE public.workflow_os (
    id bigint DEFAULT nextval('public.seq_workflow_os'::regclass) NOT NULL,
    empresa_id bigint NOT NULL,
    nome character varying(100) NOT NULL,
    descricao text,
    tipo_os_aplicavel jsonb,
    ativo boolean DEFAULT true,
    padrao boolean DEFAULT false,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    criado_por bigint,
    versao integer DEFAULT 0,
    data_atualizacao timestamp without time zone,
    atualizado_por bigint
);

CREATE VIEW public.vw_workflow_execucao_status AS
 SELECT ew.ordem_servico_id,
    os.numero_os,
    os.empresa_id,
    w.nome AS workflow_nome,
    et.nome AS etapa_nome,
    et.ordem_execucao,
    ew.status,
    ew.data_inicio,
    ew.data_fim,
    ew.tempo_execucao_real_minutos,
    et.tempo_estimado_minutos,
        CASE
            WHEN ((ew.tempo_execucao_real_minutos IS NOT NULL) AND (et.tempo_estimado_minutos IS NOT NULL)) THEN round((((ew.tempo_execucao_real_minutos)::numeric / (et.tempo_estimado_minutos)::numeric) * (100)::numeric), 2)
            ELSE NULL::numeric
        END AS percentual_tempo_estimado
   FROM (((public.execucoes_workflow ew
     JOIN public.ordens_servico os ON ((ew.ordem_servico_id = os.id)))
     JOIN public.etapas_workflow et ON ((ew.etapa_workflow_id = et.id)))
     JOIN public.workflow_os w ON ((et.workflow_id = w.id)));

CREATE TABLE public.webhooks (
    id bigint DEFAULT nextval('public.seq_webhooks'::regclass) NOT NULL,
    empresa_id bigint,
    nome_webhook character varying(100) NOT NULL,
    url_destino character varying(500) NOT NULL,
    eventos_interesse text,
    metodo_http character varying(10) DEFAULT 'POST'::character varying,
    headers_customizados text,
    formato_payload character varying(20),
    template_payload text,
    autenticacao_tipo character varying(20),
    autenticacao_dados text,
    secret_token character varying(255),
    ssl_verificacao boolean DEFAULT true,
    timeout_segundos integer DEFAULT 30,
    max_tentativas integer DEFAULT 3,
    intervalo_retry_segundos integer DEFAULT 60,
    ativo boolean DEFAULT true,
    eventos_processados bigint DEFAULT 0,
    eventos_sucesso bigint DEFAULT 0,
    eventos_erro bigint DEFAULT 0,
    ultima_execucao timestamp without time zone,
    proximo_retry timestamp without time zone,
    status_atual character varying(20),
    observacoes text,
    configurado_por bigint,
    data_configuracao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    data_cadastro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    criado_por bigint,
    atualizado_por bigint,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT webhooks_autenticacao_tipo_check CHECK (((autenticacao_tipo)::text = ANY ((ARRAY['NONE'::character varying, 'API_KEY'::character varying, 'BEARER'::character varying, 'BASIC'::character varying, 'CUSTOM'::character varying])::text[]))),
    CONSTRAINT webhooks_formato_payload_check CHECK (((formato_payload)::text = ANY ((ARRAY['JSON'::character varying, 'XML'::character varying, 'FORM_URLENCODED'::character varying])::text[]))),
    CONSTRAINT webhooks_metodo_http_check CHECK (((metodo_http)::text = ANY ((ARRAY['POST'::character varying, 'PUT'::character varying, 'PATCH'::character varying])::text[]))),
    CONSTRAINT webhooks_status_atual_check CHECK (((status_atual)::text = ANY ((ARRAY['ATIVO'::character varying, 'ERRO'::character varying, 'DESABILITADO'::character varying])::text[])))
);

ALTER TABLE ONLY public.acessorios_veiculo ALTER COLUMN id SET DEFAULT nextval('public.acessorios_veiculo_id_seq'::regclass);

ALTER TABLE ONLY public.agd_reservas_recursos_os ALTER COLUMN id SET DEFAULT nextval('public.agd_reservas_recursos_os_id_seq'::regclass);

ALTER TABLE ONLY public.anos_modelo ALTER COLUMN id SET DEFAULT nextval('public.anos_modelo_id_seq'::regclass);

ALTER TABLE ONLY public.aplicacoes_servico_modelo ALTER COLUMN id SET DEFAULT nextval('public.aplicacoes_servico_modelo_id_seq'::regclass);

ALTER TABLE ONLY public.assinaturas_empresas ALTER COLUMN id SET DEFAULT nextval('public.assinaturas_empresas_id_seq'::regclass);

ALTER TABLE ONLY public.autorizacoes_fiscais_empresa ALTER COLUMN id SET DEFAULT nextval('public.autorizacoes_fiscais_empresa_id_seq'::regclass);

ALTER TABLE ONLY public.categorias_cliente ALTER COLUMN id SET DEFAULT nextval('public.categorias_cliente_id_seq'::regclass);

ALTER TABLE ONLY public.categorias_produtos ALTER COLUMN id SET DEFAULT nextval('public.categorias_produtos_id_seq'::regclass);

ALTER TABLE ONLY public.checklist ALTER COLUMN id SET DEFAULT nextval('public.checklist_id_seq'::regclass);

ALTER TABLE ONLY public.cliente ALTER COLUMN id SET DEFAULT nextval('public.cliente_id_seq'::regclass);

ALTER TABLE ONLY public.com_notificacoes_sistema ALTER COLUMN id SET DEFAULT nextval('public.seq_com_notificacoes_sistema_id'::regclass);

ALTER TABLE ONLY public.configuracoes_agendamento_indisponibilidades ALTER COLUMN id SET DEFAULT nextval('public.configuracoes_agendamento_indisponibilidades_id_seq'::regclass);

ALTER TABLE ONLY public.configuracoes_boleto_contas_bancarias ALTER COLUMN id SET DEFAULT nextval('public.configuracoes_boleto_contas_bancarias_id_seq'::regclass);

ALTER TABLE ONLY public.configuracoes_boleto_mensagens ALTER COLUMN id SET DEFAULT nextval('public.configuracoes_boleto_mensagens_id_seq'::regclass);

ALTER TABLE ONLY public.configuracoes_conectores_empresa ALTER COLUMN id SET DEFAULT nextval('public.configuracoes_conectores_empresa_id_seq'::regclass);

ALTER TABLE ONLY public.configuracoes_empresa ALTER COLUMN id SET DEFAULT nextval('public.configuracoes_empresa_id_seq'::regclass);

ALTER TABLE ONLY public.configuracoes_feriados_locais_itens ALTER COLUMN id SET DEFAULT nextval('public.configuracoes_feriados_locais_itens_id_seq'::regclass);

ALTER TABLE ONLY public.configuracoes_fiscais ALTER COLUMN id SET DEFAULT nextval('public.configuracoes_fiscais_id_seq'::regclass);

ALTER TABLE ONLY public.configuracoes_oficina ALTER COLUMN id SET DEFAULT nextval('public.configuracoes_oficina_id_seq'::regclass);

ALTER TABLE ONLY public.contas_bancarias ALTER COLUMN id SET DEFAULT nextval('public.fin_contas_bancarias_id_seq'::regclass);

ALTER TABLE ONLY public.contas_bancarias_contatos ALTER COLUMN id SET DEFAULT nextval('public.contas_bancarias_contatos_id_seq'::regclass);

ALTER TABLE ONLY public.contatos_clientes ALTER COLUMN id SET DEFAULT nextval('public.contatos_clientes_id_seq'::regclass);

ALTER TABLE ONLY public.contatos_empresa ALTER COLUMN id SET DEFAULT nextval('public.contatos_empresa_id_seq'::regclass);

ALTER TABLE ONLY public.contatos_fiscais_empresa ALTER COLUMN id SET DEFAULT nextval('public.contatos_fiscais_empresa_id_seq'::regclass);

ALTER TABLE ONLY public.contatos_fornecedor ALTER COLUMN id SET DEFAULT nextval('public.contatos_fornecedor_id_seq'::regclass);

ALTER TABLE ONLY public.creditos_fornecedor ALTER COLUMN id SET DEFAULT nextval('public.creditos_fornecedor_id_seq'::regclass);

ALTER TABLE ONLY public.dashboard_componentes_usuario ALTER COLUMN id SET DEFAULT nextval('public.dashboard_componentes_usuario_id_seq'::regclass);

ALTER TABLE ONLY public.departamentos_contabio ALTER COLUMN id SET DEFAULT nextval('public.departamentos_contabio_id_seq'::regclass);

ALTER TABLE ONLY public.documentos_clientes ALTER COLUMN id SET DEFAULT nextval('public.documentos_clientes_id_seq'::regclass);

ALTER TABLE ONLY public.enderecos_clientes ALTER COLUMN id SET DEFAULT nextval('public.enderecos_clientes_id_seq'::regclass);

ALTER TABLE ONLY public.enderecos_empresa ALTER COLUMN id SET DEFAULT nextval('public.enderecos_empresa_id_seq'::regclass);

ALTER TABLE ONLY public.entregas_materiais ALTER COLUMN id SET DEFAULT nextval('public.entregas_materiais_id_seq'::regclass);

ALTER TABLE ONLY public.etiquetas_financeiras ALTER COLUMN id SET DEFAULT nextval('public.etiquetas_financeiras_id_seq'::regclass);

ALTER TABLE ONLY public.etiquetas_ordem_servico ALTER COLUMN id SET DEFAULT nextval('public.etiquetas_ordem_servico_id_seq'::regclass);

ALTER TABLE ONLY public.etiquetas_venda_direta ALTER COLUMN id SET DEFAULT nextval('public.etiquetas_venda_direta_id_seq'::regclass);

ALTER TABLE ONLY public.fabricantes_pecas ALTER COLUMN id SET DEFAULT nextval('public.fabricantes_pecas_id_seq'::regclass);

ALTER TABLE ONLY public.fin_anexos_titulos ALTER COLUMN id SET DEFAULT nextval('public.fin_anexos_titulos_id_seq'::regclass);

ALTER TABLE ONLY public.fin_boletos_arquivos ALTER COLUMN id SET DEFAULT nextval('public.fin_boletos_arquivos_id_seq'::regclass);

ALTER TABLE ONLY public.fin_boletos_bancarios ALTER COLUMN id SET DEFAULT nextval('public.fin_boletos_bancarios_id_seq'::regclass);

ALTER TABLE ONLY public.fin_centros_custo ALTER COLUMN id SET DEFAULT nextval('public.fin_centros_custo_id_seq'::regclass);

ALTER TABLE ONLY public.fin_comissao_conta_pagar ALTER COLUMN id SET DEFAULT nextval('public.fin_comissao_conta_pagar_id_seq'::regclass);

ALTER TABLE ONLY public.fin_comissoes_funcionarios ALTER COLUMN id SET DEFAULT nextval('public.fin_comissoes_funcionarios_id_seq'::regclass);

ALTER TABLE ONLY public.fin_conciliacoes_bancarias ALTER COLUMN id SET DEFAULT nextval('public.fin_conciliacoes_bancarias_id_seq'::regclass);

ALTER TABLE ONLY public.fin_condicao_pagamento_parcelas ALTER COLUMN id SET DEFAULT nextval('public.fin_condicao_pagamento_parcelas_id_seq'::regclass);

ALTER TABLE ONLY public.fin_condicoes_pagamento ALTER COLUMN id SET DEFAULT nextval('public.fin_condicoes_pagamento_id_seq'::regclass);

ALTER TABLE ONLY public.fin_contas_pagar ALTER COLUMN id SET DEFAULT nextval('public.fin_contas_pagar_id_seq'::regclass);

ALTER TABLE ONLY public.fin_contas_receber ALTER COLUMN id SET DEFAULT nextval('public.fin_contas_receber_id_seq'::regclass);

ALTER TABLE ONLY public.fin_contas_receber_observacoes ALTER COLUMN id SET DEFAULT nextval('public.fin_contas_receber_observacoes_id_seq'::regclass);

ALTER TABLE ONLY public.fin_dre_planos_desconsiderados ALTER COLUMN id SET DEFAULT nextval('public.fin_dre_planos_desconsiderados_id_seq'::regclass);

ALTER TABLE ONLY public.fin_faturas ALTER COLUMN id SET DEFAULT nextval('public.fin_faturas_id_seq'::regclass);

ALTER TABLE ONLY public.fin_fechamento_caixa ALTER COLUMN id SET DEFAULT nextval('public.fin_fechamento_caixa_id_seq'::regclass);

ALTER TABLE ONLY public.fin_fluxo_caixa ALTER COLUMN id SET DEFAULT nextval('public.fin_fluxo_caixa_id_seq'::regclass);

ALTER TABLE ONLY public.fin_formas_pagamento ALTER COLUMN id SET DEFAULT nextval('public.fin_formas_pagamento_id_seq'::regclass);

ALTER TABLE ONLY public.fin_grupos_contas_pagar ALTER COLUMN id SET DEFAULT nextval('public.fin_grupos_contas_pagar_id_seq'::regclass);

ALTER TABLE ONLY public.fin_grupos_contas_receber ALTER COLUMN id SET DEFAULT nextval('public.fin_grupos_contas_receber_id_seq'::regclass);

ALTER TABLE ONLY public.fin_impostos ALTER COLUMN id SET DEFAULT nextval('public.fin_impostos_id_seq'::regclass);

ALTER TABLE ONLY public.fin_itens_fatura ALTER COLUMN id SET DEFAULT nextval('public.fin_itens_fatura_id_seq'::regclass);

ALTER TABLE ONLY public.fin_lancamentos_contabeis ALTER COLUMN id SET DEFAULT nextval('public.fin_lancamentos_contabeis_id_seq'::regclass);

ALTER TABLE ONLY public.fin_lancamentos_migrados ALTER COLUMN id SET DEFAULT nextval('public.fin_lancamentos_migrados_id_seq'::regclass);

ALTER TABLE ONLY public.fin_nfe ALTER COLUMN id SET DEFAULT nextval('public.fin_nfe_id_seq'::regclass);

ALTER TABLE ONLY public.fin_pagamentos ALTER COLUMN id SET DEFAULT nextval('public.fin_pagamentos_id_seq'::regclass);

ALTER TABLE ONLY public.fin_parcelas_pagamento ALTER COLUMN id SET DEFAULT nextval('public.fin_parcelas_pagamento_id_seq'::regclass);

ALTER TABLE ONLY public.fin_plano_contas ALTER COLUMN id SET DEFAULT nextval('public.fin_plano_contas_id_seq'::regclass);

ALTER TABLE ONLY public.fin_previsoes_pagamento ALTER COLUMN id SET DEFAULT nextval('public.fin_previsoes_pagamento_id_seq'::regclass);

ALTER TABLE ONLY public.fin_recebimentos_titulos ALTER COLUMN id SET DEFAULT nextval('public.fin_recebimentos_titulos_id_seq'::regclass);

ALTER TABLE ONLY public.fin_renegociacoes ALTER COLUMN id SET DEFAULT nextval('public.fin_renegociacoes_id_seq'::regclass);

ALTER TABLE ONLY public.fin_tipo_documento_parcelas ALTER COLUMN id SET DEFAULT nextval('public.fin_tipo_documento_parcelas_id_seq'::regclass);

ALTER TABLE ONLY public.fin_tipos_documento ALTER COLUMN id SET DEFAULT nextval('public.fin_tipos_documento_id_seq'::regclass);

ALTER TABLE ONLY public.financeiro_lancamento_compra ALTER COLUMN id SET DEFAULT nextval('public.financeiro_lancamento_compra_id_seq'::regclass);

ALTER TABLE ONLY public.fornecedores ALTER COLUMN id SET DEFAULT nextval('public.fornecedores_id_seq'::regclass);

ALTER TABLE ONLY public.funcionarios ALTER COLUMN id SET DEFAULT nextval('public.seq_funcionarios'::regclass);

ALTER TABLE ONLY public.grupos_pecas ALTER COLUMN id SET DEFAULT nextval('public.grupos_pecas_id_seq'::regclass);

ALTER TABLE ONLY public.grupos_usuarios ALTER COLUMN id SET DEFAULT nextval('public.grupos_usuarios_id_seq'::regclass);

ALTER TABLE ONLY public.informativos ALTER COLUMN id SET DEFAULT nextval('public.informativos_id_seq'::regclass);

ALTER TABLE ONLY public.informativos_destinatarios ALTER COLUMN id SET DEFAULT nextval('public.informativos_destinatarios_id_seq'::regclass);

ALTER TABLE ONLY public.inspecao_evidencias ALTER COLUMN id SET DEFAULT nextval('public.inspecao_evidencias_id_seq'::regclass);

ALTER TABLE ONLY public.inspecao_itens ALTER COLUMN id SET DEFAULT nextval('public.inspecao_itens_id_seq'::regclass);

ALTER TABLE ONLY public.inspecoes_veiculos ALTER COLUMN id SET DEFAULT nextval('public.inspecoes_veiculos_id_seq'::regclass);

ALTER TABLE ONLY public.it_checklist ALTER COLUMN id SET DEFAULT nextval('public.it_checklist_id_seq'::regclass);

ALTER TABLE ONLY public.itens_devolvidos_fornecedor ALTER COLUMN id SET DEFAULT nextval('public.itens_devolvidos_fornecedor_id_seq'::regclass);

ALTER TABLE ONLY public.itens_entregas_materiais ALTER COLUMN id SET DEFAULT nextval('public.itens_entregas_materiais_id_seq'::regclass);

ALTER TABLE ONLY public.itens_kits_produtos_servicos ALTER COLUMN id SET DEFAULT nextval('public.itens_kits_produtos_servicos_id_seq'::regclass);

ALTER TABLE ONLY public.itens_lancamento_compra ALTER COLUMN id SET DEFAULT nextval('public.itens_lancamento_compra_id_seq'::regclass);

ALTER TABLE ONLY public.itens_pedido_fornecedor ALTER COLUMN id SET DEFAULT nextval('public.itens_pedido_fornecedor_id_seq'::regclass);

ALTER TABLE ONLY public.kits_produtos_servicos ALTER COLUMN id SET DEFAULT nextval('public.kits_produtos_servicos_id_seq'::regclass);

ALTER TABLE ONLY public.lancamentos_compra ALTER COLUMN id SET DEFAULT nextval('public.lancamentos_compra_id_seq'::regclass);

ALTER TABLE ONLY public.localizacoes_empresa ALTER COLUMN id SET DEFAULT nextval('public.localizacoes_empresa_id_seq'::regclass);

ALTER TABLE ONLY public.logs_acesso ALTER COLUMN id SET DEFAULT nextval('public.logs_acesso_id_seq'::regclass);

ALTER TABLE ONLY public.marcas_veiculos ALTER COLUMN id SET DEFAULT nextval('public.marcas_veiculos_id_seq'::regclass);

ALTER TABLE ONLY public.meios_contato_fornecedor ALTER COLUMN id SET DEFAULT nextval('public.meios_contato_fornecedor_id_seq'::regclass);

ALTER TABLE ONLY public.modelos_documentos ALTER COLUMN id SET DEFAULT nextval('public.modelos_documentos_id_seq'::regclass);

ALTER TABLE ONLY public.modelos_veiculos ALTER COLUMN id SET DEFAULT nextval('public.modelos_veiculos_id_seq'::regclass);

ALTER TABLE ONLY public.nfe_interna ALTER COLUMN id SET DEFAULT nextval('public.nfe_interna_id_seq'::regclass);

ALTER TABLE ONLY public.os_fotos ALTER COLUMN id SET DEFAULT nextval('public.os_fotos_id_seq'::regclass);

ALTER TABLE ONLY public.parcelas_lancamento_compra ALTER COLUMN id SET DEFAULT nextval('public.parcelas_lancamento_compra_id_seq'::regclass);

ALTER TABLE ONLY public.patio_ajustes_tempo ALTER COLUMN id SET DEFAULT nextval('public.patio_ajustes_tempo_id_seq'::regclass);

ALTER TABLE ONLY public.patio_alerta_eventos ALTER COLUMN id SET DEFAULT nextval('public.patio_alerta_eventos_id_seq'::regclass);

ALTER TABLE ONLY public.patio_alertas ALTER COLUMN id SET DEFAULT nextval('public.patio_alertas_id_seq'::regclass);

ALTER TABLE ONLY public.patio_atividade_eventos ALTER COLUMN id SET DEFAULT nextval('public.patio_atividade_eventos_id_seq'::regclass);

ALTER TABLE ONLY public.patio_atividade_midias ALTER COLUMN id SET DEFAULT nextval('public.patio_atividade_midias_id_seq'::regclass);

ALTER TABLE ONLY public.patio_atividade_observacoes ALTER COLUMN id SET DEFAULT nextval('public.patio_atividade_observacoes_id_seq'::regclass);

ALTER TABLE ONLY public.patio_atividade_servicos ALTER COLUMN id SET DEFAULT nextval('public.patio_atividade_servicos_id_seq'::regclass);

ALTER TABLE ONLY public.patio_atividades ALTER COLUMN id SET DEFAULT nextval('public.patio_atividades_id_seq'::regclass);

ALTER TABLE ONLY public.patio_diarios ALTER COLUMN id SET DEFAULT nextval('public.patio_diarios_id_seq'::regclass);

ALTER TABLE ONLY public.patio_situacoes ALTER COLUMN id SET DEFAULT nextval('public.patio_situacoes_id_seq'::regclass);

ALTER TABLE ONLY public.pedidos_fornecedor ALTER COLUMN id SET DEFAULT nextval('public.pedidos_fornecedor_id_seq'::regclass);

ALTER TABLE ONLY public.perfis_usuario ALTER COLUMN id SET DEFAULT nextval('public.perfis_usuario_id_seq'::regclass);

ALTER TABLE ONLY public.permissoes ALTER COLUMN id SET DEFAULT nextval('public.permissoes_id_seq'::regclass);

ALTER TABLE ONLY public.pesquisa_resposta_itens ALTER COLUMN id SET DEFAULT nextval('public.pesquisa_resposta_itens_id_seq'::regclass);

ALTER TABLE ONLY public.pesquisa_respostas ALTER COLUMN id SET DEFAULT nextval('public.pesquisa_respostas_id_seq'::regclass);

ALTER TABLE ONLY public.planos_assinatura ALTER COLUMN id SET DEFAULT nextval('public.planos_assinatura_id_seq'::regclass);

ALTER TABLE ONLY public.precos_servico_empresa ALTER COLUMN id SET DEFAULT nextval('public.precos_servico_empresa_id_seq'::regclass);

ALTER TABLE ONLY public.produtos ALTER COLUMN id SET DEFAULT nextval('public.produtos_id_seq'::regclass);

ALTER TABLE ONLY public.produtos_fornecedores ALTER COLUMN id SET DEFAULT nextval('public.produtos_fornecedores_id_seq'::regclass);

ALTER TABLE ONLY public.promocoes ALTER COLUMN id SET DEFAULT nextval('public.promocoes_id_seq'::regclass);

ALTER TABLE ONLY public.recomendacoes_cliente ALTER COLUMN id SET DEFAULT nextval('public.recomendacoes_cliente_id_seq'::regclass);

ALTER TABLE ONLY public.recuperacao_senha_tentativas ALTER COLUMN id SET DEFAULT nextval('public.recuperacao_senha_tentativas_id_seq'::regclass);

ALTER TABLE ONLY public.rh_epi_entregas ALTER COLUMN id SET DEFAULT nextval('public.rh_epi_entregas_id_seq'::regclass);

ALTER TABLE ONLY public.rh_epis ALTER COLUMN id SET DEFAULT nextval('public.rh_epis_id_seq'::regclass);

ALTER TABLE ONLY public.rh_funcionario_contato_meios ALTER COLUMN id SET DEFAULT nextval('public.rh_funcionario_contato_meios_id_seq'::regclass);

ALTER TABLE ONLY public.rh_funcionario_contatos ALTER COLUMN id SET DEFAULT nextval('public.rh_funcionario_contatos_id_seq'::regclass);

ALTER TABLE ONLY public.seguradoras ALTER COLUMN id SET DEFAULT nextval('public.seguradoras_id_seq'::regclass);

ALTER TABLE ONLY public.seguradoras_os ALTER COLUMN id SET DEFAULT nextval('public.seguradoras_os_id_seq'::regclass);

ALTER TABLE ONLY public.series_documentos_fiscais_empresa ALTER COLUMN id SET DEFAULT nextval('public.series_documentos_fiscais_empresa_id_seq'::regclass);

ALTER TABLE ONLY public.servicos ALTER COLUMN id SET DEFAULT nextval('public.servicos_id_seq'::regclass);

ALTER TABLE ONLY public.sessoes_usuario ALTER COLUMN id SET DEFAULT nextval('public.sessoes_usuario_id_seq'::regclass);

ALTER TABLE ONLY public.setores_empresa ALTER COLUMN id SET DEFAULT nextval('public.setores_empresa_id_seq'::regclass);

ALTER TABLE ONLY public.situacao ALTER COLUMN id SET DEFAULT nextval('public.situacao_id_seq'::regclass);

ALTER TABLE ONLY public.subareas_oficina ALTER COLUMN id SET DEFAULT nextval('public.subareas_oficina_id_seq'::regclass);

ALTER TABLE ONLY public.subgrupos_pecas ALTER COLUMN id SET DEFAULT nextval('public.subgrupos_pecas_id_seq'::regclass);

ALTER TABLE ONLY public.tabelas_precos ALTER COLUMN id SET DEFAULT nextval('public.tabelas_precos_id_seq'::regclass);

ALTER TABLE ONLY public.tags_itens_ordem_servico_empresa ALTER COLUMN id SET DEFAULT nextval('public.tags_itens_ordem_servico_empresa_id_seq'::regclass);

ALTER TABLE ONLY public.tentativas_login ALTER COLUMN id SET DEFAULT nextval('public.tentativas_login_id_seq'::regclass);

ALTER TABLE ONLY public.tipos_combustivel ALTER COLUMN id SET DEFAULT nextval('public.tipos_combustivel_id_seq'::regclass);

ALTER TABLE ONLY public.tokens_recuperacao_senha ALTER COLUMN id SET DEFAULT nextval('public.tokens_recuperacao_senha_id_seq'::regclass);

ALTER TABLE ONLY public.trial_aceites_legais ALTER COLUMN id SET DEFAULT nextval('public.trial_aceites_legais_id_seq'::regclass);

ALTER TABLE ONLY public.trial_cadastro_tentativas ALTER COLUMN id SET DEFAULT nextval('public.trial_cadastro_tentativas_id_seq'::regclass);

ALTER TABLE ONLY public.unidades_medida ALTER COLUMN id SET DEFAULT nextval('public.unidades_medida_id_seq'::regclass);

ALTER TABLE ONLY public.usuarios ALTER COLUMN id SET DEFAULT nextval('public.usuarios_id_seq'::regclass);

ALTER TABLE ONLY public.veiculos ALTER COLUMN id SET DEFAULT nextval('public.veiculos_id_seq'::regclass);

ALTER TABLE ONLY public.acessorios_veiculo
    ADD CONSTRAINT acessorios_veiculo_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.agd_agendamentos
    ADD CONSTRAINT agd_agendamentos_numero_agendamento_key UNIQUE (numero_agendamento);

ALTER TABLE ONLY public.agd_agendamentos
    ADD CONSTRAINT agd_agendamentos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.agd_bloqueios_agenda
    ADD CONSTRAINT agd_bloqueios_agenda_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.agd_disponibilidade_agenda
    ADD CONSTRAINT agd_disponibilidade_agenda_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.agd_lembretes_agendamento
    ADD CONSTRAINT agd_lembretes_agendamento_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.agd_lista_espera
    ADD CONSTRAINT agd_lista_espera_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.agd_no_shows
    ADD CONSTRAINT agd_no_shows_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.agd_reagendamentos
    ADD CONSTRAINT agd_reagendamentos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.agd_recursos_agenda
    ADD CONSTRAINT agd_recursos_agenda_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.agd_reservas_recursos_os
    ADD CONSTRAINT agd_reservas_recursos_os_empresa_id_chave_key UNIQUE (empresa_id, chave);

ALTER TABLE ONLY public.agd_reservas_recursos_os
    ADD CONSTRAINT agd_reservas_recursos_os_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.agd_tipos_agendamento
    ADD CONSTRAINT agd_tipos_agendamento_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.alertas_estoque
    ADD CONSTRAINT alertas_estoque_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.aliquotas_fcp_empresa
    ADD CONSTRAINT aliquotas_fcp_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.aliquotas_impostos
    ADD CONSTRAINT aliquotas_impostos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.anexos_os
    ADD CONSTRAINT anexos_os_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.anos_modelo
    ADD CONSTRAINT anos_modelo_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.aplicacoes_servico_modelo
    ADD CONSTRAINT aplicacoes_servico_modelo_empresa_id_servico_id_modelo_id_key UNIQUE (empresa_id, servico_id, modelo_id);

ALTER TABLE ONLY public.aplicacoes_servico_modelo
    ADD CONSTRAINT aplicacoes_servico_modelo_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.aprovacoes_cliente
    ADD CONSTRAINT aprovacoes_cliente_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.assinaturas_empresas
    ADD CONSTRAINT assinaturas_empresas_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.autorizacoes_fiscais_empresa
    ADD CONSTRAINT autorizacoes_fiscais_empresa_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.avaliacoes_funcionarios
    ADD CONSTRAINT avaliacoes_funcionarios_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.avaliacoes_servico
    ADD CONSTRAINT avaliacoes_servico_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.backups
    ADD CONSTRAINT backups_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.cargos
    ADD CONSTRAINT cargos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.categorias_cliente
    ADD CONSTRAINT categorias_cliente_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.categorias_produtos
    ADD CONSTRAINT categorias_produtos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.certificacoes
    ADD CONSTRAINT certificacoes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.certificados_digitais
    ADD CONSTRAINT certificados_digitais_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.cfop
    ADD CONSTRAINT cfop_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.checklist_entrega
    ADD CONSTRAINT checklist_entrega_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.checklist
    ADD CONSTRAINT checklist_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.checklist_recepcao
    ADD CONSTRAINT checklist_recepcao_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.cliente
    ADD CONSTRAINT cliente_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.com_alertas_automaticos
    ADD CONSTRAINT com_alertas_automaticos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.com_campanhas_marketing
    ADD CONSTRAINT com_campanhas_marketing_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.com_comunicacoes_enviadas
    ADD CONSTRAINT com_comunicacoes_enviadas_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.com_configuracoes_email
    ADD CONSTRAINT com_configuracoes_email_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.com_configuracoes_sms
    ADD CONSTRAINT com_configuracoes_sms_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.com_configuracoes_whatsapp
    ADD CONSTRAINT com_configuracoes_whatsapp_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.com_listas_contatos
    ADD CONSTRAINT com_listas_contatos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.com_notificacoes_sistema
    ADD CONSTRAINT com_notificacoes_sistema_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.com_templates_comunicacao
    ADD CONSTRAINT com_templates_comunicacao_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.comissoes
    ADD CONSTRAINT comissoes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.configuracoes_agendamento_empresa
    ADD CONSTRAINT configuracoes_agendamento_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.configuracoes_agendamento_indisponibilidades
    ADD CONSTRAINT configuracoes_agendamento_indisponibilidades_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.configuracoes_atendimento_empresa
    ADD CONSTRAINT configuracoes_atendimento_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.configuracoes_boleto_contas_bancarias
    ADD CONSTRAINT configuracoes_boleto_contas_bancarias_conta_bancaria_id_key UNIQUE (conta_bancaria_id);

ALTER TABLE ONLY public.configuracoes_boleto_contas_bancarias
    ADD CONSTRAINT configuracoes_boleto_contas_bancarias_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.configuracoes_boleto_mensagens
    ADD CONSTRAINT configuracoes_boleto_mensagens_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.configuracoes_comerciais_empresa
    ADD CONSTRAINT configuracoes_comerciais_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.configuracoes_composicao_produto_empresa
    ADD CONSTRAINT configuracoes_composicao_produto_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.configuracoes_compras_empresa
    ADD CONSTRAINT configuracoes_compras_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.configuracoes_conectores_empresa
    ADD CONSTRAINT configuracoes_conectores_empresa_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.configuracoes_custo_lucro_produto_empresa
    ADD CONSTRAINT configuracoes_custo_lucro_produto_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.configuracoes_empresa
    ADD CONSTRAINT configuracoes_empresa_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.configuracoes_estoque_financeiro_empresa
    ADD CONSTRAINT configuracoes_estoque_financeiro_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.configuracoes_feriados_locais_empresa
    ADD CONSTRAINT configuracoes_feriados_locais_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.configuracoes_feriados_locais_itens
    ADD CONSTRAINT configuracoes_feriados_locais_itens_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.configuracoes_financeiras_empresa
    ADD CONSTRAINT configuracoes_financeiras_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.configuracoes_fiscais_gerais_empresa
    ADD CONSTRAINT configuracoes_fiscais_gerais_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.configuracoes_fiscais
    ADD CONSTRAINT configuracoes_fiscais_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.configuracoes_gestao_patio_empresa
    ADD CONSTRAINT configuracoes_gestao_patio_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.configuracoes_integracoes_empresa
    ADD CONSTRAINT configuracoes_integracoes_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.configuracoes_nfce_empresa
    ADD CONSTRAINT configuracoes_nfce_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.configuracoes_nfe_empresa
    ADD CONSTRAINT configuracoes_nfe_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.configuracoes_nfe
    ADD CONSTRAINT configuracoes_nfe_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.configuracoes_nfse_empresa
    ADD CONSTRAINT configuracoes_nfse_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.configuracoes_oficina
    ADD CONSTRAINT configuracoes_oficina_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.configuracoes_sintegra_empresa
    ADD CONSTRAINT configuracoes_sintegra_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.configuracoes_smtp_usuario
    ADD CONSTRAINT configuracoes_smtp_usuario_pkey PRIMARY KEY (usuario_id);

ALTER TABLE ONLY public.configuracoes_sped_empresa
    ADD CONSTRAINT configuracoes_sped_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.contas_bancarias_contatos
    ADD CONSTRAINT contas_bancarias_contatos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.contatos_clientes
    ADD CONSTRAINT contatos_clientes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.contatos_empresa
    ADD CONSTRAINT contatos_empresa_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.contatos_fiscais_empresa
    ADD CONSTRAINT contatos_fiscais_empresa_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.contatos_fornecedor
    ADD CONSTRAINT contatos_fornecedor_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.cotacao_item_fornecedores
    ADD CONSTRAINT cotacao_item_fornecedores_pkey PRIMARY KEY (item_cotacao_id, fornecedor_id);

ALTER TABLE ONLY public.cotacoes
    ADD CONSTRAINT cotacoes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.credenciais_fiscais_empresa
    ADD CONSTRAINT credenciais_fiscais_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.creditos_fornecedor
    ADD CONSTRAINT creditos_fornecedor_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.cst_produtos
    ADD CONSTRAINT cst_produtos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.dashboard_componentes_usuario
    ADD CONSTRAINT dashboard_componentes_usuario_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.departamentos_contabio
    ADD CONSTRAINT departamentos_contabio_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.departamentos
    ADD CONSTRAINT departamentos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.devolucoes_produtos
    ADD CONSTRAINT devolucoes_produtos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.diagnosticos
    ADD CONSTRAINT diagnosticos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.documentos_clientes
    ADD CONSTRAINT documentos_clientes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.documentos_funcionarios
    ADD CONSTRAINT documentos_funcionarios_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.empresa
    ADD CONSTRAINT empresa_cnpj_key UNIQUE (cnpj);

ALTER TABLE ONLY public.empresa
    ADD CONSTRAINT empresa_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.enderecos_clientes
    ADD CONSTRAINT enderecos_clientes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.enderecos_empresa
    ADD CONSTRAINT enderecos_empresa_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.entregas_materiais
    ADD CONSTRAINT entregas_materiais_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.escalas_trabalho
    ADD CONSTRAINT escalas_trabalho_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.especialidades
    ADD CONSTRAINT especialidades_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.estoques
    ADD CONSTRAINT estoques_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.etapas_workflow
    ADD CONSTRAINT etapas_workflow_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.etiquetas_financeiras
    ADD CONSTRAINT etiquetas_financeiras_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.etiquetas_ordem_servico
    ADD CONSTRAINT etiquetas_ordem_servico_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.etiquetas_venda_direta
    ADD CONSTRAINT etiquetas_venda_direta_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.execucoes_workflow
    ADD CONSTRAINT execucoes_workflow_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.exportacoes
    ADD CONSTRAINT exportacoes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fabricantes_pecas
    ADD CONSTRAINT fabricantes_pecas_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.faltas_atrasos
    ADD CONSTRAINT faltas_atrasos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.ferias_funcionarios
    ADD CONSTRAINT ferias_funcionarios_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_anexos_titulos
    ADD CONSTRAINT fin_anexos_titulos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_boletos_arquivos
    ADD CONSTRAINT fin_boletos_arquivos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_boletos_bancarios
    ADD CONSTRAINT fin_boletos_bancarios_conta_receber_id_key UNIQUE (conta_receber_id);

ALTER TABLE ONLY public.fin_boletos_bancarios
    ADD CONSTRAINT fin_boletos_bancarios_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_centros_custo
    ADD CONSTRAINT fin_centros_custo_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_comissao_conta_pagar
    ADD CONSTRAINT fin_comissao_conta_pagar_empresa_id_comissao_id_key UNIQUE (empresa_id, comissao_id);

ALTER TABLE ONLY public.fin_comissao_conta_pagar
    ADD CONSTRAINT fin_comissao_conta_pagar_empresa_id_conta_pagar_id_key UNIQUE (empresa_id, conta_pagar_id);

ALTER TABLE ONLY public.fin_comissao_conta_pagar
    ADD CONSTRAINT fin_comissao_conta_pagar_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_comissoes_funcionarios
    ADD CONSTRAINT fin_comissoes_funcionarios_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_conciliacoes_bancarias
    ADD CONSTRAINT fin_conciliacoes_bancarias_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_condicao_pagamento_parcelas
    ADD CONSTRAINT fin_condicao_pagamento_parcelas_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_condicoes_pagamento
    ADD CONSTRAINT fin_condicoes_pagamento_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.contas_bancarias
    ADD CONSTRAINT fin_contas_bancarias_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_contas_pagar
    ADD CONSTRAINT fin_contas_pagar_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_contas_receber_observacoes
    ADD CONSTRAINT fin_contas_receber_observacoes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_contas_receber
    ADD CONSTRAINT fin_contas_receber_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_dre_planos_desconsiderados
    ADD CONSTRAINT fin_dre_planos_desconsiderados_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_faturas
    ADD CONSTRAINT fin_faturas_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_fechamento_caixa
    ADD CONSTRAINT fin_fechamento_caixa_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_fluxo_caixa
    ADD CONSTRAINT fin_fluxo_caixa_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_formas_pagamento
    ADD CONSTRAINT fin_formas_pagamento_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_grupos_contas_pagar
    ADD CONSTRAINT fin_grupos_contas_pagar_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_grupos_contas_receber
    ADD CONSTRAINT fin_grupos_contas_receber_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_impostos
    ADD CONSTRAINT fin_impostos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_itens_fatura
    ADD CONSTRAINT fin_itens_fatura_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_lancamentos_contabeis
    ADD CONSTRAINT fin_lancamentos_contabeis_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_lancamentos_migrados
    ADD CONSTRAINT fin_lancamentos_migrados_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_nfe
    ADD CONSTRAINT fin_nfe_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_pagamentos
    ADD CONSTRAINT fin_pagamentos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_parcelas_pagamento
    ADD CONSTRAINT fin_parcelas_pagamento_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_plano_contas
    ADD CONSTRAINT fin_plano_contas_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_previsoes_pagamento
    ADD CONSTRAINT fin_previsoes_pagamento_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_recebimentos_titulos
    ADD CONSTRAINT fin_recebimentos_titulos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_renegociacoes
    ADD CONSTRAINT fin_renegociacoes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_tipo_documento_parcelas
    ADD CONSTRAINT fin_tipo_documento_parcelas_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fin_tipos_documento
    ADD CONSTRAINT fin_tipos_documento_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.financeiro_lancamento_compra
    ADD CONSTRAINT financeiro_lancamento_compra_lancamento_id_key UNIQUE (lancamento_id);

ALTER TABLE ONLY public.financeiro_lancamento_compra
    ADD CONSTRAINT financeiro_lancamento_compra_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fornecedores
    ADD CONSTRAINT fornecedores_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fotos_servicos
    ADD CONSTRAINT fotos_servicos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.funcionarios_especialidades
    ADD CONSTRAINT funcionarios_especialidades_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.funcionarios
    ADD CONSTRAINT funcionarios_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.gar_garantias
    ADD CONSTRAINT gar_garantias_numero_garantia_key UNIQUE (numero_garantia);

ALTER TABLE ONLY public.gar_garantias
    ADD CONSTRAINT gar_garantias_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.gar_itens_garantia
    ADD CONSTRAINT gar_itens_garantia_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.gar_reclamacoes_garantia
    ADD CONSTRAINT gar_reclamacoes_garantia_numero_reclamacao_key UNIQUE (numero_reclamacao);

ALTER TABLE ONLY public.gar_reclamacoes_garantia
    ADD CONSTRAINT gar_reclamacoes_garantia_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.gar_resolucoes_garantia
    ADD CONSTRAINT gar_resolucoes_garantia_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.gar_tipos_garantia
    ADD CONSTRAINT gar_tipos_garantia_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.grupos_pecas
    ADD CONSTRAINT grupos_pecas_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.grupos_usuarios
    ADD CONSTRAINT grupos_usuarios_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.horarios_trabalho
    ADD CONSTRAINT horarios_trabalho_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.informativos_destinatarios
    ADD CONSTRAINT informativos_destinatarios_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.informativos
    ADD CONSTRAINT informativos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.inspecao_evidencias
    ADD CONSTRAINT inspecao_evidencias_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.inspecao_itens
    ADD CONSTRAINT inspecao_itens_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.inspecoes_veiculos
    ADD CONSTRAINT inspecoes_veiculos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.inspecoes_veiculos
    ADD CONSTRAINT inspecoes_veiculos_token_compartilhamento_key UNIQUE (token_compartilhamento);

ALTER TABLE ONLY public.integracoes_ativas
    ADD CONSTRAINT integracoes_ativas_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.inventarios
    ADD CONSTRAINT inventarios_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.it_checklist
    ADD CONSTRAINT it_checklist_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.it_questionario_opcoes
    ADD CONSTRAINT it_questionario_opcoes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.it_questionario
    ADD CONSTRAINT it_questionario_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.itens_cotacao
    ADD CONSTRAINT itens_cotacao_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.itens_devolvidos_fornecedor
    ADD CONSTRAINT itens_devolvidos_fornecedor_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.itens_entregas_materiais
    ADD CONSTRAINT itens_entregas_materiais_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.itens_inventario
    ADD CONSTRAINT itens_inventario_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.itens_kits_produtos_servicos
    ADD CONSTRAINT itens_kits_produtos_servicos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.itens_lancamento_compra
    ADD CONSTRAINT itens_lancamento_compra_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.itens_os_produtos
    ADD CONSTRAINT itens_os_produtos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.itens_os_servicos
    ADD CONSTRAINT itens_os_servicos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.itens_pedido_fornecedor
    ADD CONSTRAINT itens_pedido_fornecedor_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.itens_proposta_orcamento
    ADD CONSTRAINT itens_proposta_orcamento_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.kits_produtos_servicos
    ADD CONSTRAINT kits_produtos_servicos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.kpis_oficina
    ADD CONSTRAINT kpis_oficina_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.lancamentos_compra
    ADD CONSTRAINT lancamentos_compra_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.localizacoes_empresa
    ADD CONSTRAINT localizacoes_empresa_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.localizacoes_estoque
    ADD CONSTRAINT localizacoes_estoque_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.logs_acesso
    ADD CONSTRAINT logs_acesso_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.logs_alteracoes
    ADD CONSTRAINT logs_alteracoes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.logs_integracoes
    ADD CONSTRAINT logs_integracoes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.logs_sistema
    ADD CONSTRAINT logs_sistema_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.lotes_produtos
    ADD CONSTRAINT lotes_produtos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.mapeamentos_dados
    ADD CONSTRAINT mapeamentos_dados_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.marcas_veiculos
    ADD CONSTRAINT marcas_veiculos_nome_key UNIQUE (nome);

ALTER TABLE ONLY public.marcas_veiculos
    ADD CONSTRAINT marcas_veiculos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.mecanicos
    ADD CONSTRAINT mecanicos_funcionario_id_key UNIQUE (funcionario_id);

ALTER TABLE ONLY public.mecanicos
    ADD CONSTRAINT mecanicos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.meios_contato_fornecedor
    ADD CONSTRAINT meios_contato_fornecedor_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.metricas_performance
    ADD CONSTRAINT metricas_performance_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.modelos_documentos
    ADD CONSTRAINT modelos_documentos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.modelos_veiculos
    ADD CONSTRAINT modelos_veiculos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.movimentacoes_estoque
    ADD CONSTRAINT movimentacoes_estoque_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.ncm_produtos
    ADD CONSTRAINT ncm_produtos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.nfe_interna
    ADD CONSTRAINT nfe_interna_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.observacoes_os
    ADD CONSTRAINT observacoes_os_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.orcamentos
    ADD CONSTRAINT orcamentos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.ordens_servico
    ADD CONSTRAINT ordens_servico_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.os_checklist_items
    ADD CONSTRAINT os_checklist_items_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.os_fotos
    ADD CONSTRAINT os_fotos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.parametros_relatorios
    ADD CONSTRAINT parametros_relatorios_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.parcelas_lancamento_compra
    ADD CONSTRAINT parcelas_lancamento_compra_conta_pagar_id_key UNIQUE (conta_pagar_id);

ALTER TABLE ONLY public.parcelas_lancamento_compra
    ADD CONSTRAINT parcelas_lancamento_compra_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.patio_ajustes_tempo
    ADD CONSTRAINT patio_ajustes_tempo_empresa_id_chave_key UNIQUE (empresa_id, chave);

ALTER TABLE ONLY public.patio_ajustes_tempo
    ADD CONSTRAINT patio_ajustes_tempo_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.patio_alerta_eventos
    ADD CONSTRAINT patio_alerta_eventos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.patio_alertas
    ADD CONSTRAINT patio_alertas_empresa_id_dedupe_key_key UNIQUE (empresa_id, dedupe_key);

ALTER TABLE ONLY public.patio_alertas
    ADD CONSTRAINT patio_alertas_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.patio_atividade_eventos
    ADD CONSTRAINT patio_atividade_eventos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.patio_atividade_midias
    ADD CONSTRAINT patio_atividade_midias_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.patio_atividade_observacoes
    ADD CONSTRAINT patio_atividade_observacoes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.patio_atividade_servicos
    ADD CONSTRAINT patio_atividade_servicos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.patio_atividades
    ADD CONSTRAINT patio_atividades_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.patio_diarios
    ADD CONSTRAINT patio_diarios_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.patio_situacoes
    ADD CONSTRAINT patio_situacoes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.patio_timer_comandos
    ADD CONSTRAINT patio_timer_comandos_pkey PRIMARY KEY (empresa_id, chave);

ALTER TABLE ONLY public.pedidos_fornecedor
    ADD CONSTRAINT pedidos_fornecedor_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.perdas_estoque
    ADD CONSTRAINT perdas_estoque_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.perfis_usuario
    ADD CONSTRAINT perfis_usuario_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.permissoes
    ADD CONSTRAINT permissoes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.pesquisa_resposta_itens
    ADD CONSTRAINT pesquisa_resposta_itens_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.pesquisa_respostas
    ADD CONSTRAINT pesquisa_respostas_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.configuracoes_smtp_empresa
    ADD CONSTRAINT pk_configuracoes_smtp_empresa PRIMARY KEY (empresa_id, escopo);

ALTER TABLE ONLY public.planos_assinatura
    ADD CONSTRAINT planos_assinatura_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.precos_servico_empresa
    ADD CONSTRAINT precos_servico_empresa_empresa_id_servico_id_key UNIQUE (empresa_id, servico_id);

ALTER TABLE ONLY public.precos_servico_empresa
    ADD CONSTRAINT precos_servico_empresa_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.preferencias_clientes_empresa
    ADD CONSTRAINT preferencias_clientes_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.preferencias_compras_empresa
    ADD CONSTRAINT preferencias_compras_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.preferencias_crm_empresa
    ADD CONSTRAINT preferencias_crm_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.preferencias_financeiras_empresa
    ADD CONSTRAINT preferencias_financeiras_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.preferencias_fiscais_empresa
    ADD CONSTRAINT preferencias_fiscais_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.preferencias_operacionais_empresa
    ADD CONSTRAINT preferencias_operacionais_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.preferencias_relatorios_empresa
    ADD CONSTRAINT preferencias_relatorios_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.preferencias_venda_direta_empresa
    ADD CONSTRAINT preferencias_venda_direta_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.produtos
    ADD CONSTRAINT produtos_codigo_interno_key UNIQUE (codigo_interno);

ALTER TABLE ONLY public.produtos_fiscais
    ADD CONSTRAINT produtos_fiscais_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.produtos_fiscais
    ADD CONSTRAINT produtos_fiscais_produto_id_key UNIQUE (produto_id);

ALTER TABLE ONLY public.produtos_fornecedores
    ADD CONSTRAINT produtos_fornecedores_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.produtos
    ADD CONSTRAINT produtos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.promocoes
    ADD CONSTRAINT promocoes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.propostas_orcamento
    ADD CONSTRAINT propostas_orcamento_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.questionario
    ADD CONSTRAINT questionario_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.recomendacoes_cliente
    ADD CONSTRAINT recomendacoes_cliente_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.recuperacao_senha_tentativas
    ADD CONSTRAINT recuperacao_senha_tentativas_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.regimes_tributarios
    ADD CONSTRAINT regimes_tributarios_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.relatorios_salvos
    ADD CONSTRAINT relatorios_salvos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.reservas_estoque
    ADD CONSTRAINT reservas_estoque_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.rh_epi_entregas
    ADD CONSTRAINT rh_epi_entregas_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.rh_epis
    ADD CONSTRAINT rh_epis_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.rh_funcionario_contato_meios
    ADD CONSTRAINT rh_funcionario_contato_meios_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.rh_funcionario_contatos
    ADD CONSTRAINT rh_funcionario_contatos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.rh_regras_comissao
    ADD CONSTRAINT rh_regras_comissao_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.segredos_conectores_empresa
    ADD CONSTRAINT segredos_conectores_empresa_pkey PRIMARY KEY (empresa_id, integracao);

ALTER TABLE ONLY public.seguradoras_os
    ADD CONSTRAINT seguradoras_os_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.seguradoras
    ADD CONSTRAINT seguradoras_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.series_documentos_fiscais_empresa
    ADD CONSTRAINT series_documentos_fiscais_empresa_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.servicos
    ADD CONSTRAINT servicos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.sessoes_usuario
    ADD CONSTRAINT sessoes_usuario_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.setores_empresa
    ADD CONSTRAINT setores_empresa_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.sincronizacoes
    ADD CONSTRAINT sincronizacoes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.situacao
    ADD CONSTRAINT situacao_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.sped_fiscal
    ADD CONSTRAINT sped_fiscal_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.status_os
    ADD CONSTRAINT status_os_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.subareas_oficina
    ADD CONSTRAINT subareas_oficina_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.subgrupos_pecas
    ADD CONSTRAINT subgrupos_pecas_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tabelas_precos
    ADD CONSTRAINT tabelas_precos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tags_itens_ordem_servico_empresa
    ADD CONSTRAINT tags_itens_ordem_servico_empresa_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tempos_execucao
    ADD CONSTRAINT tempos_execucao_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tentativas_login
    ADD CONSTRAINT tentativas_login_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.termos_empresa
    ADD CONSTRAINT termos_empresa_pkey PRIMARY KEY (empresa_id);

ALTER TABLE ONLY public.tipos_combustivel
    ADD CONSTRAINT tipos_combustivel_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tokens_api
    ADD CONSTRAINT tokens_api_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tokens_recuperacao_senha
    ADD CONSTRAINT tokens_recuperacao_senha_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tokens_recuperacao_senha
    ADD CONSTRAINT tokens_recuperacao_senha_token_key UNIQUE (token);

ALTER TABLE ONLY public.treinamentos
    ADD CONSTRAINT treinamentos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.trial_aceites_legais
    ADD CONSTRAINT trial_aceites_legais_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.trial_cadastro_tentativas
    ADD CONSTRAINT trial_cadastro_tentativas_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tributos_reforma_item_compra
    ADD CONSTRAINT tributos_reforma_item_compra_pkey PRIMARY KEY (item_compra_id);

ALTER TABLE ONLY public.cliente
    ADD CONSTRAINT uc_cliente_cnpj_empresa UNIQUE (cnpj, empresa_id);

ALTER TABLE ONLY public.cliente
    ADD CONSTRAINT uc_cliente_cpf_empresa UNIQUE (cpf, empresa_id);

ALTER TABLE ONLY public.cargos
    ADD CONSTRAINT uk_cargos_nome UNIQUE (empresa_id, nome);

ALTER TABLE ONLY public.cfop
    ADD CONSTRAINT uk_cfop_codigo UNIQUE (codigo);

ALTER TABLE ONLY public.configuracoes_fiscais
    ADD CONSTRAINT uk_config_fiscal_empresa UNIQUE (empresa_id);

ALTER TABLE ONLY public.configuracoes_oficina
    ADD CONSTRAINT uk_config_oficina_empresa UNIQUE (empresa_id);

ALTER TABLE ONLY public.configuracoes_boleto_mensagens
    ADD CONSTRAINT uk_configuracao_boleto_mensagem UNIQUE (configuracao_boleto_id, sequencia);

ALTER TABLE ONLY public.configuracoes_empresa
    ADD CONSTRAINT uk_configuracao_empresa UNIQUE (empresa_id);

ALTER TABLE ONLY public.dashboard_componentes_usuario
    ADD CONSTRAINT uk_dashboard_componentes_usuario UNIQUE (empresa_id, usuario_id);

ALTER TABLE ONLY public.departamentos
    ADD CONSTRAINT uk_departamentos_codigo UNIQUE (empresa_id, codigo);

ALTER TABLE ONLY public.departamentos
    ADD CONSTRAINT uk_departamentos_nome UNIQUE (empresa_id, nome);

ALTER TABLE ONLY public.escalas_trabalho
    ADD CONSTRAINT uk_escalas_periodo UNIQUE (empresa_id, nome, mes_referencia, ano_referencia);

ALTER TABLE ONLY public.especialidades
    ADD CONSTRAINT uk_especialidades_nome UNIQUE (empresa_id, nome);

ALTER TABLE ONLY public.fin_boletos_bancarios
    ADD CONSTRAINT uk_fin_boletos_empresa_nosso_numero UNIQUE (empresa_id, nosso_numero);

ALTER TABLE ONLY public.fin_centros_custo
    ADD CONSTRAINT uk_fin_centros_custo_codigo UNIQUE (empresa_id, codigo);

ALTER TABLE ONLY public.fin_condicao_pagamento_parcelas
    ADD CONSTRAINT uk_fin_cond_pag_parcela_ordem UNIQUE (condicao_pagamento_id, ordem);

ALTER TABLE ONLY public.fin_contas_pagar
    ADD CONSTRAINT uk_fin_contas_pagar_numero UNIQUE (empresa_id, numero_titulo);

ALTER TABLE ONLY public.fin_contas_receber
    ADD CONSTRAINT uk_fin_contas_receber_numero UNIQUE (empresa_id, numero_titulo);

ALTER TABLE ONLY public.fin_dre_planos_desconsiderados
    ADD CONSTRAINT uk_fin_dre_plano_desconsiderado UNIQUE (empresa_id, plano_contas_id);

ALTER TABLE ONLY public.fin_faturas
    ADD CONSTRAINT uk_fin_faturas_numero UNIQUE (empresa_id, numero_fatura);

ALTER TABLE ONLY public.fin_lancamentos_migrados
    ADD CONSTRAINT uk_fin_lanc_migrados_origem UNIQUE (empresa_id, tipo, codigo_origem);

ALTER TABLE ONLY public.fin_lancamentos_contabeis
    ADD CONSTRAINT uk_fin_lancamentos_numero UNIQUE (empresa_id, numero_lancamento);

ALTER TABLE ONLY public.fin_nfe
    ADD CONSTRAINT uk_fin_nfe_chave UNIQUE (chave_nfe);

ALTER TABLE ONLY public.fin_pagamentos
    ADD CONSTRAINT uk_fin_pagamentos_numero UNIQUE (empresa_id, numero_pagamento);

ALTER TABLE ONLY public.fin_plano_contas
    ADD CONSTRAINT uk_fin_plano_contas_codigo UNIQUE (empresa_id, codigo);

ALTER TABLE ONLY public.fin_tipo_documento_parcelas
    ADD CONSTRAINT uk_fin_tipo_doc_parcela UNIQUE (tipo_documento_id, numero_parcelas);

ALTER TABLE ONLY public.fin_tipos_documento
    ADD CONSTRAINT uk_fin_tipo_documento_empresa_sigla UNIQUE (empresa_id, sigla);

ALTER TABLE ONLY public.funcionarios_especialidades
    ADD CONSTRAINT uk_func_espec UNIQUE (funcionario_id, especialidade_id);

ALTER TABLE ONLY public.funcionarios
    ADD CONSTRAINT uk_funcionarios_empresa_cpf UNIQUE (empresa_id, cpf);

ALTER TABLE ONLY public.funcionarios
    ADD CONSTRAINT uk_funcionarios_matricula UNIQUE (empresa_id, matricula);

ALTER TABLE ONLY public.grupos_usuarios
    ADD CONSTRAINT uk_grupos_usuarios_empresa_descricao UNIQUE (empresa_id, descricao);

ALTER TABLE ONLY public.grupos_usuarios
    ADD CONSTRAINT uk_grupos_usuarios_empresa_id UNIQUE (empresa_id, id);

ALTER TABLE ONLY public.inventarios
    ADD CONSTRAINT uk_inventario_codigo UNIQUE (empresa_id, codigo);

ALTER TABLE ONLY public.localizacoes_estoque
    ADD CONSTRAINT uk_localizacao_codigo UNIQUE (empresa_id, codigo);

ALTER TABLE ONLY public.mecanicos
    ADD CONSTRAINT uk_mecanicos_codigo UNIQUE (codigo_mecanico);

ALTER TABLE ONLY public.modelos_veiculos
    ADD CONSTRAINT uk_modelo_marca_nome UNIQUE (marca_id, nome);

ALTER TABLE ONLY public.ncm_produtos
    ADD CONSTRAINT uk_ncm_produtos_codigo UNIQUE (codigo_ncm);

ALTER TABLE ONLY public.orcamentos
    ADD CONSTRAINT uk_orcamentos_numero UNIQUE (numero_orcamento);

ALTER TABLE ONLY public.ordens_servico
    ADD CONSTRAINT uk_ordens_servico_numero UNIQUE (empresa_id, numero_os);

ALTER TABLE ONLY public.parcelas_lancamento_compra
    ADD CONSTRAINT uk_parcelas_lancamento_compra_sequencia UNIQUE (financeiro_id, sequencia);

ALTER TABLE ONLY public.perfis_usuario
    ADD CONSTRAINT uk_perfis_usuario_usuario UNIQUE (usuario_id);

ALTER TABLE ONLY public.permissoes
    ADD CONSTRAINT uk_permissoes_valor UNIQUE (valor);

ALTER TABLE ONLY public.propostas_orcamento
    ADD CONSTRAINT uk_propostas_orcamento_empresa_numero UNIQUE (empresa_id, numero_proposta);

ALTER TABLE ONLY public.propostas_orcamento
    ADD CONSTRAINT uk_propostas_orcamento_token UNIQUE (token_cliente_hash);

ALTER TABLE ONLY public.regimes_tributarios
    ADD CONSTRAINT uk_regimes_tributarios_codigo UNIQUE (codigo);

ALTER TABLE ONLY public.status_os
    ADD CONSTRAINT uk_status_os_codigo UNIQUE (empresa_id, codigo);

ALTER TABLE ONLY public.trial_aceites_legais
    ADD CONSTRAINT uk_trial_aceite_usuario_versao UNIQUE (usuario_id, versao);

ALTER TABLE ONLY public.unidades_medida
    ADD CONSTRAINT uk_unidade_medida_empresa_sigla UNIQUE (empresa_id, sigla);

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT uk_usuarios_email_empresa UNIQUE (email, empresa_id);

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT uk_usuarios_login_empresa UNIQUE (empresa_id, login);

ALTER TABLE ONLY public.veiculos
    ADD CONSTRAINT uk_veiculo_placa_empresa UNIQUE (placa, empresa_id);

ALTER TABLE ONLY public.unidades_medida
    ADD CONSTRAINT unidades_medida_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.checklist
    ADD CONSTRAINT uq_checklist_id_empresa UNIQUE (id, id_empresa);

ALTER TABLE ONLY public.cliente
    ADD CONSTRAINT uq_cliente_id_empresa UNIQUE (id, empresa_id);

ALTER TABLE ONLY public.configuracoes_conectores_empresa
    ADD CONSTRAINT uq_config_conector_empresa UNIQUE (empresa_id, integracao);

ALTER TABLE ONLY public.fabricantes_pecas
    ADD CONSTRAINT uq_fabricantes_pecas_empresa_id UNIQUE (empresa_id, id);

ALTER TABLE ONLY public.configuracoes_feriados_locais_itens
    ADD CONSTRAINT uq_feriados_locais_empresa_data UNIQUE (empresa_id, data_referencia);

ALTER TABLE ONLY public.funcionarios
    ADD CONSTRAINT uq_funcionarios_id_empresa UNIQUE (id, empresa_id);

ALTER TABLE ONLY public.grupos_pecas
    ADD CONSTRAINT uq_grupos_pecas_empresa_id UNIQUE (empresa_id, id);

ALTER TABLE ONLY public.informativos_destinatarios
    ADD CONSTRAINT uq_informativo_destinatario UNIQUE (informativo_id, usuario_id);

ALTER TABLE ONLY public.informativos_destinatarios
    ADD CONSTRAINT uq_informativos_destinatarios_empresa_id UNIQUE (empresa_id, id);

ALTER TABLE ONLY public.informativos
    ADD CONSTRAINT uq_informativos_empresa_id UNIQUE (empresa_id, id);

ALTER TABLE ONLY public.it_questionario_opcoes
    ADD CONSTRAINT uq_it_questionario_opcao_sequencia UNIQUE (pergunta_id, sequencia);

ALTER TABLE ONLY public.patio_alertas
    ADD CONSTRAINT uq_patio_alerta_empresa UNIQUE (id, empresa_id);

ALTER TABLE ONLY public.patio_atividades
    ADD CONSTRAINT uq_patio_atividades_id_empresa UNIQUE (id, empresa_id);

ALTER TABLE ONLY public.patio_diarios
    ADD CONSTRAINT uq_patio_diarios_id_empresa UNIQUE (id, empresa_id);

ALTER TABLE ONLY public.ordens_servico
    ADD CONSTRAINT uq_patio_os_empresa UNIQUE (id, empresa_id);

ALTER TABLE ONLY public.agd_recursos_agenda
    ADD CONSTRAINT uq_patio_recurso_empresa UNIQUE (id, empresa_id);

ALTER TABLE ONLY public.patio_situacoes
    ADD CONSTRAINT uq_patio_situacoes_id_empresa UNIQUE (id, empresa_id);

ALTER TABLE ONLY public.patio_situacoes
    ADD CONSTRAINT uq_patio_situacoes_nome UNIQUE (empresa_id, nome);

ALTER TABLE ONLY public.tempos_execucao
    ADD CONSTRAINT uq_patio_tempo_item_empresa UNIQUE (id, item_os_servico_id, empresa_id);

ALTER TABLE ONLY public.pedidos_fornecedor
    ADD CONSTRAINT uq_pedido_empresa_numero UNIQUE (empresa_id, numero_pedido);

ALTER TABLE ONLY public.pesquisa_resposta_itens
    ADD CONSTRAINT uq_pesquisa_resposta_item UNIQUE (resposta_id, pergunta_id);

ALTER TABLE ONLY public.pesquisa_respostas
    ADD CONSTRAINT uq_pesquisa_respostas_tenant_chave UNIQUE (empresa_id, chave_idempotencia);

ALTER TABLE ONLY public.seguradoras_os
    ADD CONSTRAINT uq_seguradoras_os_empresa_ordem UNIQUE (empresa_id, ordem_servico_id);

ALTER TABLE ONLY public.servicos
    ADD CONSTRAINT uq_servicos_id_empresa UNIQUE (id, empresa_id);

ALTER TABLE ONLY public.status_os
    ADD CONSTRAINT uq_status_os_id_empresa UNIQUE (id, empresa_id);

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT uq_usuarios_id_empresa UNIQUE (id, empresa_id);

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT usuarios_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.veiculos
    ADD CONSTRAINT veiculos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.videos_servicos
    ADD CONSTRAINT videos_servicos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.webhooks
    ADD CONSTRAINT webhooks_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.workflow_os
    ADD CONSTRAINT workflow_os_pkey PRIMARY KEY (id);

CREATE INDEX idx_acessorios_empresa_ativo ON public.acessorios_veiculo USING btree (empresa_id, ativo);

CREATE INDEX idx_agd_agendamentos_cliente ON public.agd_agendamentos USING btree (cliente_id);

CREATE INDEX idx_agd_agendamentos_data ON public.agd_agendamentos USING btree (data_agendamento);

CREATE INDEX idx_agd_agendamentos_empresa ON public.agd_agendamentos USING btree (empresa_id);

CREATE INDEX idx_agd_agendamentos_mecanico_alocado ON public.agd_agendamentos USING btree (mecanico_alocado_id);

CREATE INDEX idx_agd_agendamentos_status ON public.agd_agendamentos USING btree (status);

CREATE INDEX idx_agd_agendamentos_veiculo ON public.agd_agendamentos USING btree (veiculo_id);

CREATE INDEX idx_agd_bloqueios_agenda_empresa ON public.agd_bloqueios_agenda USING btree (empresa_id);

CREATE INDEX idx_agd_bloqueios_ativo ON public.agd_bloqueios_agenda USING btree (ativo);

CREATE INDEX idx_agd_bloqueios_data_fim ON public.agd_bloqueios_agenda USING btree (data_fim);

CREATE INDEX idx_agd_bloqueios_data_inicio ON public.agd_bloqueios_agenda USING btree (data_inicio);

CREATE INDEX idx_agd_bloqueios_funcionario ON public.agd_bloqueios_agenda USING btree (funcionario_id);

CREATE INDEX idx_agd_disponibilidade_agenda_empresa ON public.agd_disponibilidade_agenda USING btree (empresa_id);

CREATE INDEX idx_agd_disponibilidade_data ON public.agd_disponibilidade_agenda USING btree (data_disponibilidade);

CREATE INDEX idx_agd_disponibilidade_dia_semana ON public.agd_disponibilidade_agenda USING btree (dia_semana);

CREATE INDEX idx_agd_disponibilidade_funcionario ON public.agd_disponibilidade_agenda USING btree (funcionario_id);

CREATE INDEX idx_agd_lembretes_agendamento ON public.agd_lembretes_agendamento USING btree (agendamento_id);

CREATE INDEX idx_agd_lembretes_data_envio ON public.agd_lembretes_agendamento USING btree (data_agendamento_envio);

CREATE INDEX idx_agd_lembretes_status ON public.agd_lembretes_agendamento USING btree (status_envio);

CREATE INDEX idx_agd_lista_espera_cliente ON public.agd_lista_espera USING btree (cliente_id);

CREATE INDEX idx_agd_lista_espera_empresa ON public.agd_lista_espera USING btree (empresa_id);

CREATE INDEX idx_agd_lista_espera_posicao ON public.agd_lista_espera USING btree (posicao_lista);

CREATE INDEX idx_agd_lista_espera_status ON public.agd_lista_espera USING btree (status);

CREATE INDEX idx_agd_lista_espera_urgencia ON public.agd_lista_espera USING btree (urgencia);

CREATE INDEX idx_agd_no_shows_agendamento ON public.agd_no_shows USING btree (agendamento_id);

CREATE INDEX idx_agd_no_shows_cliente ON public.agd_no_shows USING btree (cliente_id);

CREATE INDEX idx_agd_no_shows_data ON public.agd_no_shows USING btree (data_agendamento);

CREATE INDEX idx_agd_reagendamentos_data ON public.agd_reagendamentos USING btree (data_reagendamento);

CREATE INDEX idx_agd_reagendamentos_novo ON public.agd_reagendamentos USING btree (agendamento_novo_id);

CREATE INDEX idx_agd_reagendamentos_original ON public.agd_reagendamentos USING btree (agendamento_original_id);

CREATE INDEX idx_agd_recursos_agenda_empresa ON public.agd_recursos_agenda USING btree (empresa_id);

CREATE INDEX idx_agd_recursos_disponivel ON public.agd_recursos_agenda USING btree (disponivel);

CREATE INDEX idx_agd_recursos_tipo ON public.agd_recursos_agenda USING btree (tipo_recurso);

CREATE INDEX idx_agd_reservas_os ON public.agd_reservas_recursos_os USING btree (empresa_id, ordem_servico_id, estado);

CREATE INDEX idx_agd_reservas_recurso_periodo ON public.agd_reservas_recursos_os USING btree (empresa_id, recurso_id, inicio, fim) WHERE ((estado)::text = ANY ((ARRAY['RESERVADO'::character varying, 'OCUPADO'::character varying])::text[]));

CREATE INDEX idx_agd_tipos_agendamento_ativo ON public.agd_tipos_agendamento USING btree (ativo);

CREATE INDEX idx_agd_tipos_agendamento_empresa ON public.agd_tipos_agendamento USING btree (empresa_id);

CREATE INDEX idx_alertas_estoque_empresa ON public.alertas_estoque USING btree (empresa_id);

CREATE INDEX idx_alertas_prioridade ON public.alertas_estoque USING btree (nivel_prioridade);

CREATE INDEX idx_alertas_produto ON public.alertas_estoque USING btree (produto_id);

CREATE INDEX idx_alertas_status ON public.alertas_estoque USING btree (status);

CREATE INDEX idx_alertas_tipo ON public.alertas_estoque USING btree (tipo_alerta);

CREATE INDEX idx_aliquotas_impostos_regime ON public.aliquotas_impostos USING btree (regime_tributario_id);

CREATE INDEX idx_aliquotas_impostos_tipo ON public.aliquotas_impostos USING btree (tipo_imposto);

CREATE INDEX idx_anexos_os_os ON public.anexos_os USING btree (ordem_servico_id);

CREATE INDEX idx_anexos_os_tipo ON public.anexos_os USING btree (tipo_anexo);

CREATE INDEX idx_anos_modelo_empresa ON public.anos_modelo USING btree (empresa_id);

CREATE INDEX idx_aplicacoes_empresa_servico ON public.aplicacoes_servico_modelo USING btree (empresa_id, servico_id);

CREATE INDEX idx_aprovacoes_cliente_data_expiracao ON public.aprovacoes_cliente USING btree (data_expiracao) WHERE ((status)::text = 'PENDENTE'::text);

CREATE INDEX idx_aprovacoes_cliente_orcamento ON public.aprovacoes_cliente USING btree (orcamento_id);

CREATE INDEX idx_aprovacoes_cliente_os ON public.aprovacoes_cliente USING btree (ordem_servico_id);

CREATE INDEX idx_aprovacoes_cliente_os_status ON public.aprovacoes_cliente USING btree (ordem_servico_id, status);

CREATE INDEX idx_aprovacoes_cliente_status ON public.aprovacoes_cliente USING btree (status);

CREATE INDEX idx_aprovacoes_cliente_token ON public.aprovacoes_cliente USING btree (token_aprovacao);

CREATE INDEX idx_assinaturas_empresas_empresa ON public.assinaturas_empresas USING btree (empresa_id);

CREATE INDEX idx_avaliacoes_avaliador ON public.avaliacoes_funcionarios USING btree (avaliador_id);

CREATE INDEX idx_avaliacoes_data ON public.avaliacoes_funcionarios USING btree (data_avaliacao);

CREATE INDEX idx_avaliacoes_func_periodo ON public.avaliacoes_funcionarios USING btree (funcionario_id, periodo_avaliacao);

CREATE INDEX idx_avaliacoes_funcionario ON public.avaliacoes_funcionarios USING btree (funcionario_id);

CREATE INDEX idx_avaliacoes_periodo ON public.avaliacoes_funcionarios USING btree (periodo_avaliacao);

CREATE INDEX idx_avaliacoes_servico_cliente ON public.avaliacoes_servico USING btree (cliente_id);

CREATE INDEX idx_avaliacoes_servico_data ON public.avaliacoes_servico USING btree (data_avaliacao DESC);

CREATE INDEX idx_avaliacoes_servico_nota ON public.avaliacoes_servico USING btree (nota_geral);

CREATE INDEX idx_avaliacoes_servico_os ON public.avaliacoes_servico USING btree (ordem_servico_id);

CREATE INDEX idx_avaliacoes_servico_os_nota ON public.avaliacoes_servico USING btree (ordem_servico_id, nota_geral);

CREATE INDEX idx_avaliacoes_servico_publica ON public.avaliacoes_servico USING btree (publica);

CREATE INDEX idx_avaliacoes_servico_publica_aprovada ON public.avaliacoes_servico USING btree (publica, aprovada_publicacao) WHERE (publica = true);

CREATE INDEX idx_avaliacoes_tipo ON public.avaliacoes_funcionarios USING btree (tipo_avaliacao);

CREATE INDEX idx_backups_data ON public.backups USING btree (data_inicio);

CREATE INDEX idx_backups_empresa ON public.backups USING btree (empresa_id);

CREATE INDEX idx_backups_status ON public.backups USING btree (status);

CREATE INDEX idx_cargos_ativo ON public.cargos USING btree (ativo);

CREATE INDEX idx_cargos_empresa ON public.cargos USING btree (empresa_id);

CREATE INDEX idx_cargos_nivel ON public.cargos USING btree (nivel_hierarquico);

CREATE INDEX idx_cargos_nome_gin ON public.cargos USING gin (to_tsvector('portuguese'::regconfig, (nome)::text));

CREATE INDEX idx_cargos_superior ON public.cargos USING btree (cargo_superior_id);

CREATE INDEX idx_categorias_cliente_empresa ON public.categorias_cliente USING btree (empresa_id);

CREATE INDEX idx_categorias_produtos_empresa ON public.categorias_produtos USING btree (empresa_id);

CREATE INDEX idx_certificacoes_categoria ON public.certificacoes USING btree (categoria);

CREATE INDEX idx_certificacoes_func_validade ON public.certificacoes USING btree (funcionario_id, data_validade, status);

CREATE INDEX idx_certificacoes_funcionario ON public.certificacoes USING btree (funcionario_id);

CREATE INDEX idx_certificacoes_status ON public.certificacoes USING btree (status);

CREATE INDEX idx_certificacoes_validade ON public.certificacoes USING btree (data_validade);

CREATE INDEX idx_certificados_digitais_empresa ON public.certificados_digitais USING btree (empresa_id);

CREATE INDEX idx_certificados_digitais_empresa_validade ON public.certificados_digitais USING btree (empresa_id, data_vencimento);

CREATE INDEX idx_certificados_digitais_vencimento ON public.certificados_digitais USING btree (data_vencimento);

CREATE INDEX idx_cfop_codigo ON public.cfop USING btree (codigo);

CREATE INDEX idx_checklist_empresa ON public.checklist USING btree (id_empresa);

CREATE INDEX idx_checklist_entrega_empresa ON public.checklist_entrega USING btree (empresa_id);

CREATE INDEX idx_checklist_recepcao_empresa ON public.checklist_recepcao USING btree (empresa_id);

CREATE INDEX idx_cliente_empresa_id ON public.cliente USING btree (empresa_id);

CREATE INDEX idx_cliente_nome_completo ON public.cliente USING btree (nome_completo);

CREATE INDEX idx_cliente_razao_social ON public.cliente USING btree (razao_social);

CREATE INDEX idx_cliente_status ON public.cliente USING btree (status);

CREATE INDEX idx_com_alertas_ativo ON public.com_alertas_automaticos USING btree (ativo);

CREATE INDEX idx_com_alertas_automaticos_empresa ON public.com_alertas_automaticos USING btree (empresa_id);

CREATE INDEX idx_com_alertas_proxima_execucao ON public.com_alertas_automaticos USING btree (proxima_execucao);

CREATE INDEX idx_com_alertas_tipo ON public.com_alertas_automaticos USING btree (tipo_alerta);

CREATE INDEX idx_com_campanhas_data_fim ON public.com_campanhas_marketing USING btree (data_fim);

CREATE INDEX idx_com_campanhas_data_inicio ON public.com_campanhas_marketing USING btree (data_inicio);

CREATE INDEX idx_com_campanhas_marketing_empresa ON public.com_campanhas_marketing USING btree (empresa_id);

CREATE INDEX idx_com_campanhas_status ON public.com_campanhas_marketing USING btree (status);

CREATE INDEX idx_com_campanhas_tipo ON public.com_campanhas_marketing USING btree (tipo_campanha);

CREATE INDEX idx_com_comunicacoes_campanha ON public.com_comunicacoes_enviadas USING btree (campanha_id);

CREATE INDEX idx_com_comunicacoes_data_envio ON public.com_comunicacoes_enviadas USING btree (data_envio);

CREATE INDEX idx_com_comunicacoes_destinatario ON public.com_comunicacoes_enviadas USING btree (destinatario_id, destinatario_tipo);

CREATE INDEX idx_com_comunicacoes_enviadas_empresa ON public.com_comunicacoes_enviadas USING btree (empresa_id);

CREATE INDEX idx_com_comunicacoes_status ON public.com_comunicacoes_enviadas USING btree (status);

CREATE INDEX idx_com_comunicacoes_template ON public.com_comunicacoes_enviadas USING btree (template_id);

CREATE INDEX idx_com_comunicacoes_tipo ON public.com_comunicacoes_enviadas USING btree (tipo_comunicacao);

CREATE INDEX idx_com_config_email_ativo ON public.com_configuracoes_email USING btree (ativo);

CREATE INDEX idx_com_config_sms_ativo ON public.com_configuracoes_sms USING btree (ativo);

CREATE INDEX idx_com_config_whatsapp_ativo ON public.com_configuracoes_whatsapp USING btree (integracao_ativa);

CREATE INDEX idx_com_configuracoes_email_empresa ON public.com_configuracoes_email USING btree (empresa_id);

CREATE INDEX idx_com_configuracoes_sms_empresa ON public.com_configuracoes_sms USING btree (empresa_id);

CREATE INDEX idx_com_configuracoes_whatsapp_empresa ON public.com_configuracoes_whatsapp USING btree (empresa_id);

CREATE INDEX idx_com_listas_ativa ON public.com_listas_contatos USING btree (ativa);

CREATE INDEX idx_com_listas_contatos_empresa ON public.com_listas_contatos USING btree (empresa_id);

CREATE INDEX idx_com_listas_tipo ON public.com_listas_contatos USING btree (tipo_lista);

CREATE INDEX idx_com_notificacoes_data ON public.com_notificacoes_sistema USING btree (data_cadastro);

CREATE INDEX idx_com_notificacoes_lida ON public.com_notificacoes_sistema USING btree (lida);

CREATE INDEX idx_com_notificacoes_prioridade ON public.com_notificacoes_sistema USING btree (prioridade);

CREATE INDEX idx_com_notificacoes_sistema_empresa ON public.com_notificacoes_sistema USING btree (empresa_id);

CREATE INDEX idx_com_notificacoes_tipo ON public.com_notificacoes_sistema USING btree (tipo_notificacao);

CREATE INDEX idx_com_notificacoes_usuario ON public.com_notificacoes_sistema USING btree (usuario_destinatario_id);

CREATE INDEX idx_com_templates_ativo ON public.com_templates_comunicacao USING btree (ativo);

CREATE INDEX idx_com_templates_categoria ON public.com_templates_comunicacao USING btree (categoria);

CREATE INDEX idx_com_templates_comunicacao_empresa ON public.com_templates_comunicacao USING btree (empresa_id);

CREATE INDEX idx_com_templates_crm_empresa_publico ON public.com_templates_comunicacao USING btree (empresa_id, publico_crm) WHERE (publico_crm IS NOT NULL);

CREATE INDEX idx_com_templates_tipo ON public.com_templates_comunicacao USING btree (tipo_template);

CREATE INDEX idx_comissao_conta_pagar_empresa ON public.fin_comissao_conta_pagar USING btree (empresa_id, comissao_id);

CREATE INDEX idx_comissoes_competencia ON public.comissoes USING btree (data_competencia);

CREATE INDEX idx_comissoes_empresa ON public.comissoes USING btree (empresa_id);

CREATE INDEX idx_comissoes_empresa_periodo ON public.comissoes USING btree (empresa_id, periodo_referencia, status_pagamento);

CREATE INDEX idx_comissoes_func_periodo ON public.comissoes USING btree (funcionario_id, periodo_referencia);

CREATE INDEX idx_comissoes_funcionario ON public.comissoes USING btree (funcionario_id);

CREATE INDEX idx_comissoes_periodo ON public.comissoes USING btree (periodo_referencia);

CREATE INDEX idx_comissoes_status ON public.comissoes USING btree (status_pagamento);

CREATE INDEX idx_comissoes_tipo ON public.comissoes USING btree (tipo_comissao);

CREATE INDEX idx_configuracoes_boleto_empresa ON public.configuracoes_boleto_contas_bancarias USING btree (empresa_id);

CREATE INDEX idx_configuracoes_boleto_mensagens_config ON public.configuracoes_boleto_mensagens USING btree (configuracao_boleto_id, sequencia);

CREATE INDEX idx_configuracoes_empresa_empresa ON public.configuracoes_empresa USING btree (empresa_id);

CREATE INDEX idx_configuracoes_fiscais_empresa ON public.configuracoes_fiscais USING btree (empresa_id);

CREATE INDEX idx_configuracoes_nfe_empresa ON public.configuracoes_nfe USING btree (empresa_id);

CREATE INDEX idx_configuracoes_oficina_empresa ON public.configuracoes_oficina USING btree (empresa_id);

CREATE INDEX idx_configuracoes_smtp_usuario_empresa ON public.configuracoes_smtp_usuario USING btree (empresa_id, usuario_id);

CREATE INDEX idx_contas_bancarias_cedente ON public.contas_bancarias USING btree (cedente_id);

CREATE INDEX idx_contas_bancarias_contatos_conta ON public.contas_bancarias_contatos USING btree (conta_bancaria_id, empresa_id);

CREATE INDEX idx_contato_meios_contato ON public.rh_funcionario_contato_meios USING btree (contato_id);

CREATE INDEX idx_contatos_clientes_cliente_id ON public.contatos_clientes USING btree (cliente_id);

CREATE INDEX idx_contatos_clientes_empresa ON public.contatos_clientes USING btree (empresa_id);

CREATE INDEX idx_contatos_clientes_tipo_contato ON public.contatos_clientes USING btree (tipo_contato);

CREATE INDEX idx_contatos_empresa_empresa_ordem ON public.contatos_empresa USING btree (empresa_id, ordem, id);

CREATE INDEX idx_contatos_fornecedor_tenant ON public.contatos_fornecedor USING btree (empresa_id, fornecedor_id);

CREATE INDEX idx_contatos_funcionario ON public.rh_funcionario_contatos USING btree (empresa_id, funcionario_id);

CREATE INDEX idx_cotacoes_empresa_data ON public.cotacoes USING btree (empresa_id, data_criacao DESC);

CREATE INDEX idx_creditos_fornecedor_empresa ON public.creditos_fornecedor USING btree (empresa_id, fornecedor_id);

CREATE INDEX idx_cst_produtos_produto ON public.cst_produtos USING btree (produto_id);

CREATE INDEX idx_dashboard_componentes_empresa_usuario ON public.dashboard_componentes_usuario USING btree (empresa_id, usuario_id);

CREATE INDEX idx_departamentos_ativo ON public.departamentos USING btree (ativo);

CREATE INDEX idx_departamentos_codigo ON public.departamentos USING btree (codigo);

CREATE INDEX idx_departamentos_contabio_ativo ON public.departamentos_contabio USING btree (empresa_id, ativo);

CREATE INDEX idx_departamentos_contabio_empresa ON public.departamentos_contabio USING btree (empresa_id);

CREATE INDEX idx_departamentos_empresa ON public.departamentos USING btree (empresa_id);

CREATE INDEX idx_departamentos_gerente ON public.departamentos USING btree (gerente_id);

CREATE INDEX idx_departamentos_nome_gin ON public.departamentos USING gin (to_tsvector('portuguese'::regconfig, (nome)::text));

CREATE INDEX idx_departamentos_pai ON public.departamentos USING btree (departamento_pai_id);

CREATE INDEX idx_devolucoes_data ON public.devolucoes_produtos USING btree (data_devolucao);

CREATE INDEX idx_devolucoes_motivo ON public.devolucoes_produtos USING btree (motivo_devolucao);

CREATE INDEX idx_devolucoes_produto ON public.devolucoes_produtos USING btree (produto_id);

CREATE INDEX idx_diagnosticos_aprovado ON public.diagnosticos USING btree (aprovado_cliente, data_diagnostico);

CREATE INDEX idx_diagnosticos_cliente ON public.diagnosticos USING btree (cliente_id);

CREATE INDEX idx_diagnosticos_empresa_data ON public.diagnosticos USING btree (empresa_id, data_diagnostico DESC);

CREATE INDEX idx_diagnosticos_mecanico ON public.diagnosticos USING btree (mecanico_diagnostico_id);

CREATE INDEX idx_diagnosticos_os ON public.diagnosticos USING btree (ordem_servico_id);

CREATE INDEX idx_diagnosticos_os_sistema ON public.diagnosticos USING btree (ordem_servico_id, sistema_veiculo);

CREATE INDEX idx_diagnosticos_problema_fts ON public.diagnosticos USING gin (to_tsvector('portuguese'::regconfig, COALESCE(problema_identificado, ''::text)));

CREATE INDEX idx_diagnosticos_sistema ON public.diagnosticos USING btree (sistema_veiculo);

CREATE INDEX idx_diagnosticos_urgencia ON public.diagnosticos USING btree (urgencia);

CREATE INDEX idx_diagnosticos_veiculo ON public.diagnosticos USING btree (veiculo_id);

CREATE INDEX idx_documentos_clientes_empresa_cliente ON public.documentos_clientes USING btree (empresa_id, cliente_id);

CREATE INDEX idx_documentos_funcionario ON public.documentos_funcionarios USING btree (funcionario_id);

CREATE INDEX idx_documentos_tipo ON public.documentos_funcionarios USING btree (tipo_documento);

CREATE INDEX idx_documentos_validade ON public.documentos_funcionarios USING btree (data_validade);

CREATE INDEX idx_documentos_verificado ON public.documentos_funcionarios USING btree (verificado);

CREATE INDEX idx_empresa_ativo ON public.empresa USING btree (ativo);

CREATE INDEX idx_empresa_cnpj ON public.empresa USING btree (cnpj);

CREATE INDEX idx_empresa_nome_fantasia ON public.empresa USING btree (nome_fantasia);

CREATE INDEX idx_empresa_razao_social ON public.empresa USING btree (razao_social);

CREATE INDEX idx_enderecos_clientes_empresa ON public.enderecos_clientes USING btree (empresa_id);

CREATE INDEX idx_enderecos_empresa_empresa ON public.enderecos_empresa USING btree (empresa_id);

CREATE INDEX idx_entregas_materiais_empresa_data ON public.entregas_materiais USING btree (empresa_id, data_operacao DESC, id DESC);

CREATE INDEX idx_escalas_aprovada ON public.escalas_trabalho USING btree (aprovada);

CREATE INDEX idx_escalas_ativo ON public.escalas_trabalho USING btree (ativo);

CREATE INDEX idx_escalas_periodo ON public.escalas_trabalho USING btree (ano_referencia, mes_referencia);

CREATE INDEX idx_escalas_tipo ON public.escalas_trabalho USING btree (tipo_escala);

CREATE INDEX idx_escalas_trabalho_empresa ON public.escalas_trabalho USING btree (empresa_id);

CREATE INDEX idx_especialidades_ativo ON public.especialidades USING btree (ativo);

CREATE INDEX idx_especialidades_categoria ON public.especialidades USING btree (categoria);

CREATE INDEX idx_especialidades_empresa ON public.especialidades USING btree (empresa_id);

CREATE INDEX idx_especialidades_nivel ON public.especialidades USING btree (nivel_complexidade);

CREATE INDEX idx_estoques_empresa ON public.estoques USING btree (empresa_id);

CREATE INDEX idx_estoques_fornecedor ON public.estoques USING btree (fornecedor_id);

CREATE INDEX idx_estoques_produto ON public.estoques USING btree (produto_id);

CREATE INDEX idx_estoques_status ON public.estoques USING btree (status);

CREATE INDEX idx_etapas_workflow_ordem ON public.etapas_workflow USING btree (ordem_execucao);

CREATE INDEX idx_etapas_workflow_workflow ON public.etapas_workflow USING btree (workflow_id);

CREATE INDEX idx_etiquetas_financeiras_empresa ON public.etiquetas_financeiras USING btree (empresa_id);

CREATE INDEX idx_etiquetas_ordem_servico_empresa ON public.etiquetas_ordem_servico USING btree (empresa_id);

CREATE INDEX idx_etiquetas_venda_direta_empresa ON public.etiquetas_venda_direta USING btree (empresa_id);

CREATE INDEX idx_execucoes_workflow_etapa ON public.execucoes_workflow USING btree (etapa_workflow_id);

CREATE INDEX idx_execucoes_workflow_etapa_status ON public.execucoes_workflow USING btree (etapa_workflow_id, status);

CREATE INDEX idx_execucoes_workflow_os ON public.execucoes_workflow USING btree (ordem_servico_id);

CREATE INDEX idx_execucoes_workflow_os_status ON public.execucoes_workflow USING btree (ordem_servico_id, status);

CREATE INDEX idx_execucoes_workflow_status ON public.execucoes_workflow USING btree (status);

CREATE INDEX idx_exportacoes_empresa ON public.exportacoes USING btree (empresa_id);

CREATE INDEX idx_exportacoes_status ON public.exportacoes USING btree (status);

CREATE INDEX idx_exportacoes_usuario ON public.exportacoes USING btree (usuario_solicitante);

CREATE INDEX idx_fabricantes_pecas_empresa_status ON public.fabricantes_pecas USING btree (empresa_id, ativo, bloqueado);

CREATE INDEX idx_faltas_data ON public.faltas_atrasos USING btree (data_ocorrencia);

CREATE INDEX idx_faltas_func_periodo ON public.faltas_atrasos USING btree (funcionario_id, data_ocorrencia);

CREATE INDEX idx_faltas_funcionario ON public.faltas_atrasos USING btree (funcionario_id);

CREATE INDEX idx_faltas_justificado ON public.faltas_atrasos USING btree (justificado);

CREATE INDEX idx_faltas_tipo ON public.faltas_atrasos USING btree (tipo_ocorrencia);

CREATE INDEX idx_ferias_func_periodo ON public.ferias_funcionarios USING btree (funcionario_id, periodo_aquisitivo_inicio);

CREATE INDEX idx_ferias_funcionario ON public.ferias_funcionarios USING btree (funcionario_id);

CREATE INDEX idx_ferias_periodo_aquisitivo ON public.ferias_funcionarios USING btree (periodo_aquisitivo_inicio, periodo_aquisitivo_fim);

CREATE INDEX idx_ferias_periodo_gozo ON public.ferias_funcionarios USING btree (data_inicio_ferias, data_fim_ferias);

CREATE INDEX idx_ferias_status ON public.ferias_funcionarios USING btree (status);

CREATE INDEX idx_fin_anexos_titulos_conta ON public.fin_anexos_titulos USING btree (conta_receber_id);

CREATE INDEX idx_fin_anexos_titulos_empresa ON public.fin_anexos_titulos USING btree (empresa_id);

CREATE INDEX idx_fin_boletos_arquivos_empresa_data ON public.fin_boletos_arquivos USING btree (empresa_id, data_cadastro DESC);

CREATE INDEX idx_fin_boletos_conta_bancaria ON public.fin_boletos_bancarios USING btree (conta_bancaria_id, empresa_id);

CREATE INDEX idx_fin_boletos_empresa_status ON public.fin_boletos_bancarios USING btree (empresa_id, situacao, data_vencimento);

CREATE INDEX idx_fin_centros_custo_empresa ON public.fin_centros_custo USING btree (empresa_id);

CREATE INDEX idx_fin_comissoes_empresa ON public.fin_comissoes_funcionarios USING btree (empresa_id);

CREATE INDEX idx_fin_comissoes_funcionario ON public.fin_comissoes_funcionarios USING btree (funcionario_id);

CREATE INDEX idx_fin_comissoes_item_fatura ON public.fin_comissoes_funcionarios USING btree (item_fatura_id);

CREATE INDEX idx_fin_conciliacoes_conta ON public.fin_conciliacoes_bancarias USING btree (conta_bancaria_id);

CREATE INDEX idx_fin_cond_pag_parcela_condicao ON public.fin_condicao_pagamento_parcelas USING btree (condicao_pagamento_id);

CREATE INDEX idx_fin_condicoes_pagamento_empresa ON public.fin_condicoes_pagamento USING btree (empresa_id);

CREATE INDEX idx_fin_contas_bancarias_empresa ON public.contas_bancarias USING btree (empresa_id);

CREATE INDEX idx_fin_contas_pagar_empresa ON public.fin_contas_pagar USING btree (empresa_id);

CREATE INDEX idx_fin_contas_pagar_fornecedor ON public.fin_contas_pagar USING btree (fornecedor_id);

CREATE INDEX idx_fin_contas_pagar_funcionario ON public.fin_contas_pagar USING btree (funcionario_id) WHERE (funcionario_id IS NOT NULL);

CREATE INDEX idx_fin_contas_pagar_grupo ON public.fin_contas_pagar USING btree (grupo_id) WHERE (grupo_id IS NOT NULL);

CREATE INDEX idx_fin_contas_receber_cliente ON public.fin_contas_receber USING btree (cliente_id);

CREATE INDEX idx_fin_contas_receber_empresa ON public.fin_contas_receber USING btree (empresa_id);

CREATE INDEX idx_fin_contas_receber_grupo ON public.fin_contas_receber USING btree (grupo_id) WHERE (grupo_id IS NOT NULL);

CREATE INDEX idx_fin_contas_receber_observacoes_titulo ON public.fin_contas_receber_observacoes USING btree (empresa_id, conta_receber_id, data_cadastro);

CREATE INDEX idx_fin_contas_receber_seguradora ON public.fin_contas_receber USING btree (seguradora_id) WHERE (seguradora_id IS NOT NULL);

CREATE INDEX idx_fin_dre_planos_desconsiderados_empresa ON public.fin_dre_planos_desconsiderados USING btree (empresa_id, plano_contas_id);

CREATE INDEX idx_fin_faturas_cliente ON public.fin_faturas USING btree (cliente_id);

CREATE INDEX idx_fin_faturas_empresa ON public.fin_faturas USING btree (empresa_id);

CREATE INDEX idx_fin_faturas_os ON public.fin_faturas USING btree (ordem_servico_id);

CREATE INDEX idx_fin_fechamento_caixa_data ON public.fin_fechamento_caixa USING btree (data_abertura);

CREATE INDEX idx_fin_fechamento_caixa_empresa ON public.fin_fechamento_caixa USING btree (empresa_id);

CREATE INDEX idx_fin_fluxo_caixa_data ON public.fin_fluxo_caixa USING btree (data_movimentacao);

CREATE INDEX idx_fin_fluxo_caixa_empresa ON public.fin_fluxo_caixa USING btree (empresa_id);

CREATE INDEX idx_fin_fluxo_caixa_plano_contas ON public.fin_fluxo_caixa USING btree (plano_contas_id);

CREATE INDEX idx_fin_fluxo_caixa_tipo_documento ON public.fin_fluxo_caixa USING btree (tipo_documento_id);

CREATE INDEX idx_fin_fluxo_caixa_transferencia ON public.fin_fluxo_caixa USING btree (transferencia_id);

CREATE INDEX idx_fin_formas_pagamento_empresa ON public.fin_formas_pagamento USING btree (empresa_id);

CREATE INDEX idx_fin_impostos_empresa ON public.fin_impostos USING btree (empresa_id);

CREATE INDEX idx_fin_itens_fatura_fatura ON public.fin_itens_fatura USING btree (fatura_id);

CREATE INDEX idx_fin_lanc_migrados_empresa_tipo ON public.fin_lancamentos_migrados USING btree (empresa_id, tipo, id DESC);

CREATE INDEX idx_fin_lancamentos_contabeis_empresa ON public.fin_lancamentos_contabeis USING btree (empresa_id);

CREATE INDEX idx_fin_lancamentos_data ON public.fin_lancamentos_contabeis USING btree (data_lancamento);

CREATE INDEX idx_fin_nfe_chave ON public.fin_nfe USING btree (chave_nfe);

CREATE INDEX idx_fin_nfe_empresa ON public.fin_nfe USING btree (empresa_id);

CREATE INDEX idx_fin_pagamentos_empresa ON public.fin_pagamentos USING btree (empresa_id);

CREATE INDEX idx_fin_pagamentos_fatura ON public.fin_pagamentos USING btree (fatura_id);

CREATE INDEX idx_fin_parcelas_pagamento ON public.fin_parcelas_pagamento USING btree (pagamento_id);

CREATE INDEX idx_fin_plano_contas_empresa ON public.fin_plano_contas USING btree (empresa_id);

CREATE INDEX idx_fin_previsoes_empresa_ativo ON public.fin_previsoes_pagamento USING btree (empresa_id, ativo);

CREATE INDEX idx_fin_recebimentos_titulos_conta ON public.fin_recebimentos_titulos USING btree (conta_receber_id);

CREATE INDEX idx_fin_recebimentos_titulos_empresa ON public.fin_recebimentos_titulos USING btree (empresa_id);

CREATE INDEX idx_fin_renegociacoes_empresa ON public.fin_renegociacoes USING btree (empresa_id);

CREATE INDEX idx_fin_renegociacoes_original ON public.fin_renegociacoes USING btree (titulo_original_id);

CREATE INDEX idx_fin_tipo_doc_parcelas_tipo ON public.fin_tipo_documento_parcelas USING btree (tipo_documento_id);

CREATE INDEX idx_fin_tipos_documento_empresa_ativo ON public.fin_tipos_documento USING btree (empresa_id, ativo);

CREATE INDEX idx_financeiro_lancamento_compra_empresa ON public.financeiro_lancamento_compra USING btree (empresa_id, lancamento_id);

CREATE INDEX idx_fornecedores_empresa ON public.fornecedores USING btree (empresa_id);

CREATE INDEX idx_fornecedores_empresa_pessoa ON public.fornecedores USING btree (empresa_id, tipo_pessoa, ativo);

CREATE INDEX idx_fornecedores_transportadora_regiao ON public.fornecedores USING btree (empresa_id, transportadora, transportadora_ativa, estado, cidade);

CREATE INDEX idx_fotos_servicos_diagnostico ON public.fotos_servicos USING btree (diagnostico_id);

CREATE INDEX idx_fotos_servicos_os ON public.fotos_servicos USING btree (ordem_servico_id);

CREATE INDEX idx_func_espec_especialidade ON public.funcionarios_especialidades USING btree (especialidade_id);

CREATE INDEX idx_func_espec_funcionario ON public.funcionarios_especialidades USING btree (funcionario_id);

CREATE INDEX idx_func_espec_nivel ON public.funcionarios_especialidades USING btree (nivel_dominio);

CREATE INDEX idx_func_espec_validade ON public.funcionarios_especialidades USING btree (data_validade_certificacao);

CREATE INDEX idx_funcionarios_cargo ON public.funcionarios USING btree (cargo_id);

CREATE INDEX idx_funcionarios_cargo_departamento ON public.funcionarios USING btree (cargo_id, departamento_id);

CREATE INDEX idx_funcionarios_cpf ON public.funcionarios USING btree (cpf);

CREATE INDEX idx_funcionarios_data_admissao ON public.funcionarios USING btree (data_admissao);

CREATE INDEX idx_funcionarios_data_admissao_status ON public.funcionarios USING btree (data_admissao, status);

CREATE INDEX idx_funcionarios_departamento ON public.funcionarios USING btree (departamento_id);

CREATE INDEX idx_funcionarios_empresa ON public.funcionarios USING btree (empresa_id);

CREATE INDEX idx_funcionarios_empresa_cargo ON public.funcionarios USING btree (empresa_id, cargo_id);

CREATE INDEX idx_funcionarios_empresa_status ON public.funcionarios USING btree (empresa_id, status);

CREATE INDEX idx_funcionarios_matricula ON public.funcionarios USING btree (matricula);

CREATE INDEX idx_funcionarios_nome ON public.funcionarios USING btree (nome_completo);

CREATE INDEX idx_funcionarios_nome_gin ON public.funcionarios USING gin (to_tsvector('portuguese'::regconfig, (nome_completo)::text));

CREATE INDEX idx_funcionarios_status ON public.funcionarios USING btree (status);

CREATE INDEX idx_funcionarios_usuario ON public.funcionarios USING btree (usuario_id);

CREATE INDEX idx_funcionarios_usuario_empresa ON public.funcionarios USING btree (empresa_id, usuario_id) WHERE (usuario_id IS NOT NULL);

CREATE INDEX idx_gar_garantias_empresa ON public.gar_garantias USING btree (empresa_id);

CREATE INDEX idx_gar_tipos_garantia_empresa ON public.gar_tipos_garantia USING btree (empresa_id);

CREATE INDEX idx_garantias_ativas ON public.gar_garantias USING btree (empresa_id, status) WHERE ((status)::text = 'ATIVA'::text);

CREATE INDEX idx_garantias_cliente ON public.gar_garantias USING btree (cliente_id);

CREATE INDEX idx_garantias_data_fim ON public.gar_garantias USING btree (data_fim);

CREATE INDEX idx_garantias_numero ON public.gar_garantias USING btree (numero_garantia);

CREATE INDEX idx_garantias_ordem_servico ON public.gar_garantias USING btree (ordem_servico_id);

CREATE INDEX idx_garantias_status ON public.gar_garantias USING btree (status);

CREATE INDEX idx_garantias_tipo ON public.gar_garantias USING btree (tipo_garantia_id);

CREATE INDEX idx_garantias_veiculo ON public.gar_garantias USING btree (veiculo_id);

CREATE INDEX idx_grupos_pecas_empresa_area_ativo ON public.grupos_pecas USING btree (empresa_id, area_id, ativo);

CREATE INDEX idx_horarios_ativo ON public.horarios_trabalho USING btree (ativo);

CREATE INDEX idx_horarios_funcionario ON public.horarios_trabalho USING btree (funcionario_id);

CREATE INDEX idx_horarios_tipo ON public.horarios_trabalho USING btree (tipo_horario);

CREATE INDEX idx_horarios_vigencia ON public.horarios_trabalho USING btree (data_inicio_vigencia, data_fim_vigencia);

CREATE INDEX idx_inspecao_evidencias_item ON public.inspecao_evidencias USING btree (inspecao_item_id);

CREATE INDEX idx_inspecao_itens_inspecao_ordem ON public.inspecao_itens USING btree (inspecao_id, ordem);

CREATE INDEX idx_inspecoes_empresa_status_data ON public.inspecoes_veiculos USING btree (empresa_id, status, data_atualizacao DESC);

CREATE INDEX idx_inspecoes_token_validade ON public.inspecoes_veiculos USING btree (token_compartilhamento, token_expira_em);

CREATE INDEX idx_inspecoes_veiculo_data ON public.inspecoes_veiculos USING btree (veiculo_id, data_cadastro DESC);

CREATE INDEX idx_integracoes_ativas_empresa ON public.integracoes_ativas USING btree (empresa_id);

CREATE INDEX idx_integracoes_ativas_sistema ON public.integracoes_ativas USING btree (sistema_externo);

CREATE INDEX idx_inventarios_codigo ON public.inventarios USING btree (codigo);

CREATE INDEX idx_inventarios_data_inicio ON public.inventarios USING btree (data_inicio);

CREATE INDEX idx_inventarios_empresa ON public.inventarios USING btree (empresa_id);

CREATE INDEX idx_inventarios_status ON public.inventarios USING btree (status);

CREATE INDEX idx_it_checklist_checklist ON public.it_checklist USING btree (id_check_list);

CREATE INDEX idx_it_questionario_opcao_pergunta ON public.it_questionario_opcoes USING btree (pergunta_id, sequencia);

CREATE INDEX idx_it_questionario_questionario ON public.it_questionario USING btree (id_questionario);

CREATE INDEX idx_itens_cotacao_id_cotacao ON public.itens_cotacao USING btree (cotacao_id, ordem);

CREATE INDEX idx_itens_devolvidos_fornecedor ON public.itens_devolvidos_fornecedor USING btree (empresa_id, fornecedor_id, pedido_id);

CREATE INDEX idx_itens_entregas_entrega ON public.itens_entregas_materiais USING btree (entrega_id);

CREATE INDEX idx_itens_entregas_origem ON public.itens_entregas_materiais USING btree (item_entrega_origem_id);

CREATE INDEX idx_itens_entregas_produto ON public.itens_entregas_materiais USING btree (produto_id);

CREATE INDEX idx_itens_garantia_ativo ON public.gar_itens_garantia USING btree (ativo);

CREATE INDEX idx_itens_garantia_garantia ON public.gar_itens_garantia USING btree (garantia_id);

CREATE INDEX idx_itens_garantia_produto ON public.gar_itens_garantia USING btree (produto_id);

CREATE INDEX idx_itens_garantia_servico ON public.gar_itens_garantia USING btree (servico_id);

CREATE INDEX idx_itens_garantia_tipo ON public.gar_itens_garantia USING btree (tipo_item);

CREATE INDEX idx_itens_inventario_inventario ON public.itens_inventario USING btree (inventario_id);

CREATE INDEX idx_itens_inventario_produto ON public.itens_inventario USING btree (produto_id);

CREATE INDEX idx_itens_inventario_status ON public.itens_inventario USING btree (status);

CREATE INDEX idx_itens_kits_kit ON public.itens_kits_produtos_servicos USING btree (kit_id);

CREATE INDEX idx_itens_lancamento_compra_lancamento ON public.itens_lancamento_compra USING btree (lancamento_id);

CREATE INDEX idx_itens_lancamento_compra_produto ON public.itens_lancamento_compra USING btree (produto_id);

CREATE INDEX idx_itens_os_produtos_empresa ON public.itens_os_produtos USING btree (empresa_id);

CREATE INDEX idx_itens_os_produtos_fornecedor ON public.itens_os_produtos USING btree (fornecedor_id);

CREATE INDEX idx_itens_os_produtos_lote ON public.itens_os_produtos USING btree (lote_numero);

CREATE INDEX idx_itens_os_produtos_os ON public.itens_os_produtos USING btree (ordem_servico_id);

CREATE INDEX idx_itens_os_produtos_os_produto ON public.itens_os_produtos USING btree (ordem_servico_id, produto_id);

CREATE INDEX idx_itens_os_produtos_produto ON public.itens_os_produtos USING btree (produto_id);

CREATE INDEX idx_itens_os_servicos_empresa ON public.itens_os_servicos USING btree (empresa_id);

CREATE INDEX idx_itens_os_servicos_mecanico ON public.itens_os_servicos USING btree (mecanico_executor_id);

CREATE INDEX idx_itens_os_servicos_os ON public.itens_os_servicos USING btree (ordem_servico_id);

CREATE INDEX idx_itens_os_servicos_os_status ON public.itens_os_servicos USING btree (ordem_servico_id, status_execucao);

CREATE INDEX idx_itens_os_servicos_servico ON public.itens_os_servicos USING btree (servico_id);

CREATE INDEX idx_itens_os_servicos_status ON public.itens_os_servicos USING btree (status_execucao);

CREATE INDEX idx_itens_pedido_forn_empresa ON public.itens_pedido_fornecedor USING btree (empresa_id);

CREATE INDEX idx_itens_pedido_forn_pedido ON public.itens_pedido_fornecedor USING btree (pedido_id);

CREATE INDEX idx_itens_proposta_catalogo_produto ON public.itens_proposta_orcamento USING btree (produto_id) WHERE (produto_id IS NOT NULL);

CREATE INDEX idx_itens_proposta_catalogo_servico ON public.itens_proposta_orcamento USING btree (servico_id) WHERE (servico_id IS NOT NULL);

CREATE INDEX idx_itens_proposta_ordem ON public.itens_proposta_orcamento USING btree (proposta_id, ordem, id);

CREATE INDEX idx_kits_produtos_servicos_empresa_descricao ON public.kits_produtos_servicos USING btree (empresa_id, lower((descricao)::text));

CREATE INDEX idx_kpis_oficina_data ON public.kpis_oficina USING btree (data_calculo);

CREATE INDEX idx_kpis_oficina_empresa ON public.kpis_oficina USING btree (empresa_id);

CREATE INDEX idx_kpis_oficina_nome ON public.kpis_oficina USING btree (nome_kpi);

CREATE INDEX idx_lancamentos_compra_empresa_data ON public.lancamentos_compra USING btree (empresa_id, data_lancamento DESC, id DESC);

CREATE INDEX idx_lancamentos_compra_fornecedor ON public.lancamentos_compra USING btree (empresa_id, fornecedor_id);

CREATE INDEX idx_localizacoes_ativo ON public.localizacoes_estoque USING btree (ativo);

CREATE INDEX idx_localizacoes_codigo ON public.localizacoes_estoque USING btree (codigo);

CREATE INDEX idx_localizacoes_empresa_empresa ON public.localizacoes_empresa USING btree (empresa_id);

CREATE INDEX idx_localizacoes_estoque_empresa ON public.localizacoes_estoque USING btree (empresa_id);

CREATE INDEX idx_logs_acesso_data ON public.logs_acesso USING btree (data_evento);

CREATE INDEX idx_logs_acesso_empresa ON public.logs_acesso USING btree (empresa_id);

CREATE INDEX idx_logs_acesso_usuario ON public.logs_acesso USING btree (usuario_id);

CREATE INDEX idx_logs_alteracoes_data ON public.logs_alteracoes USING btree (data_alteracao);

CREATE INDEX idx_logs_alteracoes_empresa ON public.logs_alteracoes USING btree (empresa_id);

CREATE INDEX idx_logs_alteracoes_tabela_registro ON public.logs_alteracoes USING btree (tabela_afetada, registro_id);

CREATE INDEX idx_logs_alteracoes_usuario ON public.logs_alteracoes USING btree (usuario_responsavel);

CREATE INDEX idx_logs_integracoes_correlacao ON public.logs_integracoes USING btree (correlacao_id);

CREATE INDEX idx_logs_integracoes_data ON public.logs_integracoes USING btree (data_requisicao);

CREATE INDEX idx_logs_integracoes_integracao ON public.logs_integracoes USING btree (integracao_id);

CREATE INDEX idx_logs_sistema_correlacao ON public.logs_sistema USING btree (correlacao_id);

CREATE INDEX idx_logs_sistema_data ON public.logs_sistema USING btree (data_ocorrencia);

CREATE INDEX idx_logs_sistema_empresa ON public.logs_sistema USING btree (empresa_id);

CREATE INDEX idx_logs_sistema_nivel ON public.logs_sistema USING btree (nivel_log);

CREATE INDEX idx_lotes_numero ON public.lotes_produtos USING btree (numero_lote);

CREATE INDEX idx_lotes_produto ON public.lotes_produtos USING btree (produto_id);

CREATE INDEX idx_lotes_validade ON public.lotes_produtos USING btree (data_validade);

CREATE INDEX idx_mapeamentos_dados_integracao ON public.mapeamentos_dados USING btree (integracao_id);

CREATE INDEX idx_marcas_veiculos_empresa ON public.marcas_veiculos USING btree (empresa_id);

CREATE INDEX idx_mecanicos_ativo ON public.mecanicos USING btree (ativo_execucao);

CREATE INDEX idx_mecanicos_codigo ON public.mecanicos USING btree (codigo_mecanico);

CREATE INDEX idx_mecanicos_funcionario ON public.mecanicos USING btree (funcionario_id);

CREATE INDEX idx_mecanicos_nivel ON public.mecanicos USING btree (nivel_experiencia);

CREATE INDEX idx_meios_contato_fornecedor ON public.meios_contato_fornecedor USING btree (empresa_id, contato_id);

CREATE INDEX idx_metricas_performance_data ON public.metricas_performance USING btree (data_medicao);

CREATE INDEX idx_metricas_performance_empresa ON public.metricas_performance USING btree (empresa_id);

CREATE INDEX idx_metricas_performance_metrica ON public.metricas_performance USING btree (metrica);

CREATE INDEX idx_modelos_documentos_empresa ON public.modelos_documentos USING btree (empresa_id);

CREATE INDEX idx_modelos_veiculos_empresa ON public.modelos_veiculos USING btree (empresa_id);

CREATE INDEX idx_movimentacoes_data ON public.movimentacoes_estoque USING btree (data_movimentacao);

CREATE INDEX idx_movimentacoes_documento ON public.movimentacoes_estoque USING btree (documento_tipo, documento_numero);

CREATE INDEX idx_movimentacoes_estoque_empresa ON public.movimentacoes_estoque USING btree (empresa_id);

CREATE INDEX idx_movimentacoes_produto ON public.movimentacoes_estoque USING btree (produto_id);

CREATE INDEX idx_movimentacoes_tipo ON public.movimentacoes_estoque USING btree (tipo_movimentacao);

CREATE INDEX idx_ncm_produtos_codigo ON public.ncm_produtos USING btree (codigo_ncm);

CREATE INDEX idx_observacoes_os_os ON public.observacoes_os USING btree (ordem_servico_id);

CREATE INDEX idx_observacoes_os_tipo ON public.observacoes_os USING btree (tipo_observacao);

CREATE INDEX idx_observacoes_os_usuario ON public.observacoes_os USING btree (usuario_criacao_id);

CREATE INDEX idx_orcamentos_data_vencimento ON public.orcamentos USING btree (data_vencimento) WHERE ((status)::text = ANY ((ARRAY['ENVIADO'::character varying, 'RASCUNHO'::character varying])::text[]));

CREATE INDEX idx_orcamentos_numero ON public.orcamentos USING btree (numero_orcamento);

CREATE INDEX idx_orcamentos_os ON public.orcamentos USING btree (ordem_servico_id);

CREATE INDEX idx_orcamentos_os_status ON public.orcamentos USING btree (ordem_servico_id, status);

CREATE INDEX idx_orcamentos_responsavel ON public.orcamentos USING btree (responsavel_orcamento_id);

CREATE INDEX idx_orcamentos_status ON public.orcamentos USING btree (status);

CREATE INDEX idx_ordens_servico_cliente ON public.ordens_servico USING btree (cliente_id);

CREATE INDEX idx_ordens_servico_cliente_data ON public.ordens_servico USING btree (cliente_id, data_abertura DESC);

CREATE INDEX idx_ordens_servico_consultor ON public.ordens_servico USING btree (consultor_responsavel_id);

CREATE INDEX idx_ordens_servico_data_abertura ON public.ordens_servico USING btree (data_abertura);

CREATE INDEX idx_ordens_servico_data_promessa ON public.ordens_servico USING btree (data_promessa);

CREATE INDEX idx_ordens_servico_empresa ON public.ordens_servico USING btree (empresa_id);

CREATE INDEX idx_ordens_servico_empresa_data ON public.ordens_servico USING btree (empresa_id, data_abertura DESC);

CREATE INDEX idx_ordens_servico_empresa_status ON public.ordens_servico USING btree (empresa_id, status_id);

CREATE INDEX idx_ordens_servico_empresa_tipo ON public.ordens_servico USING btree (empresa_id, tipo_os);

CREATE INDEX idx_ordens_servico_mecanico ON public.ordens_servico USING btree (mecanico_responsavel_id);

CREATE INDEX idx_ordens_servico_problema_fts ON public.ordens_servico USING gin (to_tsvector('portuguese'::regconfig, COALESCE(problema_relatado, ''::text)));

CREATE INDEX idx_ordens_servico_status ON public.ordens_servico USING btree (status_id);

CREATE INDEX idx_ordens_servico_tipo ON public.ordens_servico USING btree (tipo_os);

CREATE INDEX idx_ordens_servico_veiculo ON public.ordens_servico USING btree (veiculo_id);

CREATE INDEX idx_ordens_servico_veiculo_data ON public.ordens_servico USING btree (veiculo_id, data_abertura DESC);

CREATE INDEX idx_ordens_servico_venda_status ON public.ordens_servico USING btree (empresa_id, tipo_os, situacao_venda, data_abertura DESC);

CREATE INDEX idx_os_checklist_items_feito ON public.os_checklist_items USING btree (feito);

CREATE INDEX idx_os_checklist_items_os ON public.os_checklist_items USING btree (ordem_servico_id);

CREATE INDEX idx_os_fotos_empresa ON public.os_fotos USING btree (empresa_id);

CREATE INDEX idx_os_fotos_os ON public.os_fotos USING btree (ordem_servico_id);

CREATE INDEX idx_parametros_relatorios_relatorio ON public.parametros_relatorios USING btree (relatorio_id);

CREATE INDEX idx_patio_ajustes_tempo_item ON public.patio_ajustes_tempo USING btree (empresa_id, item_os_servico_id, criado_em DESC);

CREATE INDEX idx_patio_alerta_eventos_alerta ON public.patio_alerta_eventos USING btree (empresa_id, alerta_id, criado_em DESC);

CREATE INDEX idx_patio_alertas_estado ON public.patio_alertas USING btree (empresa_id, estado, severidade, detectado_em DESC);

CREATE INDEX idx_patio_atividade_eventos_historico ON public.patio_atividade_eventos USING btree (empresa_id, atividade_id, data_cadastro DESC, id DESC);

CREATE INDEX idx_patio_atividade_midias ON public.patio_atividade_midias USING btree (empresa_id, atividade_id, data_cadastro, id);

CREATE INDEX idx_patio_atividade_observacoes_historico ON public.patio_atividade_observacoes USING btree (empresa_id, atividade_id, data_cadastro, id);

CREATE INDEX idx_patio_atividade_servicos_atividade ON public.patio_atividade_servicos USING btree (empresa_id, atividade_id, ordem_execucao, id);

CREATE INDEX idx_patio_atividades_empresa_diario ON public.patio_atividades USING btree (empresa_id, diario_id, situacao_id, data_entrada);

CREATE INDEX idx_patio_atividades_empresa_estado ON public.patio_atividades USING btree (empresa_id, estado, data_entrada DESC);

CREATE INDEX idx_patio_atividades_empresa_status ON public.patio_atividades USING btree (empresa_id, status_os_id, data_entrada DESC);

CREATE INDEX idx_patio_diarios_empresa_data ON public.patio_diarios USING btree (empresa_id, data_diario DESC, estado);

CREATE INDEX idx_patio_tempo_item ON public.tempos_execucao USING btree (empresa_id, item_os_servico_id);

CREATE INDEX idx_pedidos_fornecedor_empresa ON public.pedidos_fornecedor USING btree (empresa_id);

CREATE INDEX idx_pedidos_fornecedor_fornecedor ON public.pedidos_fornecedor USING btree (fornecedor_id);

CREATE INDEX idx_pedidos_transportadora_empresa ON public.pedidos_fornecedor USING btree (empresa_id, transportadora_id);

CREATE INDEX idx_perdas_data_ocorrencia ON public.perdas_estoque USING btree (data_ocorrencia);

CREATE INDEX idx_perdas_produto ON public.perdas_estoque USING btree (produto_id);

CREATE INDEX idx_perdas_tipo ON public.perdas_estoque USING btree (tipo_perda);

CREATE INDEX idx_perfis_usuario_empresa ON public.perfis_usuario USING btree (empresa_id);

CREATE INDEX idx_pesquisa_resposta_itens_resposta ON public.pesquisa_resposta_itens USING btree (resposta_id);

CREATE INDEX idx_pesquisa_respostas_empresa_cliente ON public.pesquisa_respostas USING btree (empresa_id, cliente_id);

CREATE INDEX idx_pesquisa_respostas_empresa_questionario ON public.pesquisa_respostas USING btree (empresa_id, questionario_id, data_cadastro DESC);

CREATE INDEX idx_precos_servico_empresa ON public.precos_servico_empresa USING btree (empresa_id, servico_id);

CREATE INDEX idx_produtos_empresa ON public.produtos USING btree (empresa_id);

CREATE INDEX idx_produtos_empresa_codigo_empresa ON public.produtos USING btree (empresa_id, codigo_empresa);

CREATE INDEX idx_produtos_empresa_tipo_nome ON public.produtos USING btree (empresa_id, tipo_produto, nome);

CREATE INDEX idx_promocoes_empresa ON public.promocoes USING btree (empresa_id);

CREATE INDEX idx_propostas_orcamento_cliente ON public.propostas_orcamento USING btree (empresa_id, cliente_id);

CREATE INDEX idx_propostas_orcamento_empresa_data ON public.propostas_orcamento USING btree (empresa_id, data_cadastro DESC);

CREATE INDEX idx_propostas_orcamento_status ON public.propostas_orcamento USING btree (empresa_id, status);

CREATE INDEX idx_propostas_orcamento_veiculo ON public.propostas_orcamento USING btree (empresa_id, veiculo_id);

CREATE INDEX idx_questionario_ativo ON public.questionario USING btree (sn_ativo);

CREATE INDEX idx_questionario_empresa ON public.questionario USING btree (empresa_id);

CREATE INDEX idx_questionario_empresa_status ON public.questionario USING btree (empresa_id, status_pesquisa);

CREATE INDEX idx_reclamacoes_abertas ON public.gar_reclamacoes_garantia USING btree (status) WHERE ((status)::text = ANY ((ARRAY['ABERTA'::character varying, 'EM_ANALISE'::character varying, 'EM_EXECUCAO'::character varying])::text[]));

CREATE INDEX idx_reclamacoes_data_abertura ON public.gar_reclamacoes_garantia USING btree (data_abertura);

CREATE INDEX idx_reclamacoes_garantia ON public.gar_reclamacoes_garantia USING btree (garantia_id);

CREATE INDEX idx_reclamacoes_numero ON public.gar_reclamacoes_garantia USING btree (numero_reclamacao);

CREATE INDEX idx_reclamacoes_prioridade ON public.gar_reclamacoes_garantia USING btree (prioridade);

CREATE INDEX idx_reclamacoes_status ON public.gar_reclamacoes_garantia USING btree (status);

CREATE INDEX idx_reclamacoes_tecnico ON public.gar_reclamacoes_garantia USING btree (tecnico_responsavel_id);

CREATE INDEX idx_recomendacoes_cliente_empresa ON public.recomendacoes_cliente USING btree (empresa_id);

CREATE INDEX idx_recuperacao_email_periodo ON public.recuperacao_senha_tentativas USING btree (email_hash, criado_em);

CREATE INDEX idx_recuperacao_ip_periodo ON public.recuperacao_senha_tentativas USING btree (ip_hash, criado_em);

CREATE INDEX idx_relatorios_salvos_categoria ON public.relatorios_salvos USING btree (categoria);

CREATE INDEX idx_relatorios_salvos_empresa ON public.relatorios_salvos USING btree (empresa_id);

CREATE INDEX idx_relatorios_salvos_tipo ON public.relatorios_salvos USING btree (tipo_relatorio);

CREATE INDEX idx_reservas_documento ON public.reservas_estoque USING btree (documento_tipo, documento_id);

CREATE INDEX idx_reservas_produto ON public.reservas_estoque USING btree (produto_id);

CREATE INDEX idx_reservas_status ON public.reservas_estoque USING btree (status);

CREATE INDEX idx_reservas_tipo ON public.reservas_estoque USING btree (tipo_reserva);

CREATE INDEX idx_resolucoes_funcionario ON public.gar_resolucoes_garantia USING btree (funcionario_executor_id);

CREATE INDEX idx_resolucoes_nova_garantia ON public.gar_resolucoes_garantia USING btree (nova_garantia_id);

CREATE INDEX idx_resolucoes_qualidade ON public.gar_resolucoes_garantia USING btree (qualidade_resolucao);

CREATE INDEX idx_resolucoes_reclamacao ON public.gar_resolucoes_garantia USING btree (reclamacao_id);

CREATE INDEX idx_resolucoes_tipo ON public.gar_resolucoes_garantia USING btree (tipo_resolucao);

CREATE INDEX idx_rh_epi_entregas_epi ON public.rh_epi_entregas USING btree (empresa_id, epi_id);

CREATE INDEX idx_rh_epi_entregas_func ON public.rh_epi_entregas USING btree (empresa_id, funcionario_id, data_entrega DESC);

CREATE INDEX idx_rh_epis_empresa_ativo ON public.rh_epis USING btree (empresa_id, ativo);

CREATE INDEX idx_rh_regras_com_empresa ON public.rh_regras_comissao USING btree (empresa_id);

CREATE INDEX idx_rh_regras_com_funcionario ON public.rh_regras_comissao USING btree (funcionario_id);

CREATE INDEX idx_seguradoras_empresa_ativo ON public.seguradoras USING btree (empresa_id, ativo);

CREATE INDEX idx_seguradoras_empresa_estado_cidade ON public.seguradoras USING btree (empresa_id, estado, cidade);

CREATE INDEX idx_seguradoras_empresa_razao_social ON public.seguradoras USING btree (empresa_id, lower((razao_social)::text));

CREATE INDEX idx_seguradoras_os_seguradora ON public.seguradoras_os USING btree (empresa_id, seguradora_id);

CREATE INDEX idx_servicos_empresa ON public.servicos USING btree (empresa_id);

CREATE INDEX idx_servicos_empresa_area_ativo ON public.servicos USING btree (empresa_id, area_id, ativo);

CREATE INDEX idx_sessoes_refresh ON public.sessoes_usuario USING hash (refresh_token);

CREATE INDEX idx_sessoes_token ON public.sessoes_usuario USING hash (token_sessao);

CREATE INDEX idx_sessoes_usuario ON public.sessoes_usuario USING btree (usuario_id);

CREATE INDEX idx_sessoes_usuario_empresa ON public.sessoes_usuario USING btree (empresa_id);

CREATE INDEX idx_setores_empresa_empresa ON public.setores_empresa USING btree (empresa_id);

CREATE INDEX idx_sincronizacoes_integracao ON public.sincronizacoes USING btree (integracao_id);

CREATE INDEX idx_sincronizacoes_status ON public.sincronizacoes USING btree (status);

CREATE INDEX idx_situacao_empresa ON public.situacao USING btree (empresa_id);

CREATE INDEX idx_sped_fiscal_empresa ON public.sped_fiscal USING btree (empresa_id);

CREATE INDEX idx_sped_fiscal_periodo ON public.sped_fiscal USING btree (periodo_referencia);

CREATE INDEX idx_status_os_ativo ON public.status_os USING btree (ativo);

CREATE INDEX idx_status_os_codigo ON public.status_os USING btree (codigo);

CREATE INDEX idx_status_os_empresa ON public.status_os USING btree (empresa_id);

CREATE INDEX idx_status_os_ordem ON public.status_os USING btree (ordem_exibicao);

CREATE INDEX idx_subareas_empresa_area ON public.subareas_oficina USING btree (empresa_id, area_id);

CREATE INDEX idx_subgrupos_pecas_empresa_grupo ON public.subgrupos_pecas USING btree (empresa_id, grupo_id);

CREATE INDEX idx_tabelas_precos_empresa ON public.tabelas_precos USING btree (empresa_id);

CREATE INDEX idx_tags_itens_os_empresa ON public.tags_itens_ordem_servico_empresa USING btree (empresa_id);

CREATE INDEX idx_tempos_execucao_funcionario ON public.tempos_execucao USING btree (funcionario_id);

CREATE INDEX idx_tempos_execucao_os ON public.tempos_execucao USING btree (ordem_servico_id);

CREATE INDEX idx_tempos_execucao_tipo ON public.tempos_execucao USING btree (tipo_tempo);

CREATE INDEX idx_tentativas_login_email ON public.tentativas_login USING btree (email);

CREATE INDEX idx_tentativas_login_empresa ON public.tentativas_login USING btree (empresa_id);

CREATE INDEX idx_tentativas_login_ip ON public.tentativas_login USING btree (ip_address);

CREATE INDEX idx_tipos_garantia_ativo ON public.gar_tipos_garantia USING btree (ativo);

CREATE INDEX idx_tipos_garantia_padrao_produtos ON public.gar_tipos_garantia USING btree (padrao_produtos) WHERE (padrao_produtos = true);

CREATE INDEX idx_tipos_garantia_padrao_servicos ON public.gar_tipos_garantia USING btree (padrao_servicos) WHERE (padrao_servicos = true);

CREATE INDEX idx_tokens_api_empresa ON public.tokens_api USING btree (empresa_id);

CREATE INDEX idx_tokens_api_integracao ON public.tokens_api USING btree (integracao_id);

CREATE INDEX idx_tokens_recuperacao_senha_token ON public.tokens_recuperacao_senha USING btree (token);

CREATE INDEX idx_treinamentos_empresa ON public.treinamentos USING btree (empresa_id);

CREATE INDEX idx_treinamentos_instrutor ON public.treinamentos USING btree (instrutor_interno_id);

CREATE INDEX idx_treinamentos_periodo ON public.treinamentos USING btree (data_inicio, data_fim);

CREATE INDEX idx_treinamentos_status ON public.treinamentos USING btree (status);

CREATE INDEX idx_treinamentos_tipo ON public.treinamentos USING btree (tipo_treinamento);

CREATE INDEX idx_trial_aceites_empresa ON public.trial_aceites_legais USING btree (empresa_id);

CREATE INDEX idx_trial_tentativas_email_tempo ON public.trial_cadastro_tentativas USING btree (email_hash, criado_em);

CREATE INDEX idx_trial_tentativas_ip_tempo ON public.trial_cadastro_tentativas USING btree (ip_hash, criado_em);

CREATE INDEX idx_tributos_reforma_item_compra_atualizado ON public.tributos_reforma_item_compra USING btree (atualizado_em);

CREATE INDEX idx_unidades_medida_empresa_id ON public.unidades_medida USING btree (empresa_id);

CREATE INDEX idx_usuarios_email ON public.usuarios USING btree (email);

CREATE INDEX idx_usuarios_empresa ON public.usuarios USING btree (empresa_id);

CREATE INDEX idx_usuarios_empresa_grupo ON public.usuarios USING btree (empresa_id, grupo_id);

CREATE INDEX idx_veiculos_empresa ON public.veiculos USING btree (empresa_id);

CREATE INDEX idx_videos_servicos_diagnostico ON public.videos_servicos USING btree (diagnostico_id);

CREATE INDEX idx_videos_servicos_os ON public.videos_servicos USING btree (ordem_servico_id);

CREATE INDEX idx_webhooks_empresa ON public.webhooks USING btree (empresa_id);

CREATE INDEX idx_workflow_os_ativo ON public.workflow_os USING btree (ativo);

CREATE INDEX idx_workflow_os_empresa ON public.workflow_os USING btree (empresa_id);

CREATE INDEX ix_informativos_destinatarios_empresa_usuario ON public.informativos_destinatarios USING btree (empresa_id, usuario_id);

CREATE INDEX ix_informativos_empresa_criador ON public.informativos USING btree (empresa_id, criador_id);

CREATE INDEX ix_informativos_empresa_data ON public.informativos USING btree (empresa_id, data_informativo DESC);

CREATE UNIQUE INDEX uk_cargos_empresa_codigo_ci ON public.cargos USING btree (empresa_id, lower((codigo_cbo)::text)) WHERE ((codigo_cbo IS NOT NULL) AND (TRIM(BOTH FROM codigo_cbo) <> ''::text));

CREATE UNIQUE INDEX uk_cargos_empresa_nome_ci ON public.cargos USING btree (empresa_id, lower((nome)::text));

CREATE UNIQUE INDEX uk_contato_principal_por_funcionario ON public.rh_funcionario_contatos USING btree (empresa_id, funcionario_id) WHERE principal;

CREATE UNIQUE INDEX uk_departamentos_contabio_empresa_codigo_ci ON public.departamentos_contabio USING btree (empresa_id, lower((codigo)::text));

CREATE UNIQUE INDEX uk_departamentos_contabio_empresa_nome_ci ON public.departamentos_contabio USING btree (empresa_id, lower((descricao)::text));

CREATE UNIQUE INDEX uk_empresa_cnpj ON public.empresa USING btree (cnpj);

CREATE UNIQUE INDEX uk_fin_fluxo_caixa_estorno_origem ON public.fin_fluxo_caixa USING btree (estorno_de_id) WHERE (estorno_de_id IS NOT NULL);

CREATE UNIQUE INDEX uk_rh_epis_empresa_nome_ca_ativo ON public.rh_epis USING btree (empresa_id, lower((nome)::text), COALESCE(lower((numero_ca)::text), ''::text)) WHERE (ativo = true);

CREATE UNIQUE INDEX uk_servicos_empresa_codigo_ci ON public.servicos USING btree (empresa_id, lower((codigo)::text)) WHERE ((codigo IS NOT NULL) AND (TRIM(BOTH FROM codigo) <> ''::text));

CREATE UNIQUE INDEX uq_acessorio_nome_ativo ON public.acessorios_veiculo USING btree (empresa_id, lower(TRIM(BOTH FROM descricao))) WHERE ativo;

CREATE UNIQUE INDEX uq_enderecos_clientes_principal ON public.enderecos_clientes USING btree (empresa_id, cliente_id) WHERE (principal = true);

CREATE UNIQUE INDEX uq_fabricantes_pecas_descricao ON public.fabricantes_pecas USING btree (empresa_id, lower(TRIM(BOTH FROM descricao)));

CREATE UNIQUE INDEX uq_grupos_pecas_descricao ON public.grupos_pecas USING btree (empresa_id, lower(TRIM(BOTH FROM descricao)));

CREATE UNIQUE INDEX uq_patio_situacao_padrao_empresa ON public.patio_situacoes USING btree (empresa_id) WHERE ((padrao = true) AND (ativo = true));

CREATE UNIQUE INDEX uq_patio_tecnico_em_execucao ON public.tempos_execucao USING btree (empresa_id, funcionario_id) WHERE ((estado)::text = 'EM_EXECUCAO'::text);

CREATE UNIQUE INDEX uq_patio_tempo_ativo ON public.tempos_execucao USING btree (empresa_id, item_os_servico_id, funcionario_id) WHERE ((estado)::text = ANY ((ARRAY['EM_EXECUCAO'::character varying, 'PAUSADO'::character varying])::text[]));

CREATE UNIQUE INDEX uq_subarea_nome_ativa ON public.subareas_oficina USING btree (empresa_id, area_id, lower(TRIM(BOTH FROM descricao))) WHERE ativo;

CREATE UNIQUE INDEX uq_subgrupos_pecas_descricao ON public.subgrupos_pecas USING btree (empresa_id, grupo_id, lower(TRIM(BOTH FROM descricao)));

CREATE UNIQUE INDEX uq_veiculos_id_empresa ON public.veiculos USING btree (id, empresa_id);

CREATE UNIQUE INDEX ux_categorias_cliente_empresa_descricao ON public.categorias_cliente USING btree (empresa_id, lower((descricao)::text));

CREATE UNIQUE INDEX ux_contato_principal_fornecedor ON public.contatos_fornecedor USING btree (empresa_id, fornecedor_id) WHERE (contato_principal AND ativo);

CREATE UNIQUE INDEX ux_contatos_clientes_principal_true ON public.contatos_clientes USING btree (cliente_id) WHERE (principal = true);

CREATE UNIQUE INDEX ux_etiquetas_financeiras_empresa_descricao ON public.etiquetas_financeiras USING btree (empresa_id, lower((descricao)::text));

CREATE UNIQUE INDEX ux_etiquetas_ordem_servico_empresa_descricao ON public.etiquetas_ordem_servico USING btree (empresa_id, lower((descricao)::text));

CREATE UNIQUE INDEX ux_etiquetas_venda_direta_empresa_descricao ON public.etiquetas_venda_direta USING btree (empresa_id, lower((descricao)::text));

CREATE UNIQUE INDEX ux_fornecedores_empresa_cnpj_normalizado ON public.fornecedores USING btree (empresa_id, upper(regexp_replace((cnpj)::text, '[^a-zA-Z0-9]'::text, ''::text, 'g'::text))) WHERE ((cnpj IS NOT NULL) AND (btrim((cnpj)::text) <> ''::text));

CREATE UNIQUE INDEX ux_fornecedores_empresa_cpf_normalizado ON public.fornecedores USING btree (empresa_id, regexp_replace((cpf)::text, '[^0-9]'::text, ''::text, 'g'::text)) WHERE ((cpf IS NOT NULL) AND (btrim((cpf)::text) <> ''::text));

CREATE UNIQUE INDEX ux_fornecedores_id_empresa ON public.fornecedores USING btree (id, empresa_id);

CREATE UNIQUE INDEX ux_lancamentos_compra_chave_nfe_empresa ON public.lancamentos_compra USING btree (empresa_id, chave_nfe) WHERE (chave_nfe IS NOT NULL);

CREATE UNIQUE INDEX ux_nfe_interna_numero_serie_empresa ON public.nfe_interna USING btree (empresa_id, numero, serie);

CREATE UNIQUE INDEX ux_pedidos_id_empresa ON public.pedidos_fornecedor USING btree (id, empresa_id);

CREATE UNIQUE INDEX ux_recomendacoes_cliente_empresa_descricao ON public.recomendacoes_cliente USING btree (empresa_id, lower((descricao)::text));

CREATE UNIQUE INDEX ux_seguradoras_empresa_cnpj ON public.seguradoras USING btree (empresa_id, upper(regexp_replace((cnpj)::text, '[^A-Za-z0-9]'::text, ''::text, 'g'::text))) WHERE ((cnpj IS NOT NULL) AND (btrim((cnpj)::text) <> ''::text));

CREATE UNIQUE INDEX ux_tags_itens_os_empresa_descricao ON public.tags_itens_ordem_servico_empresa USING btree (empresa_id, lower((descricao)::text));

CREATE UNIQUE INDEX ux_usuarios_empresa_id_informativos ON public.usuarios USING btree (empresa_id, id);

CREATE TRIGGER trg_cliente_set_data_cadastro BEFORE INSERT ON public.cliente FOR EACH ROW EXECUTE FUNCTION public.fn_cliente_set_data_cadastro();

ALTER TABLE ONLY public.acessorios_veiculo
    ADD CONSTRAINT acessorios_veiculo_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.agd_reservas_recursos_os
    ADD CONSTRAINT agd_reservas_recursos_os_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.agd_reservas_recursos_os
    ADD CONSTRAINT agd_reservas_recursos_os_ordem_servico_id_fkey FOREIGN KEY (ordem_servico_id) REFERENCES public.ordens_servico(id);

ALTER TABLE ONLY public.agd_reservas_recursos_os
    ADD CONSTRAINT agd_reservas_recursos_os_recurso_id_fkey FOREIGN KEY (recurso_id) REFERENCES public.agd_recursos_agenda(id);

ALTER TABLE ONLY public.aliquotas_fcp_empresa
    ADD CONSTRAINT aliquotas_fcp_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.aliquotas_fcp_empresa
    ADD CONSTRAINT aliquotas_fcp_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.aplicacoes_servico_modelo
    ADD CONSTRAINT aplicacoes_servico_modelo_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.aplicacoes_servico_modelo
    ADD CONSTRAINT aplicacoes_servico_modelo_marca_id_fkey FOREIGN KEY (marca_id) REFERENCES public.marcas_veiculos(id);

ALTER TABLE ONLY public.aplicacoes_servico_modelo
    ADD CONSTRAINT aplicacoes_servico_modelo_modelo_id_fkey FOREIGN KEY (modelo_id) REFERENCES public.modelos_veiculos(id);

ALTER TABLE ONLY public.aplicacoes_servico_modelo
    ADD CONSTRAINT aplicacoes_servico_modelo_servico_id_fkey FOREIGN KEY (servico_id) REFERENCES public.servicos(id);

ALTER TABLE ONLY public.autorizacoes_fiscais_empresa
    ADD CONSTRAINT autorizacoes_fiscais_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.categorias_cliente
    ADD CONSTRAINT categorias_cliente_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.categorias_cliente
    ADD CONSTRAINT categorias_cliente_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.configuracoes_agendamento_empresa
    ADD CONSTRAINT configuracoes_agendamento_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.configuracoes_agendamento_empresa
    ADD CONSTRAINT configuracoes_agendamento_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.configuracoes_agendamento_indisponibilidades
    ADD CONSTRAINT configuracoes_agendamento_indisponibilidades_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.configuracoes_atendimento_empresa
    ADD CONSTRAINT configuracoes_atendimento_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.configuracoes_atendimento_empresa
    ADD CONSTRAINT configuracoes_atendimento_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.configuracoes_boleto_contas_bancarias
    ADD CONSTRAINT configuracoes_boleto_contas_bancarias_conta_bancaria_id_fkey FOREIGN KEY (conta_bancaria_id) REFERENCES public.contas_bancarias(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.configuracoes_boleto_contas_bancarias
    ADD CONSTRAINT configuracoes_boleto_contas_bancarias_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.configuracoes_boleto_mensagens
    ADD CONSTRAINT configuracoes_boleto_mensagens_configuracao_boleto_id_fkey FOREIGN KEY (configuracao_boleto_id) REFERENCES public.configuracoes_boleto_contas_bancarias(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.configuracoes_comerciais_empresa
    ADD CONSTRAINT configuracoes_comerciais_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.configuracoes_comerciais_empresa
    ADD CONSTRAINT configuracoes_comerciais_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.configuracoes_composicao_produto_empresa
    ADD CONSTRAINT configuracoes_composicao_produto_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.configuracoes_composicao_produto_empresa
    ADD CONSTRAINT configuracoes_composicao_produto_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.configuracoes_compras_empresa
    ADD CONSTRAINT configuracoes_compras_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.configuracoes_compras_empresa
    ADD CONSTRAINT configuracoes_compras_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.configuracoes_conectores_empresa
    ADD CONSTRAINT configuracoes_conectores_empresa_area_eletrica_id_fkey FOREIGN KEY (area_eletrica_id) REFERENCES public.departamentos_contabio(id);

ALTER TABLE ONLY public.configuracoes_conectores_empresa
    ADD CONSTRAINT configuracoes_conectores_empresa_area_funilaria_id_fkey FOREIGN KEY (area_funilaria_id) REFERENCES public.departamentos_contabio(id);

ALTER TABLE ONLY public.configuracoes_conectores_empresa
    ADD CONSTRAINT configuracoes_conectores_empresa_area_mecanica_id_fkey FOREIGN KEY (area_mecanica_id) REFERENCES public.departamentos_contabio(id);

ALTER TABLE ONLY public.configuracoes_conectores_empresa
    ADD CONSTRAINT configuracoes_conectores_empresa_area_tapecaria_id_fkey FOREIGN KEY (area_tapecaria_id) REFERENCES public.departamentos_contabio(id);

ALTER TABLE ONLY public.configuracoes_conectores_empresa
    ADD CONSTRAINT configuracoes_conectores_empresa_area_vidracaria_id_fkey FOREIGN KEY (area_vidracaria_id) REFERENCES public.departamentos_contabio(id);

ALTER TABLE ONLY public.configuracoes_conectores_empresa
    ADD CONSTRAINT configuracoes_conectores_empresa_configurada_por_fkey FOREIGN KEY (configurada_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.configuracoes_conectores_empresa
    ADD CONSTRAINT configuracoes_conectores_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.configuracoes_custo_lucro_produto_empresa
    ADD CONSTRAINT configuracoes_custo_lucro_produto_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.configuracoes_custo_lucro_produto_empresa
    ADD CONSTRAINT configuracoes_custo_lucro_produto_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.configuracoes_estoque_financeiro_empresa
    ADD CONSTRAINT configuracoes_estoque_financeiro_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.configuracoes_estoque_financeiro_empresa
    ADD CONSTRAINT configuracoes_estoque_financeiro_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.configuracoes_feriados_locais_empresa
    ADD CONSTRAINT configuracoes_feriados_locais_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.configuracoes_feriados_locais_empresa
    ADD CONSTRAINT configuracoes_feriados_locais_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.configuracoes_feriados_locais_itens
    ADD CONSTRAINT configuracoes_feriados_locais_itens_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.configuracoes_financeiras_empresa
    ADD CONSTRAINT configuracoes_financeiras_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.configuracoes_financeiras_empresa
    ADD CONSTRAINT configuracoes_financeiras_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.configuracoes_fiscais_gerais_empresa
    ADD CONSTRAINT configuracoes_fiscais_gerais_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.configuracoes_fiscais_gerais_empresa
    ADD CONSTRAINT configuracoes_fiscais_gerais_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.configuracoes_gestao_patio_empresa
    ADD CONSTRAINT configuracoes_gestao_patio_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.configuracoes_gestao_patio_empresa
    ADD CONSTRAINT configuracoes_gestao_patio_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.configuracoes_integracoes_empresa
    ADD CONSTRAINT configuracoes_integracoes_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.configuracoes_integracoes_empresa
    ADD CONSTRAINT configuracoes_integracoes_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.configuracoes_nfce_empresa
    ADD CONSTRAINT configuracoes_nfce_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.configuracoes_nfce_empresa
    ADD CONSTRAINT configuracoes_nfce_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.configuracoes_nfe_empresa
    ADD CONSTRAINT configuracoes_nfe_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.configuracoes_nfe_empresa
    ADD CONSTRAINT configuracoes_nfe_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.configuracoes_nfse_empresa
    ADD CONSTRAINT configuracoes_nfse_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.configuracoes_nfse_empresa
    ADD CONSTRAINT configuracoes_nfse_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.configuracoes_sintegra_empresa
    ADD CONSTRAINT configuracoes_sintegra_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.configuracoes_sintegra_empresa
    ADD CONSTRAINT configuracoes_sintegra_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.configuracoes_smtp_empresa
    ADD CONSTRAINT configuracoes_smtp_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.configuracoes_smtp_empresa
    ADD CONSTRAINT configuracoes_smtp_empresa_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.configuracoes_smtp_empresa
    ADD CONSTRAINT configuracoes_smtp_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.configuracoes_smtp_usuario
    ADD CONSTRAINT configuracoes_smtp_usuario_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.configuracoes_smtp_usuario
    ADD CONSTRAINT configuracoes_smtp_usuario_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.configuracoes_sped_empresa
    ADD CONSTRAINT configuracoes_sped_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.configuracoes_sped_empresa
    ADD CONSTRAINT configuracoes_sped_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.contas_bancarias
    ADD CONSTRAINT contas_bancarias_cedente_id_fkey FOREIGN KEY (cedente_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.contas_bancarias_contatos
    ADD CONSTRAINT contas_bancarias_contatos_conta_bancaria_id_fkey FOREIGN KEY (conta_bancaria_id) REFERENCES public.contas_bancarias(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.contas_bancarias_contatos
    ADD CONSTRAINT contas_bancarias_contatos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.contatos_empresa
    ADD CONSTRAINT contatos_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.contatos_fiscais_empresa
    ADD CONSTRAINT contatos_fiscais_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.contatos_fornecedor
    ADD CONSTRAINT contatos_fornecedor_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.contatos_fornecedor
    ADD CONSTRAINT contatos_fornecedor_fornecedor_id_fkey FOREIGN KEY (fornecedor_id) REFERENCES public.fornecedores(id);

ALTER TABLE ONLY public.cotacao_item_fornecedores
    ADD CONSTRAINT cotacao_item_fornecedores_fornecedor_id_fkey FOREIGN KEY (fornecedor_id) REFERENCES public.fornecedores(id);

ALTER TABLE ONLY public.cotacao_item_fornecedores
    ADD CONSTRAINT cotacao_item_fornecedores_item_cotacao_id_fkey FOREIGN KEY (item_cotacao_id) REFERENCES public.itens_cotacao(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.cotacoes
    ADD CONSTRAINT cotacoes_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.cotacoes
    ADD CONSTRAINT cotacoes_funcionario_id_fkey FOREIGN KEY (funcionario_id) REFERENCES public.funcionarios(id);

ALTER TABLE ONLY public.credenciais_fiscais_empresa
    ADD CONSTRAINT credenciais_fiscais_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.credenciais_fiscais_empresa
    ADD CONSTRAINT credenciais_fiscais_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.creditos_fornecedor
    ADD CONSTRAINT creditos_fornecedor_conta_id_fkey FOREIGN KEY (conta_id) REFERENCES public.fin_plano_contas(id);

ALTER TABLE ONLY public.creditos_fornecedor
    ADD CONSTRAINT creditos_fornecedor_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.creditos_fornecedor
    ADD CONSTRAINT creditos_fornecedor_fornecedor_id_fkey FOREIGN KEY (fornecedor_id) REFERENCES public.fornecedores(id);

ALTER TABLE ONLY public.creditos_fornecedor
    ADD CONSTRAINT creditos_fornecedor_pedido_id_fkey FOREIGN KEY (pedido_id) REFERENCES public.pedidos_fornecedor(id);

ALTER TABLE ONLY public.dashboard_componentes_usuario
    ADD CONSTRAINT dashboard_componentes_usuario_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.dashboard_componentes_usuario
    ADD CONSTRAINT dashboard_componentes_usuario_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.documentos_clientes
    ADD CONSTRAINT documentos_clientes_cliente_id_fkey FOREIGN KEY (cliente_id) REFERENCES public.cliente(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.documentos_clientes
    ADD CONSTRAINT documentos_clientes_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.entregas_materiais
    ADD CONSTRAINT entregas_materiais_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.entregas_materiais
    ADD CONSTRAINT entregas_materiais_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.etiquetas_financeiras
    ADD CONSTRAINT etiquetas_financeiras_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.etiquetas_financeiras
    ADD CONSTRAINT etiquetas_financeiras_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.etiquetas_ordem_servico
    ADD CONSTRAINT etiquetas_ordem_servico_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.etiquetas_ordem_servico
    ADD CONSTRAINT etiquetas_ordem_servico_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.etiquetas_venda_direta
    ADD CONSTRAINT etiquetas_venda_direta_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.etiquetas_venda_direta
    ADD CONSTRAINT etiquetas_venda_direta_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.fabricantes_pecas
    ADD CONSTRAINT fabricantes_pecas_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.fin_boletos_arquivos
    ADD CONSTRAINT fin_boletos_arquivos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.fin_boletos_bancarios
    ADD CONSTRAINT fin_boletos_bancarios_conta_bancaria_id_fkey FOREIGN KEY (conta_bancaria_id) REFERENCES public.contas_bancarias(id);

ALTER TABLE ONLY public.fin_boletos_bancarios
    ADD CONSTRAINT fin_boletos_bancarios_conta_receber_id_fkey FOREIGN KEY (conta_receber_id) REFERENCES public.fin_contas_receber(id);

ALTER TABLE ONLY public.fin_boletos_bancarios
    ADD CONSTRAINT fin_boletos_bancarios_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.fin_comissao_conta_pagar
    ADD CONSTRAINT fin_comissao_conta_pagar_comissao_id_fkey FOREIGN KEY (comissao_id) REFERENCES public.fin_comissoes_funcionarios(id);

ALTER TABLE ONLY public.fin_comissao_conta_pagar
    ADD CONSTRAINT fin_comissao_conta_pagar_conta_pagar_id_fkey FOREIGN KEY (conta_pagar_id) REFERENCES public.fin_contas_pagar(id);

ALTER TABLE ONLY public.fin_comissao_conta_pagar
    ADD CONSTRAINT fin_comissao_conta_pagar_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.fin_condicao_pagamento_parcelas
    ADD CONSTRAINT fin_condicao_pagamento_parcelas_condicao_pagamento_id_fkey FOREIGN KEY (condicao_pagamento_id) REFERENCES public.fin_condicoes_pagamento(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.fin_contas_receber_observacoes
    ADD CONSTRAINT fin_contas_receber_observacoes_conta_receber_id_fkey FOREIGN KEY (conta_receber_id) REFERENCES public.fin_contas_receber(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.fin_dre_planos_desconsiderados
    ADD CONSTRAINT fin_dre_planos_desconsiderados_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.fin_dre_planos_desconsiderados
    ADD CONSTRAINT fin_dre_planos_desconsiderados_plano_contas_id_fkey FOREIGN KEY (plano_contas_id) REFERENCES public.fin_plano_contas(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.fin_previsoes_pagamento
    ADD CONSTRAINT fin_previsoes_pagamento_centro_custo_id_fkey FOREIGN KEY (centro_custo_id) REFERENCES public.departamentos_contabio(id);

ALTER TABLE ONLY public.fin_previsoes_pagamento
    ADD CONSTRAINT fin_previsoes_pagamento_conta_bancaria_id_fkey FOREIGN KEY (conta_bancaria_id) REFERENCES public.contas_bancarias(id);

ALTER TABLE ONLY public.fin_previsoes_pagamento
    ADD CONSTRAINT fin_previsoes_pagamento_plano_contas_id_fkey FOREIGN KEY (plano_contas_id) REFERENCES public.fin_plano_contas(id);

ALTER TABLE ONLY public.fin_previsoes_pagamento
    ADD CONSTRAINT fin_previsoes_pagamento_tipo_documento_id_fkey FOREIGN KEY (tipo_documento_id) REFERENCES public.fin_tipos_documento(id);

ALTER TABLE ONLY public.fin_tipo_documento_parcelas
    ADD CONSTRAINT fin_tipo_documento_parcelas_tipo_documento_id_fkey FOREIGN KEY (tipo_documento_id) REFERENCES public.fin_tipos_documento(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.fin_tipos_documento
    ADD CONSTRAINT fin_tipos_documento_condicao_pagamento_fiscal_id_fkey FOREIGN KEY (condicao_pagamento_fiscal_id) REFERENCES public.fin_condicoes_pagamento(id);

ALTER TABLE ONLY public.fin_tipos_documento
    ADD CONSTRAINT fin_tipos_documento_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.financeiro_lancamento_compra
    ADD CONSTRAINT financeiro_lancamento_compra_centro_custo_id_fkey FOREIGN KEY (centro_custo_id) REFERENCES public.fin_centros_custo(id);

ALTER TABLE ONLY public.financeiro_lancamento_compra
    ADD CONSTRAINT financeiro_lancamento_compra_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.financeiro_lancamento_compra
    ADD CONSTRAINT financeiro_lancamento_compra_lancamento_id_fkey FOREIGN KEY (lancamento_id) REFERENCES public.lancamentos_compra(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.financeiro_lancamento_compra
    ADD CONSTRAINT financeiro_lancamento_compra_plano_contas_id_fkey FOREIGN KEY (plano_contas_id) REFERENCES public.fin_plano_contas(id);

ALTER TABLE ONLY public.agd_agendamentos
    ADD CONSTRAINT fk_agd_agendamentos_tipo FOREIGN KEY (tipo_agendamento_id) REFERENCES public.agd_tipos_agendamento(id);

ALTER TABLE ONLY public.agd_lembretes_agendamento
    ADD CONSTRAINT fk_agd_lembretes_agendamento FOREIGN KEY (agendamento_id) REFERENCES public.agd_agendamentos(id);

ALTER TABLE ONLY public.agd_lista_espera
    ADD CONSTRAINT fk_agd_lista_espera_agendamento FOREIGN KEY (agendamento_gerado_id) REFERENCES public.agd_agendamentos(id);

ALTER TABLE ONLY public.agd_lista_espera
    ADD CONSTRAINT fk_agd_lista_espera_tipo FOREIGN KEY (tipo_agendamento_id) REFERENCES public.agd_tipos_agendamento(id);

ALTER TABLE ONLY public.agd_no_shows
    ADD CONSTRAINT fk_agd_no_shows_agendamento FOREIGN KEY (agendamento_id) REFERENCES public.agd_agendamentos(id);

ALTER TABLE ONLY public.agd_no_shows
    ADD CONSTRAINT fk_agd_no_shows_novo_agendamento FOREIGN KEY (novo_agendamento_id) REFERENCES public.agd_agendamentos(id);

ALTER TABLE ONLY public.agd_reagendamentos
    ADD CONSTRAINT fk_agd_reagendamentos_novo FOREIGN KEY (agendamento_novo_id) REFERENCES public.agd_agendamentos(id);

ALTER TABLE ONLY public.agd_reagendamentos
    ADD CONSTRAINT fk_agd_reagendamentos_original FOREIGN KEY (agendamento_original_id) REFERENCES public.agd_agendamentos(id);

ALTER TABLE ONLY public.alertas_estoque
    ADD CONSTRAINT fk_alerta_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.alertas_estoque
    ADD CONSTRAINT fk_alerta_produto FOREIGN KEY (produto_id) REFERENCES public.produtos(id);

ALTER TABLE ONLY public.aliquotas_impostos
    ADD CONSTRAINT fk_aliquotas_impostos_regime FOREIGN KEY (regime_tributario_id) REFERENCES public.regimes_tributarios(id);

ALTER TABLE ONLY public.anexos_os
    ADD CONSTRAINT fk_anexos_os_os FOREIGN KEY (ordem_servico_id) REFERENCES public.ordens_servico(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.anos_modelo
    ADD CONSTRAINT fk_anos_modelo_modelo FOREIGN KEY (modelo_id) REFERENCES public.modelos_veiculos(id);

ALTER TABLE ONLY public.aprovacoes_cliente
    ADD CONSTRAINT fk_aprovacoes_cliente_orcamento FOREIGN KEY (orcamento_id) REFERENCES public.orcamentos(id);

ALTER TABLE ONLY public.aprovacoes_cliente
    ADD CONSTRAINT fk_aprovacoes_cliente_os FOREIGN KEY (ordem_servico_id) REFERENCES public.ordens_servico(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.assinaturas_empresas
    ADD CONSTRAINT fk_assinatura_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.assinaturas_empresas
    ADD CONSTRAINT fk_assinatura_plano FOREIGN KEY (plano_id) REFERENCES public.planos_assinatura(id);

ALTER TABLE ONLY public.avaliacoes_funcionarios
    ADD CONSTRAINT fk_avaliacoes_avaliador FOREIGN KEY (avaliador_id) REFERENCES public.funcionarios(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.avaliacoes_funcionarios
    ADD CONSTRAINT fk_avaliacoes_funcionario FOREIGN KEY (funcionario_id) REFERENCES public.funcionarios(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.avaliacoes_servico
    ADD CONSTRAINT fk_avaliacoes_servico_os FOREIGN KEY (ordem_servico_id) REFERENCES public.ordens_servico(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.backups
    ADD CONSTRAINT fk_backups_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.cargos
    ADD CONSTRAINT fk_cargos_area FOREIGN KEY (area_id) REFERENCES public.departamentos_contabio(id);

ALTER TABLE ONLY public.cargos
    ADD CONSTRAINT fk_cargos_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.cargos
    ADD CONSTRAINT fk_cargos_superior FOREIGN KEY (cargo_superior_id) REFERENCES public.cargos(id);

ALTER TABLE ONLY public.categorias_produtos
    ADD CONSTRAINT fk_categoria_produto_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.certificacoes
    ADD CONSTRAINT fk_certificacoes_funcionario FOREIGN KEY (funcionario_id) REFERENCES public.funcionarios(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.certificados_digitais
    ADD CONSTRAINT fk_certificados_digitais_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.checklist
    ADD CONSTRAINT fk_checklist_empresa FOREIGN KEY (id_empresa) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.checklist_entrega
    ADD CONSTRAINT fk_checklist_entrega_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.checklist_recepcao
    ADD CONSTRAINT fk_checklist_recepcao_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.cliente
    ADD CONSTRAINT fk_cliente_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.com_alertas_automaticos
    ADD CONSTRAINT fk_com_alertas_template FOREIGN KEY (template_notificacao_id) REFERENCES public.com_templates_comunicacao(id);

ALTER TABLE ONLY public.com_campanhas_marketing
    ADD CONSTRAINT fk_com_campanhas_template_email FOREIGN KEY (template_email_id) REFERENCES public.com_templates_comunicacao(id);

ALTER TABLE ONLY public.com_campanhas_marketing
    ADD CONSTRAINT fk_com_campanhas_template_sms FOREIGN KEY (template_sms_id) REFERENCES public.com_templates_comunicacao(id);

ALTER TABLE ONLY public.com_campanhas_marketing
    ADD CONSTRAINT fk_com_campanhas_template_whatsapp FOREIGN KEY (template_whatsapp_id) REFERENCES public.com_templates_comunicacao(id);

ALTER TABLE ONLY public.com_comunicacoes_enviadas
    ADD CONSTRAINT fk_com_comunicacoes_campanha FOREIGN KEY (campanha_id) REFERENCES public.com_campanhas_marketing(id);

ALTER TABLE ONLY public.com_comunicacoes_enviadas
    ADD CONSTRAINT fk_com_comunicacoes_template FOREIGN KEY (template_id) REFERENCES public.com_templates_comunicacao(id);

ALTER TABLE ONLY public.comissoes
    ADD CONSTRAINT fk_comissoes_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.comissoes
    ADD CONSTRAINT fk_comissoes_funcionario FOREIGN KEY (funcionario_id) REFERENCES public.funcionarios(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.configuracoes_fiscais
    ADD CONSTRAINT fk_config_fiscal_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.configuracoes_oficina
    ADD CONSTRAINT fk_config_oficina_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.configuracoes_empresa
    ADD CONSTRAINT fk_configuracao_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.configuracoes_nfe
    ADD CONSTRAINT fk_configuracoes_nfe_certificado FOREIGN KEY (certificado_digital_id) REFERENCES public.certificados_digitais(id);

ALTER TABLE ONLY public.configuracoes_nfe
    ADD CONSTRAINT fk_configuracoes_nfe_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.contatos_clientes
    ADD CONSTRAINT fk_contatos_clientes_cliente FOREIGN KEY (cliente_id) REFERENCES public.cliente(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.cst_produtos
    ADD CONSTRAINT fk_cst_produtos_produto FOREIGN KEY (produto_id) REFERENCES public.produtos(id);

ALTER TABLE ONLY public.departamentos_contabio
    ADD CONSTRAINT fk_departamento_contabio_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.departamentos
    ADD CONSTRAINT fk_departamentos_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.departamentos
    ADD CONSTRAINT fk_departamentos_pai FOREIGN KEY (departamento_pai_id) REFERENCES public.departamentos(id);

ALTER TABLE ONLY public.devolucoes_produtos
    ADD CONSTRAINT fk_devolucao_produto FOREIGN KEY (produto_id) REFERENCES public.produtos(id);

ALTER TABLE ONLY public.diagnosticos
    ADD CONSTRAINT fk_diagnostico_cliente FOREIGN KEY (cliente_id) REFERENCES public.cliente(id);

ALTER TABLE ONLY public.diagnosticos
    ADD CONSTRAINT fk_diagnostico_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.diagnosticos
    ADD CONSTRAINT fk_diagnostico_veiculo FOREIGN KEY (veiculo_id) REFERENCES public.veiculos(id);

ALTER TABLE ONLY public.diagnosticos
    ADD CONSTRAINT fk_diagnosticos_os FOREIGN KEY (ordem_servico_id) REFERENCES public.ordens_servico(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.documentos_funcionarios
    ADD CONSTRAINT fk_documentos_funcionario FOREIGN KEY (funcionario_id) REFERENCES public.funcionarios(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.enderecos_empresa
    ADD CONSTRAINT fk_endereco_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.enderecos_clientes
    ADD CONSTRAINT fk_enderecos_clientes_cliente FOREIGN KEY (cliente_id) REFERENCES public.cliente(id);

ALTER TABLE ONLY public.enderecos_clientes
    ADD CONSTRAINT fk_enderecos_clientes_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.escalas_trabalho
    ADD CONSTRAINT fk_escalas_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.especialidades
    ADD CONSTRAINT fk_especialidades_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.estoques
    ADD CONSTRAINT fk_estoque_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.estoques
    ADD CONSTRAINT fk_estoque_fornecedor FOREIGN KEY (fornecedor_id) REFERENCES public.fornecedores(id);

ALTER TABLE ONLY public.estoques
    ADD CONSTRAINT fk_estoque_produto FOREIGN KEY (produto_id) REFERENCES public.produtos(id);

ALTER TABLE ONLY public.etapas_workflow
    ADD CONSTRAINT fk_etapas_workflow_workflow FOREIGN KEY (workflow_id) REFERENCES public.workflow_os(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.execucoes_workflow
    ADD CONSTRAINT fk_execucoes_workflow_etapa FOREIGN KEY (etapa_workflow_id) REFERENCES public.etapas_workflow(id);

ALTER TABLE ONLY public.execucoes_workflow
    ADD CONSTRAINT fk_execucoes_workflow_os FOREIGN KEY (ordem_servico_id) REFERENCES public.ordens_servico(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.exportacoes
    ADD CONSTRAINT fk_exportacoes_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.faltas_atrasos
    ADD CONSTRAINT fk_faltas_funcionario FOREIGN KEY (funcionario_id) REFERENCES public.funcionarios(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.fin_fechamento_caixa
    ADD CONSTRAINT fk_fechamento_caixa_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.ferias_funcionarios
    ADD CONSTRAINT fk_ferias_funcionario FOREIGN KEY (funcionario_id) REFERENCES public.funcionarios(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.ferias_funcionarios
    ADD CONSTRAINT fk_ferias_substituto FOREIGN KEY (substituido_por) REFERENCES public.funcionarios(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.fin_anexos_titulos
    ADD CONSTRAINT fk_fin_anexos_titulos_conta FOREIGN KEY (conta_receber_id) REFERENCES public.fin_contas_receber(id);

ALTER TABLE ONLY public.fin_centros_custo
    ADD CONSTRAINT fk_fin_centros_custo_pai FOREIGN KEY (centro_custo_pai_id) REFERENCES public.fin_centros_custo(id);

ALTER TABLE ONLY public.fin_comissoes_funcionarios
    ADD CONSTRAINT fk_fin_comissoes_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.fin_comissoes_funcionarios
    ADD CONSTRAINT fk_fin_comissoes_fatura FOREIGN KEY (fatura_id) REFERENCES public.fin_faturas(id);

ALTER TABLE ONLY public.fin_comissoes_funcionarios
    ADD CONSTRAINT fk_fin_comissoes_funcionario FOREIGN KEY (funcionario_id) REFERENCES public.funcionarios(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.fin_comissoes_funcionarios
    ADD CONSTRAINT fk_fin_comissoes_item_fatura FOREIGN KEY (item_fatura_id) REFERENCES public.fin_itens_fatura(id);

ALTER TABLE ONLY public.fin_conciliacoes_bancarias
    ADD CONSTRAINT fk_fin_conciliacoes_conta FOREIGN KEY (conta_bancaria_id) REFERENCES public.contas_bancarias(id);

ALTER TABLE ONLY public.fin_contas_pagar
    ADD CONSTRAINT fk_fin_contas_pagar_conta FOREIGN KEY (conta_bancaria_id) REFERENCES public.contas_bancarias(id);

ALTER TABLE ONLY public.fin_contas_pagar
    ADD CONSTRAINT fk_fin_contas_pagar_departamento FOREIGN KEY (centro_custo_id) REFERENCES public.departamentos_contabio(id);

ALTER TABLE ONLY public.fin_contas_pagar
    ADD CONSTRAINT fk_fin_contas_pagar_etiqueta FOREIGN KEY (etiqueta_id) REFERENCES public.etiquetas_financeiras(id);

ALTER TABLE ONLY public.fin_contas_pagar
    ADD CONSTRAINT fk_fin_contas_pagar_forma FOREIGN KEY (forma_pagamento_id) REFERENCES public.fin_formas_pagamento(id);

ALTER TABLE ONLY public.fin_contas_pagar
    ADD CONSTRAINT fk_fin_contas_pagar_funcionario FOREIGN KEY (funcionario_id) REFERENCES public.funcionarios(id);

ALTER TABLE ONLY public.fin_contas_pagar
    ADD CONSTRAINT fk_fin_contas_pagar_grupo FOREIGN KEY (grupo_id) REFERENCES public.fin_grupos_contas_pagar(id);

ALTER TABLE ONLY public.fin_contas_pagar
    ADD CONSTRAINT fk_fin_contas_pagar_plano FOREIGN KEY (plano_contas_id) REFERENCES public.fin_plano_contas(id);

ALTER TABLE ONLY public.fin_contas_pagar
    ADD CONSTRAINT fk_fin_contas_pagar_tipo_documento FOREIGN KEY (tipo_documento_id) REFERENCES public.fin_tipos_documento(id);

ALTER TABLE ONLY public.fin_contas_receber
    ADD CONSTRAINT fk_fin_contas_receber_conta FOREIGN KEY (conta_bancaria_id) REFERENCES public.contas_bancarias(id);

ALTER TABLE ONLY public.fin_contas_receber
    ADD CONSTRAINT fk_fin_contas_receber_departamento FOREIGN KEY (centro_custo_id) REFERENCES public.departamentos_contabio(id);

ALTER TABLE ONLY public.fin_contas_receber
    ADD CONSTRAINT fk_fin_contas_receber_etiqueta FOREIGN KEY (etiqueta_id) REFERENCES public.etiquetas_financeiras(id);

ALTER TABLE ONLY public.fin_contas_receber
    ADD CONSTRAINT fk_fin_contas_receber_fatura FOREIGN KEY (fatura_id) REFERENCES public.fin_faturas(id);

ALTER TABLE ONLY public.fin_contas_receber
    ADD CONSTRAINT fk_fin_contas_receber_forma FOREIGN KEY (forma_pagamento_id) REFERENCES public.fin_formas_pagamento(id);

ALTER TABLE ONLY public.fin_contas_receber
    ADD CONSTRAINT fk_fin_contas_receber_grupo FOREIGN KEY (grupo_id) REFERENCES public.fin_grupos_contas_receber(id);

ALTER TABLE ONLY public.fin_contas_receber
    ADD CONSTRAINT fk_fin_contas_receber_plano FOREIGN KEY (plano_contas_id) REFERENCES public.fin_plano_contas(id);

ALTER TABLE ONLY public.fin_contas_receber
    ADD CONSTRAINT fk_fin_contas_receber_seguradora FOREIGN KEY (seguradora_id) REFERENCES public.seguradoras(id);

ALTER TABLE ONLY public.fin_contas_receber
    ADD CONSTRAINT fk_fin_contas_receber_tipo_documento FOREIGN KEY (tipo_documento_id) REFERENCES public.fin_tipos_documento(id);

ALTER TABLE ONLY public.fin_faturas
    ADD CONSTRAINT fk_fin_faturas_condicao_pagamento FOREIGN KEY (condicao_pagamento_id) REFERENCES public.fin_condicoes_pagamento(id);

ALTER TABLE ONLY public.fin_faturas
    ADD CONSTRAINT fk_fin_faturas_forma_pagamento FOREIGN KEY (forma_pagamento_id) REFERENCES public.fin_formas_pagamento(id);

ALTER TABLE ONLY public.fin_fluxo_caixa
    ADD CONSTRAINT fk_fin_fluxo_caixa_conta FOREIGN KEY (conta_bancaria_id) REFERENCES public.contas_bancarias(id);

ALTER TABLE ONLY public.fin_fluxo_caixa
    ADD CONSTRAINT fk_fin_fluxo_caixa_departamento FOREIGN KEY (centro_custo_id) REFERENCES public.departamentos_contabio(id);

ALTER TABLE ONLY public.fin_fluxo_caixa
    ADD CONSTRAINT fk_fin_fluxo_caixa_destino FOREIGN KEY (conta_destino_id) REFERENCES public.contas_bancarias(id);

ALTER TABLE ONLY public.fin_fluxo_caixa
    ADD CONSTRAINT fk_fin_fluxo_caixa_estorno FOREIGN KEY (estorno_de_id) REFERENCES public.fin_fluxo_caixa(id);

ALTER TABLE ONLY public.fin_fluxo_caixa
    ADD CONSTRAINT fk_fin_fluxo_caixa_forma FOREIGN KEY (forma_pagamento_id) REFERENCES public.fin_formas_pagamento(id);

ALTER TABLE ONLY public.fin_fluxo_caixa
    ADD CONSTRAINT fk_fin_fluxo_caixa_plano_contas FOREIGN KEY (plano_contas_id) REFERENCES public.fin_plano_contas(id);

ALTER TABLE ONLY public.fin_fluxo_caixa
    ADD CONSTRAINT fk_fin_fluxo_caixa_tipo_documento FOREIGN KEY (tipo_documento_id) REFERENCES public.fin_tipos_documento(id);

ALTER TABLE ONLY public.fin_formas_pagamento
    ADD CONSTRAINT fk_fin_formas_pagamento_conta FOREIGN KEY (conta_bancaria_id) REFERENCES public.contas_bancarias(id);

ALTER TABLE ONLY public.fin_itens_fatura
    ADD CONSTRAINT fk_fin_itens_fatura_fatura FOREIGN KEY (fatura_id) REFERENCES public.fin_faturas(id);

ALTER TABLE ONLY public.fin_lancamentos_contabeis
    ADD CONSTRAINT fk_fin_lancamentos_credito FOREIGN KEY (conta_credito_id) REFERENCES public.fin_plano_contas(id);

ALTER TABLE ONLY public.fin_lancamentos_contabeis
    ADD CONSTRAINT fk_fin_lancamentos_debito FOREIGN KEY (conta_debito_id) REFERENCES public.fin_plano_contas(id);

ALTER TABLE ONLY public.fin_lancamentos_contabeis
    ADD CONSTRAINT fk_fin_lancamentos_departamento FOREIGN KEY (centro_custo_id) REFERENCES public.departamentos_contabio(id);

ALTER TABLE ONLY public.fin_nfe
    ADD CONSTRAINT fk_fin_nfe_fatura FOREIGN KEY (fatura_id) REFERENCES public.fin_faturas(id);

ALTER TABLE ONLY public.fin_pagamentos
    ADD CONSTRAINT fk_fin_pagamentos_condicao_pagamento FOREIGN KEY (condicao_pagamento_id) REFERENCES public.fin_condicoes_pagamento(id);

ALTER TABLE ONLY public.fin_pagamentos
    ADD CONSTRAINT fk_fin_pagamentos_conta FOREIGN KEY (conta_bancaria_id) REFERENCES public.contas_bancarias(id);

ALTER TABLE ONLY public.fin_pagamentos
    ADD CONSTRAINT fk_fin_pagamentos_fatura FOREIGN KEY (fatura_id) REFERENCES public.fin_faturas(id);

ALTER TABLE ONLY public.fin_pagamentos
    ADD CONSTRAINT fk_fin_pagamentos_forma FOREIGN KEY (forma_pagamento_id) REFERENCES public.fin_formas_pagamento(id);

ALTER TABLE ONLY public.fin_pagamentos
    ADD CONSTRAINT fk_fin_pagamentos_ordem_servico FOREIGN KEY (ordem_servico_id) REFERENCES public.ordens_servico(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.fin_parcelas_pagamento
    ADD CONSTRAINT fk_fin_parcelas_forma FOREIGN KEY (forma_pagamento_id) REFERENCES public.fin_formas_pagamento(id);

ALTER TABLE ONLY public.fin_parcelas_pagamento
    ADD CONSTRAINT fk_fin_parcelas_pagamento FOREIGN KEY (pagamento_id) REFERENCES public.fin_pagamentos(id);

ALTER TABLE ONLY public.fin_plano_contas
    ADD CONSTRAINT fk_fin_plano_contas_pai FOREIGN KEY (conta_pai_id) REFERENCES public.fin_plano_contas(id);

ALTER TABLE ONLY public.fin_previsoes_pagamento
    ADD CONSTRAINT fk_fin_previsao_fornecedor FOREIGN KEY (fornecedor_id) REFERENCES public.fornecedores(id);

ALTER TABLE ONLY public.fin_previsoes_pagamento
    ADD CONSTRAINT fk_fin_previsao_funcionario FOREIGN KEY (funcionario_id) REFERENCES public.funcionarios(id);

ALTER TABLE ONLY public.fin_recebimentos_titulos
    ADD CONSTRAINT fk_fin_recebimentos_conta FOREIGN KEY (conta_receber_id) REFERENCES public.fin_contas_receber(id);

ALTER TABLE ONLY public.fin_renegociacoes
    ADD CONSTRAINT fk_fin_renegociacoes_novo FOREIGN KEY (novo_titulo_id) REFERENCES public.fin_contas_receber(id);

ALTER TABLE ONLY public.fin_renegociacoes
    ADD CONSTRAINT fk_fin_renegociacoes_original FOREIGN KEY (titulo_original_id) REFERENCES public.fin_contas_receber(id);

ALTER TABLE ONLY public.fornecedores
    ADD CONSTRAINT fk_fornecedor_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.fornecedores
    ADD CONSTRAINT fk_fornecedores_plano_contas FOREIGN KEY (plano_contas_id) REFERENCES public.fin_plano_contas(id);

ALTER TABLE ONLY public.fotos_servicos
    ADD CONSTRAINT fk_fotos_servicos_diagnostico FOREIGN KEY (diagnostico_id) REFERENCES public.diagnosticos(id);

ALTER TABLE ONLY public.fotos_servicos
    ADD CONSTRAINT fk_fotos_servicos_etapa FOREIGN KEY (etapa_workflow_id) REFERENCES public.etapas_workflow(id);

ALTER TABLE ONLY public.fotos_servicos
    ADD CONSTRAINT fk_fotos_servicos_os FOREIGN KEY (ordem_servico_id) REFERENCES public.ordens_servico(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.funcionarios_especialidades
    ADD CONSTRAINT fk_func_espec_especialidade FOREIGN KEY (especialidade_id) REFERENCES public.especialidades(id);

ALTER TABLE ONLY public.funcionarios_especialidades
    ADD CONSTRAINT fk_func_espec_funcionario FOREIGN KEY (funcionario_id) REFERENCES public.funcionarios(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.funcionarios
    ADD CONSTRAINT fk_funcionarios_cargo FOREIGN KEY (cargo_id) REFERENCES public.cargos(id);

ALTER TABLE ONLY public.funcionarios
    ADD CONSTRAINT fk_funcionarios_departamento_contabio FOREIGN KEY (departamento_id) REFERENCES public.departamentos_contabio(id);

ALTER TABLE ONLY public.funcionarios
    ADD CONSTRAINT fk_funcionarios_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.gar_garantias
    ADD CONSTRAINT fk_garantias_cliente FOREIGN KEY (cliente_id) REFERENCES public.cliente(id);

ALTER TABLE ONLY public.gar_garantias
    ADD CONSTRAINT fk_garantias_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.gar_garantias
    ADD CONSTRAINT fk_garantias_ordem_servico FOREIGN KEY (ordem_servico_id) REFERENCES public.ordens_servico(id);

ALTER TABLE ONLY public.gar_garantias
    ADD CONSTRAINT fk_garantias_renovada FOREIGN KEY (renovada_de_garantia_id) REFERENCES public.gar_garantias(id);

ALTER TABLE ONLY public.gar_garantias
    ADD CONSTRAINT fk_garantias_tipo FOREIGN KEY (tipo_garantia_id) REFERENCES public.gar_tipos_garantia(id);

ALTER TABLE ONLY public.gar_garantias
    ADD CONSTRAINT fk_garantias_transferida_cliente FOREIGN KEY (transferida_para_cliente_id) REFERENCES public.cliente(id);

ALTER TABLE ONLY public.gar_garantias
    ADD CONSTRAINT fk_garantias_veiculo FOREIGN KEY (veiculo_id) REFERENCES public.veiculos(id);

ALTER TABLE ONLY public.horarios_trabalho
    ADD CONSTRAINT fk_horarios_funcionario FOREIGN KEY (funcionario_id) REFERENCES public.funcionarios(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.informativos
    ADD CONSTRAINT fk_informativos_criador_empresa FOREIGN KEY (empresa_id, criador_id) REFERENCES public.usuarios(empresa_id, id);

ALTER TABLE ONLY public.informativos_destinatarios
    ADD CONSTRAINT fk_informativos_destinatarios_grupo FOREIGN KEY (empresa_id, grupo_id) REFERENCES public.grupos_usuarios(empresa_id, id);

ALTER TABLE ONLY public.informativos_destinatarios
    ADD CONSTRAINT fk_informativos_destinatarios_informativo FOREIGN KEY (empresa_id, informativo_id) REFERENCES public.informativos(empresa_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY public.informativos_destinatarios
    ADD CONSTRAINT fk_informativos_destinatarios_usuario FOREIGN KEY (empresa_id, usuario_id) REFERENCES public.usuarios(empresa_id, id);

ALTER TABLE ONLY public.informativos
    ADD CONSTRAINT fk_informativos_responsavel_empresa FOREIGN KEY (empresa_id, responsavel_id) REFERENCES public.usuarios(empresa_id, id);

ALTER TABLE ONLY public.inspecoes_veiculos
    ADD CONSTRAINT fk_inspecao_checklist_empresa FOREIGN KEY (checklist_id, empresa_id) REFERENCES public.checklist(id, id_empresa);

ALTER TABLE ONLY public.inspecoes_veiculos
    ADD CONSTRAINT fk_inspecao_veiculo_empresa FOREIGN KEY (veiculo_id, empresa_id) REFERENCES public.veiculos(id, empresa_id);

ALTER TABLE ONLY public.integracoes_ativas
    ADD CONSTRAINT fk_integracoes_ativas_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.inventarios
    ADD CONSTRAINT fk_inventario_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.it_checklist
    ADD CONSTRAINT fk_it_checklist_checklist FOREIGN KEY (id_check_list) REFERENCES public.checklist(id);

ALTER TABLE ONLY public.it_questionario_opcoes
    ADD CONSTRAINT fk_it_questionario_opcao_pergunta FOREIGN KEY (pergunta_id) REFERENCES public.it_questionario(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.it_questionario
    ADD CONSTRAINT fk_it_questionario_questionario FOREIGN KEY (id_questionario) REFERENCES public.questionario(id);

ALTER TABLE ONLY public.itens_inventario
    ADD CONSTRAINT fk_item_inventario FOREIGN KEY (inventario_id) REFERENCES public.inventarios(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.itens_inventario
    ADD CONSTRAINT fk_item_localizacao FOREIGN KEY (localizacao_id) REFERENCES public.localizacoes_estoque(id);

ALTER TABLE ONLY public.itens_inventario
    ADD CONSTRAINT fk_item_produto FOREIGN KEY (produto_id) REFERENCES public.produtos(id);

ALTER TABLE ONLY public.gar_itens_garantia
    ADD CONSTRAINT fk_itens_garantia_garantia FOREIGN KEY (garantia_id) REFERENCES public.gar_garantias(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.gar_itens_garantia
    ADD CONSTRAINT fk_itens_garantia_produto FOREIGN KEY (produto_id) REFERENCES public.produtos(id);

ALTER TABLE ONLY public.gar_itens_garantia
    ADD CONSTRAINT fk_itens_garantia_servico FOREIGN KEY (servico_id) REFERENCES public.servicos(id);

ALTER TABLE ONLY public.itens_os_produtos
    ADD CONSTRAINT fk_itens_os_produtos_fornecedor FOREIGN KEY (fornecedor_id) REFERENCES public.fornecedores(id);

ALTER TABLE ONLY public.itens_os_produtos
    ADD CONSTRAINT fk_itens_os_produtos_os FOREIGN KEY (ordem_servico_id) REFERENCES public.ordens_servico(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.itens_os_servicos
    ADD CONSTRAINT fk_itens_os_servicos_os FOREIGN KEY (ordem_servico_id) REFERENCES public.ordens_servico(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.itens_pedido_fornecedor
    ADD CONSTRAINT fk_itens_pedido_fornecedor_pedido FOREIGN KEY (pedido_id) REFERENCES public.pedidos_fornecedor(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.itens_pedido_fornecedor
    ADD CONSTRAINT fk_itens_pedido_fornecedor_produto FOREIGN KEY (produto_id) REFERENCES public.produtos(id);

ALTER TABLE ONLY public.itens_proposta_orcamento
    ADD CONSTRAINT fk_itens_proposta_pai FOREIGN KEY (item_pai_id) REFERENCES public.itens_proposta_orcamento(id);

ALTER TABLE ONLY public.kpis_oficina
    ADD CONSTRAINT fk_kpis_oficina_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.localizacoes_estoque
    ADD CONSTRAINT fk_localizacao_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.localizacoes_empresa
    ADD CONSTRAINT fk_localizacao_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.logs_acesso
    ADD CONSTRAINT fk_logs_acesso_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.logs_acesso
    ADD CONSTRAINT fk_logs_acesso_usuario FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.logs_alteracoes
    ADD CONSTRAINT fk_logs_alteracoes_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.logs_integracoes
    ADD CONSTRAINT fk_logs_integracoes_integracao FOREIGN KEY (integracao_id) REFERENCES public.integracoes_ativas(id);

ALTER TABLE ONLY public.logs_sistema
    ADD CONSTRAINT fk_logs_sistema_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.logs_sistema
    ADD CONSTRAINT fk_logs_sistema_responsavel FOREIGN KEY (responsavel_resolucao) REFERENCES public.funcionarios(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.lotes_produtos
    ADD CONSTRAINT fk_lote_produto FOREIGN KEY (produto_id) REFERENCES public.produtos(id);

ALTER TABLE ONLY public.mapeamentos_dados
    ADD CONSTRAINT fk_mapeamentos_dados_integracao FOREIGN KEY (integracao_id) REFERENCES public.integracoes_ativas(id);

ALTER TABLE ONLY public.mecanicos
    ADD CONSTRAINT fk_mecanicos_funcionario FOREIGN KEY (funcionario_id) REFERENCES public.funcionarios(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.metricas_performance
    ADD CONSTRAINT fk_metricas_performance_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.modelos_documentos
    ADD CONSTRAINT fk_modelo_doc_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.modelos_veiculos
    ADD CONSTRAINT fk_modelo_marca FOREIGN KEY (marca_id) REFERENCES public.marcas_veiculos(id);

ALTER TABLE ONLY public.movimentacoes_estoque
    ADD CONSTRAINT fk_movimentacao_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.movimentacoes_estoque
    ADD CONSTRAINT fk_movimentacao_fornecedor FOREIGN KEY (fornecedor_id) REFERENCES public.fornecedores(id);

ALTER TABLE ONLY public.movimentacoes_estoque
    ADD CONSTRAINT fk_movimentacao_loc_destino FOREIGN KEY (localizacao_destino_id) REFERENCES public.localizacoes_estoque(id);

ALTER TABLE ONLY public.movimentacoes_estoque
    ADD CONSTRAINT fk_movimentacao_loc_origem FOREIGN KEY (localizacao_origem_id) REFERENCES public.localizacoes_estoque(id);

ALTER TABLE ONLY public.movimentacoes_estoque
    ADD CONSTRAINT fk_movimentacao_produto FOREIGN KEY (produto_id) REFERENCES public.produtos(id);

ALTER TABLE ONLY public.nfe_interna
    ADD CONSTRAINT fk_nfe_os FOREIGN KEY (ordem_servico_id) REFERENCES public.ordens_servico(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.observacoes_os
    ADD CONSTRAINT fk_observacoes_os_os FOREIGN KEY (ordem_servico_id) REFERENCES public.ordens_servico(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.orcamentos
    ADD CONSTRAINT fk_orcamentos_os FOREIGN KEY (ordem_servico_id) REFERENCES public.ordens_servico(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.ordens_servico
    ADD CONSTRAINT fk_ordens_servico_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.ordens_servico
    ADD CONSTRAINT fk_ordens_servico_status FOREIGN KEY (status_id) REFERENCES public.status_os(id);

ALTER TABLE ONLY public.os_fotos
    ADD CONSTRAINT fk_os_fotos_os FOREIGN KEY (ordem_servico_id) REFERENCES public.ordens_servico(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.os_checklist_items
    ADD CONSTRAINT fk_oscheck_checklist FOREIGN KEY (checklist_id) REFERENCES public.checklist(id);

ALTER TABLE ONLY public.os_checklist_items
    ADD CONSTRAINT fk_oscheck_itcheck FOREIGN KEY (it_checklist_id) REFERENCES public.it_checklist(id);

ALTER TABLE ONLY public.os_checklist_items
    ADD CONSTRAINT fk_oscheck_os FOREIGN KEY (ordem_servico_id) REFERENCES public.ordens_servico(id);

ALTER TABLE ONLY public.parametros_relatorios
    ADD CONSTRAINT fk_parametros_relatorios_dependencia FOREIGN KEY (dependente_de) REFERENCES public.parametros_relatorios(id);

ALTER TABLE ONLY public.parametros_relatorios
    ADD CONSTRAINT fk_parametros_relatorios_relatorio FOREIGN KEY (relatorio_id) REFERENCES public.relatorios_salvos(id);

ALTER TABLE ONLY public.patio_ajustes_tempo
    ADD CONSTRAINT fk_patio_ajuste_tempo_item_empresa FOREIGN KEY (tempo_execucao_id, item_os_servico_id, empresa_id) REFERENCES public.tempos_execucao(id, item_os_servico_id, empresa_id);

ALTER TABLE ONLY public.patio_alerta_eventos
    ADD CONSTRAINT fk_patio_alerta_evento_empresa FOREIGN KEY (alerta_id, empresa_id) REFERENCES public.patio_alertas(id, empresa_id);

ALTER TABLE ONLY public.patio_alertas
    ADD CONSTRAINT fk_patio_alerta_os_empresa FOREIGN KEY (ordem_servico_id, empresa_id) REFERENCES public.ordens_servico(id, empresa_id);

ALTER TABLE ONLY public.patio_atividades
    ADD CONSTRAINT fk_patio_atividade_cliente_empresa FOREIGN KEY (cliente_id, empresa_id) REFERENCES public.cliente(id, empresa_id);

ALTER TABLE ONLY public.patio_atividades
    ADD CONSTRAINT fk_patio_atividade_diario_empresa FOREIGN KEY (diario_id, empresa_id) REFERENCES public.patio_diarios(id, empresa_id);

ALTER TABLE ONLY public.patio_atividades
    ADD CONSTRAINT fk_patio_atividade_orcamentista_empresa FOREIGN KEY (orcamentista_id, empresa_id) REFERENCES public.funcionarios(id, empresa_id);

ALTER TABLE ONLY public.patio_atividades
    ADD CONSTRAINT fk_patio_atividade_os_empresa FOREIGN KEY (ordem_servico_id, empresa_id) REFERENCES public.ordens_servico(id, empresa_id);

ALTER TABLE ONLY public.patio_atividade_servicos
    ADD CONSTRAINT fk_patio_atividade_servico_atividade_empresa FOREIGN KEY (atividade_id, empresa_id) REFERENCES public.patio_atividades(id, empresa_id);

ALTER TABLE ONLY public.patio_atividade_servicos
    ADD CONSTRAINT fk_patio_atividade_servico_catalogo_empresa FOREIGN KEY (servico_id, empresa_id) REFERENCES public.servicos(id, empresa_id);

ALTER TABLE ONLY public.patio_atividade_servicos
    ADD CONSTRAINT fk_patio_atividade_servico_funcionario_empresa FOREIGN KEY (funcionario_id, empresa_id) REFERENCES public.funcionarios(id, empresa_id);

ALTER TABLE ONLY public.patio_atividades
    ADD CONSTRAINT fk_patio_atividade_situacao_empresa FOREIGN KEY (situacao_id, empresa_id) REFERENCES public.patio_situacoes(id, empresa_id);

ALTER TABLE ONLY public.patio_atividades
    ADD CONSTRAINT fk_patio_atividade_status_empresa FOREIGN KEY (status_os_id, empresa_id) REFERENCES public.status_os(id, empresa_id);

ALTER TABLE ONLY public.patio_atividades
    ADD CONSTRAINT fk_patio_atividade_veiculo_empresa FOREIGN KEY (veiculo_id, empresa_id) REFERENCES public.veiculos(id, empresa_id);

ALTER TABLE ONLY public.patio_atividade_eventos
    ADD CONSTRAINT fk_patio_evento_atividade_empresa FOREIGN KEY (atividade_id, empresa_id) REFERENCES public.patio_atividades(id, empresa_id);

ALTER TABLE ONLY public.patio_atividade_eventos
    ADD CONSTRAINT fk_patio_evento_usuario_empresa FOREIGN KEY (usuario_id, empresa_id) REFERENCES public.usuarios(id, empresa_id);

ALTER TABLE ONLY public.patio_atividade_midias
    ADD CONSTRAINT fk_patio_midia_atividade_empresa FOREIGN KEY (atividade_id, empresa_id) REFERENCES public.patio_atividades(id, empresa_id);

ALTER TABLE ONLY public.patio_atividade_midias
    ADD CONSTRAINT fk_patio_midia_usuario_empresa FOREIGN KEY (usuario_id, empresa_id) REFERENCES public.usuarios(id, empresa_id);

ALTER TABLE ONLY public.patio_atividade_observacoes
    ADD CONSTRAINT fk_patio_observacao_atividade_empresa FOREIGN KEY (atividade_id, empresa_id) REFERENCES public.patio_atividades(id, empresa_id);

ALTER TABLE ONLY public.patio_atividade_observacoes
    ADD CONSTRAINT fk_patio_observacao_usuario_empresa FOREIGN KEY (usuario_id, empresa_id) REFERENCES public.usuarios(id, empresa_id);

ALTER TABLE ONLY public.agd_reservas_recursos_os
    ADD CONSTRAINT fk_patio_reserva_os_empresa FOREIGN KEY (ordem_servico_id, empresa_id) REFERENCES public.ordens_servico(id, empresa_id);

ALTER TABLE ONLY public.agd_reservas_recursos_os
    ADD CONSTRAINT fk_patio_reserva_recurso_empresa FOREIGN KEY (recurso_id, empresa_id) REFERENCES public.agd_recursos_agenda(id, empresa_id);

ALTER TABLE ONLY public.tempos_execucao
    ADD CONSTRAINT fk_patio_tempo_item FOREIGN KEY (item_os_servico_id) REFERENCES public.itens_os_servicos(id);

ALTER TABLE ONLY public.patio_timer_comandos
    ADD CONSTRAINT fk_patio_timer_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.pedidos_fornecedor
    ADD CONSTRAINT fk_pedido_fornecedor_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.pedidos_fornecedor
    ADD CONSTRAINT fk_pedido_fornecedor_fornecedor FOREIGN KEY (fornecedor_id) REFERENCES public.fornecedores(id);

ALTER TABLE ONLY public.pedidos_fornecedor
    ADD CONSTRAINT fk_pedidos_transportadora FOREIGN KEY (transportadora_id) REFERENCES public.fornecedores(id);

ALTER TABLE ONLY public.pedidos_fornecedor
    ADD CONSTRAINT fk_pedidos_transportadora_tenant FOREIGN KEY (transportadora_id, empresa_id) REFERENCES public.fornecedores(id, empresa_id);

ALTER TABLE ONLY public.perdas_estoque
    ADD CONSTRAINT fk_perda_localizacao FOREIGN KEY (localizacao_id) REFERENCES public.localizacoes_estoque(id);

ALTER TABLE ONLY public.perdas_estoque
    ADD CONSTRAINT fk_perda_produto FOREIGN KEY (produto_id) REFERENCES public.produtos(id);

ALTER TABLE ONLY public.perfis_usuario
    ADD CONSTRAINT fk_perfis_usuario_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.perfis_usuario
    ADD CONSTRAINT fk_perfis_usuario_usuario FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.produtos
    ADD CONSTRAINT fk_produto_categoria FOREIGN KEY (categoria_id) REFERENCES public.categorias_produtos(id);

ALTER TABLE ONLY public.produtos
    ADD CONSTRAINT fk_produto_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.produtos_fornecedores
    ADD CONSTRAINT fk_produto_fornecedor_fornecedor FOREIGN KEY (fornecedor_id) REFERENCES public.fornecedores(id);

ALTER TABLE ONLY public.produtos_fornecedores
    ADD CONSTRAINT fk_produto_fornecedor_produto FOREIGN KEY (produto_id) REFERENCES public.produtos(id);

ALTER TABLE ONLY public.produtos
    ADD CONSTRAINT fk_produto_unidade FOREIGN KEY (unidade_medida_id) REFERENCES public.unidades_medida(id);

ALTER TABLE ONLY public.promocoes
    ADD CONSTRAINT fk_promocao_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.questionario
    ADD CONSTRAINT fk_questionario_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.gar_reclamacoes_garantia
    ADD CONSTRAINT fk_reclamacoes_garantia FOREIGN KEY (garantia_id) REFERENCES public.gar_garantias(id);

ALTER TABLE ONLY public.gar_reclamacoes_garantia
    ADD CONSTRAINT fk_reclamacoes_tecnico FOREIGN KEY (tecnico_responsavel_id) REFERENCES public.funcionarios(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.rh_regras_comissao
    ADD CONSTRAINT fk_regra_com_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.rh_regras_comissao
    ADD CONSTRAINT fk_regra_com_funcionario FOREIGN KEY (funcionario_id) REFERENCES public.funcionarios(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.rh_regras_comissao
    ADD CONSTRAINT fk_regra_com_setor FOREIGN KEY (setor_id) REFERENCES public.setores_empresa(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.relatorios_salvos
    ADD CONSTRAINT fk_relatorios_salvos_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.reservas_estoque
    ADD CONSTRAINT fk_reserva_produto FOREIGN KEY (produto_id) REFERENCES public.produtos(id);

ALTER TABLE ONLY public.gar_resolucoes_garantia
    ADD CONSTRAINT fk_resolucoes_funcionario FOREIGN KEY (funcionario_executor_id) REFERENCES public.funcionarios(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.gar_resolucoes_garantia
    ADD CONSTRAINT fk_resolucoes_nova_garantia FOREIGN KEY (nova_garantia_id) REFERENCES public.gar_garantias(id);

ALTER TABLE ONLY public.gar_resolucoes_garantia
    ADD CONSTRAINT fk_resolucoes_reclamacao FOREIGN KEY (reclamacao_id) REFERENCES public.gar_reclamacoes_garantia(id);

ALTER TABLE ONLY public.rh_epi_entregas
    ADD CONSTRAINT fk_rh_epi_entregas_funcionario FOREIGN KEY (funcionario_id) REFERENCES public.funcionarios(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.rh_funcionario_contatos
    ADD CONSTRAINT fk_rh_funcionario_contatos_funcionario FOREIGN KEY (funcionario_id) REFERENCES public.funcionarios(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.segredos_conectores_empresa
    ADD CONSTRAINT fk_segredo_conector_empresa FOREIGN KEY (empresa_id, integracao) REFERENCES public.configuracoes_conectores_empresa(empresa_id, integracao) ON DELETE CASCADE;

ALTER TABLE ONLY public.servicos
    ADD CONSTRAINT fk_servico_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.sessoes_usuario
    ADD CONSTRAINT fk_sessoes_usuario_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.sessoes_usuario
    ADD CONSTRAINT fk_sessoes_usuario_usuario FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.setores_empresa
    ADD CONSTRAINT fk_setor_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.sincronizacoes
    ADD CONSTRAINT fk_sincronizacoes_integracao FOREIGN KEY (integracao_id) REFERENCES public.integracoes_ativas(id);

ALTER TABLE ONLY public.situacao
    ADD CONSTRAINT fk_situacao_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.sped_fiscal
    ADD CONSTRAINT fk_sped_fiscal_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.status_os
    ADD CONSTRAINT fk_status_os_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.subgrupos_pecas
    ADD CONSTRAINT fk_subgrupos_pecas_grupo FOREIGN KEY (empresa_id, grupo_id) REFERENCES public.grupos_pecas(empresa_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY public.tabelas_precos
    ADD CONSTRAINT fk_tabela_preco_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.tempos_execucao
    ADD CONSTRAINT fk_tempos_execucao_etapa FOREIGN KEY (etapa_workflow_id) REFERENCES public.etapas_workflow(id);

ALTER TABLE ONLY public.tempos_execucao
    ADD CONSTRAINT fk_tempos_execucao_os FOREIGN KEY (ordem_servico_id) REFERENCES public.ordens_servico(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.tentativas_login
    ADD CONSTRAINT fk_tentativas_login_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.gar_tipos_garantia
    ADD CONSTRAINT fk_tipos_garantia_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.tokens_api
    ADD CONSTRAINT fk_tokens_api_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.tokens_api
    ADD CONSTRAINT fk_tokens_api_integracao FOREIGN KEY (integracao_id) REFERENCES public.integracoes_ativas(id);

ALTER TABLE ONLY public.tokens_recuperacao_senha
    ADD CONSTRAINT fk_tokens_recuperacao_senha_usuario FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.treinamentos
    ADD CONSTRAINT fk_treinamentos_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.treinamentos
    ADD CONSTRAINT fk_treinamentos_instrutor FOREIGN KEY (instrutor_interno_id) REFERENCES public.funcionarios(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.unidades_medida
    ADD CONSTRAINT fk_unidade_medida_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT fk_usuarios_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT fk_usuarios_grupo_empresa FOREIGN KEY (empresa_id, grupo_id) REFERENCES public.grupos_usuarios(empresa_id, id);

ALTER TABLE ONLY public.veiculos
    ADD CONSTRAINT fk_veiculo_ano_modelo FOREIGN KEY (ano_modelo_id) REFERENCES public.anos_modelo(id);

ALTER TABLE ONLY public.veiculos
    ADD CONSTRAINT fk_veiculo_cliente FOREIGN KEY (cliente_id) REFERENCES public.cliente(id);

ALTER TABLE ONLY public.veiculos
    ADD CONSTRAINT fk_veiculo_combustivel FOREIGN KEY (combustivel_id) REFERENCES public.tipos_combustivel(id);

ALTER TABLE ONLY public.veiculos
    ADD CONSTRAINT fk_veiculo_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.veiculos
    ADD CONSTRAINT fk_veiculo_marca FOREIGN KEY (marca_id) REFERENCES public.marcas_veiculos(id);

ALTER TABLE ONLY public.veiculos
    ADD CONSTRAINT fk_veiculo_modelo FOREIGN KEY (modelo_id) REFERENCES public.modelos_veiculos(id);

ALTER TABLE ONLY public.videos_servicos
    ADD CONSTRAINT fk_videos_servicos_diagnostico FOREIGN KEY (diagnostico_id) REFERENCES public.diagnosticos(id);

ALTER TABLE ONLY public.videos_servicos
    ADD CONSTRAINT fk_videos_servicos_os FOREIGN KEY (ordem_servico_id) REFERENCES public.ordens_servico(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.webhooks
    ADD CONSTRAINT fk_webhooks_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.workflow_os
    ADD CONSTRAINT fk_workflow_os_empresa FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.grupos_pecas
    ADD CONSTRAINT grupos_pecas_area_id_fkey FOREIGN KEY (area_id) REFERENCES public.departamentos_contabio(id);

ALTER TABLE ONLY public.grupos_pecas
    ADD CONSTRAINT grupos_pecas_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.grupos_usuarios
    ADD CONSTRAINT grupos_usuarios_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.informativos_destinatarios
    ADD CONSTRAINT informativos_destinatarios_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.informativos
    ADD CONSTRAINT informativos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.inspecao_evidencias
    ADD CONSTRAINT inspecao_evidencias_inspecao_item_id_fkey FOREIGN KEY (inspecao_item_id) REFERENCES public.inspecao_itens(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.inspecao_itens
    ADD CONSTRAINT inspecao_itens_inspecao_id_fkey FOREIGN KEY (inspecao_id) REFERENCES public.inspecoes_veiculos(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.inspecao_itens
    ADD CONSTRAINT inspecao_itens_item_modelo_id_fkey FOREIGN KEY (item_modelo_id) REFERENCES public.it_checklist(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.inspecao_itens
    ADD CONSTRAINT inspecao_itens_produto_id_fkey FOREIGN KEY (produto_id) REFERENCES public.produtos(id);

ALTER TABLE ONLY public.inspecao_itens
    ADD CONSTRAINT inspecao_itens_servico_id_fkey FOREIGN KEY (servico_id) REFERENCES public.servicos(id);

ALTER TABLE ONLY public.inspecoes_veiculos
    ADD CONSTRAINT inspecoes_veiculos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.inspecoes_veiculos
    ADD CONSTRAINT inspecoes_veiculos_ordem_servico_id_fkey FOREIGN KEY (ordem_servico_id) REFERENCES public.ordens_servico(id);

ALTER TABLE ONLY public.it_checklist
    ADD CONSTRAINT it_checklist_produto_id_fkey FOREIGN KEY (produto_id) REFERENCES public.produtos(id);

ALTER TABLE ONLY public.it_checklist
    ADD CONSTRAINT it_checklist_servico_id_fkey FOREIGN KEY (servico_id) REFERENCES public.servicos(id);

ALTER TABLE ONLY public.itens_cotacao
    ADD CONSTRAINT itens_cotacao_cotacao_id_fkey FOREIGN KEY (cotacao_id) REFERENCES public.cotacoes(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.itens_cotacao
    ADD CONSTRAINT itens_cotacao_ordem_servico_id_fkey FOREIGN KEY (ordem_servico_id) REFERENCES public.ordens_servico(id);

ALTER TABLE ONLY public.itens_cotacao
    ADD CONSTRAINT itens_cotacao_produto_id_fkey FOREIGN KEY (produto_id) REFERENCES public.produtos(id);

ALTER TABLE ONLY public.itens_devolvidos_fornecedor
    ADD CONSTRAINT itens_devolvidos_fornecedor_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.itens_devolvidos_fornecedor
    ADD CONSTRAINT itens_devolvidos_fornecedor_fornecedor_id_fkey FOREIGN KEY (fornecedor_id) REFERENCES public.fornecedores(id);

ALTER TABLE ONLY public.itens_devolvidos_fornecedor
    ADD CONSTRAINT itens_devolvidos_fornecedor_pedido_id_fkey FOREIGN KEY (pedido_id) REFERENCES public.pedidos_fornecedor(id);

ALTER TABLE ONLY public.itens_devolvidos_fornecedor
    ADD CONSTRAINT itens_devolvidos_fornecedor_produto_id_fkey FOREIGN KEY (produto_id) REFERENCES public.produtos(id);

ALTER TABLE ONLY public.itens_entregas_materiais
    ADD CONSTRAINT itens_entregas_materiais_entrega_id_fkey FOREIGN KEY (entrega_id) REFERENCES public.entregas_materiais(id);

ALTER TABLE ONLY public.itens_entregas_materiais
    ADD CONSTRAINT itens_entregas_materiais_item_entrega_origem_id_fkey FOREIGN KEY (item_entrega_origem_id) REFERENCES public.itens_entregas_materiais(id);

ALTER TABLE ONLY public.itens_entregas_materiais
    ADD CONSTRAINT itens_entregas_materiais_item_os_produto_id_fkey FOREIGN KEY (item_os_produto_id) REFERENCES public.itens_os_produtos(id);

ALTER TABLE ONLY public.itens_entregas_materiais
    ADD CONSTRAINT itens_entregas_materiais_ordem_servico_id_fkey FOREIGN KEY (ordem_servico_id) REFERENCES public.ordens_servico(id);

ALTER TABLE ONLY public.itens_entregas_materiais
    ADD CONSTRAINT itens_entregas_materiais_produto_id_fkey FOREIGN KEY (produto_id) REFERENCES public.produtos(id);

ALTER TABLE ONLY public.itens_kits_produtos_servicos
    ADD CONSTRAINT itens_kits_produtos_servicos_kit_id_fkey FOREIGN KEY (kit_id) REFERENCES public.kits_produtos_servicos(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.itens_kits_produtos_servicos
    ADD CONSTRAINT itens_kits_produtos_servicos_produto_id_fkey FOREIGN KEY (produto_id) REFERENCES public.produtos(id);

ALTER TABLE ONLY public.itens_kits_produtos_servicos
    ADD CONSTRAINT itens_kits_produtos_servicos_servico_id_fkey FOREIGN KEY (servico_id) REFERENCES public.servicos(id);

ALTER TABLE ONLY public.itens_lancamento_compra
    ADD CONSTRAINT itens_lancamento_compra_lancamento_id_fkey FOREIGN KEY (lancamento_id) REFERENCES public.lancamentos_compra(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.itens_lancamento_compra
    ADD CONSTRAINT itens_lancamento_compra_produto_id_fkey FOREIGN KEY (produto_id) REFERENCES public.produtos(id);

ALTER TABLE ONLY public.itens_proposta_orcamento
    ADD CONSTRAINT itens_proposta_orcamento_produto_id_fkey FOREIGN KEY (produto_id) REFERENCES public.produtos(id);

ALTER TABLE ONLY public.itens_proposta_orcamento
    ADD CONSTRAINT itens_proposta_orcamento_proposta_id_fkey FOREIGN KEY (proposta_id) REFERENCES public.propostas_orcamento(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.itens_proposta_orcamento
    ADD CONSTRAINT itens_proposta_orcamento_servico_id_fkey FOREIGN KEY (servico_id) REFERENCES public.servicos(id);

ALTER TABLE ONLY public.kits_produtos_servicos
    ADD CONSTRAINT kits_produtos_servicos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.lancamentos_compra
    ADD CONSTRAINT lancamentos_compra_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.lancamentos_compra
    ADD CONSTRAINT lancamentos_compra_fornecedor_id_fkey FOREIGN KEY (fornecedor_id) REFERENCES public.fornecedores(id);

ALTER TABLE ONLY public.meios_contato_fornecedor
    ADD CONSTRAINT meios_contato_fornecedor_contato_id_fkey FOREIGN KEY (contato_id) REFERENCES public.contatos_fornecedor(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.meios_contato_fornecedor
    ADD CONSTRAINT meios_contato_fornecedor_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.parcelas_lancamento_compra
    ADD CONSTRAINT parcelas_lancamento_compra_conta_bancaria_id_fkey FOREIGN KEY (conta_bancaria_id) REFERENCES public.contas_bancarias(id);

ALTER TABLE ONLY public.parcelas_lancamento_compra
    ADD CONSTRAINT parcelas_lancamento_compra_conta_pagar_id_fkey FOREIGN KEY (conta_pagar_id) REFERENCES public.fin_contas_pagar(id);

ALTER TABLE ONLY public.parcelas_lancamento_compra
    ADD CONSTRAINT parcelas_lancamento_compra_financeiro_id_fkey FOREIGN KEY (financeiro_id) REFERENCES public.financeiro_lancamento_compra(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.patio_ajustes_tempo
    ADD CONSTRAINT patio_ajustes_tempo_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.patio_ajustes_tempo
    ADD CONSTRAINT patio_ajustes_tempo_item_os_servico_id_fkey FOREIGN KEY (item_os_servico_id) REFERENCES public.itens_os_servicos(id);

ALTER TABLE ONLY public.patio_ajustes_tempo
    ADD CONSTRAINT patio_ajustes_tempo_tempo_execucao_id_fkey FOREIGN KEY (tempo_execucao_id) REFERENCES public.tempos_execucao(id);

ALTER TABLE ONLY public.patio_alerta_eventos
    ADD CONSTRAINT patio_alerta_eventos_alerta_id_fkey FOREIGN KEY (alerta_id) REFERENCES public.patio_alertas(id);

ALTER TABLE ONLY public.patio_alerta_eventos
    ADD CONSTRAINT patio_alerta_eventos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.patio_alertas
    ADD CONSTRAINT patio_alertas_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.patio_alertas
    ADD CONSTRAINT patio_alertas_ordem_servico_id_fkey FOREIGN KEY (ordem_servico_id) REFERENCES public.ordens_servico(id);

ALTER TABLE ONLY public.patio_atividade_eventos
    ADD CONSTRAINT patio_atividade_eventos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.patio_atividade_midias
    ADD CONSTRAINT patio_atividade_midias_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.patio_atividade_observacoes
    ADD CONSTRAINT patio_atividade_observacoes_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.patio_atividade_servicos
    ADD CONSTRAINT patio_atividade_servicos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.patio_atividades
    ADD CONSTRAINT patio_atividades_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.patio_diarios
    ADD CONSTRAINT patio_diarios_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.patio_situacoes
    ADD CONSTRAINT patio_situacoes_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.pesquisa_resposta_itens
    ADD CONSTRAINT pesquisa_resposta_itens_pergunta_id_fkey FOREIGN KEY (pergunta_id) REFERENCES public.it_questionario(id);

ALTER TABLE ONLY public.pesquisa_resposta_itens
    ADD CONSTRAINT pesquisa_resposta_itens_resposta_id_fkey FOREIGN KEY (resposta_id) REFERENCES public.pesquisa_respostas(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.pesquisa_respostas
    ADD CONSTRAINT pesquisa_respostas_cliente_id_fkey FOREIGN KEY (cliente_id) REFERENCES public.cliente(id);

ALTER TABLE ONLY public.pesquisa_respostas
    ADD CONSTRAINT pesquisa_respostas_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.pesquisa_respostas
    ADD CONSTRAINT pesquisa_respostas_questionario_id_fkey FOREIGN KEY (questionario_id) REFERENCES public.questionario(id);

ALTER TABLE ONLY public.precos_servico_empresa
    ADD CONSTRAINT precos_servico_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.precos_servico_empresa
    ADD CONSTRAINT precos_servico_empresa_servico_id_fkey FOREIGN KEY (servico_id) REFERENCES public.servicos(id);

ALTER TABLE ONLY public.preferencias_clientes_empresa
    ADD CONSTRAINT preferencias_clientes_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.preferencias_clientes_empresa
    ADD CONSTRAINT preferencias_clientes_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.preferencias_compras_empresa
    ADD CONSTRAINT preferencias_compras_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.preferencias_compras_empresa
    ADD CONSTRAINT preferencias_compras_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.preferencias_crm_empresa
    ADD CONSTRAINT preferencias_crm_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.preferencias_crm_empresa
    ADD CONSTRAINT preferencias_crm_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.preferencias_financeiras_empresa
    ADD CONSTRAINT preferencias_financeiras_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.preferencias_financeiras_empresa
    ADD CONSTRAINT preferencias_financeiras_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.preferencias_fiscais_empresa
    ADD CONSTRAINT preferencias_fiscais_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.preferencias_fiscais_empresa
    ADD CONSTRAINT preferencias_fiscais_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.preferencias_operacionais_empresa
    ADD CONSTRAINT preferencias_operacionais_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.preferencias_operacionais_empresa
    ADD CONSTRAINT preferencias_operacionais_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.preferencias_relatorios_empresa
    ADD CONSTRAINT preferencias_relatorios_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.preferencias_relatorios_empresa
    ADD CONSTRAINT preferencias_relatorios_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.preferencias_venda_direta_empresa
    ADD CONSTRAINT preferencias_venda_direta_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.preferencias_venda_direta_empresa
    ADD CONSTRAINT preferencias_venda_direta_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.produtos_fiscais
    ADD CONSTRAINT produtos_fiscais_produto_id_fkey FOREIGN KEY (produto_id) REFERENCES public.produtos(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.propostas_orcamento
    ADD CONSTRAINT propostas_orcamento_cliente_id_fkey FOREIGN KEY (cliente_id) REFERENCES public.cliente(id);

ALTER TABLE ONLY public.propostas_orcamento
    ADD CONSTRAINT propostas_orcamento_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.propostas_orcamento
    ADD CONSTRAINT propostas_orcamento_ordem_servico_id_fkey FOREIGN KEY (ordem_servico_id) REFERENCES public.ordens_servico(id);

ALTER TABLE ONLY public.propostas_orcamento
    ADD CONSTRAINT propostas_orcamento_veiculo_id_fkey FOREIGN KEY (veiculo_id) REFERENCES public.veiculos(id);

ALTER TABLE ONLY public.recomendacoes_cliente
    ADD CONSTRAINT recomendacoes_cliente_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.recomendacoes_cliente
    ADD CONSTRAINT recomendacoes_cliente_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.rh_epi_entregas
    ADD CONSTRAINT rh_epi_entregas_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.rh_epi_entregas
    ADD CONSTRAINT rh_epi_entregas_epi_id_fkey FOREIGN KEY (epi_id) REFERENCES public.rh_epis(id);

ALTER TABLE ONLY public.rh_epis
    ADD CONSTRAINT rh_epis_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.rh_funcionario_contato_meios
    ADD CONSTRAINT rh_funcionario_contato_meios_contato_id_fkey FOREIGN KEY (contato_id) REFERENCES public.rh_funcionario_contatos(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.rh_funcionario_contatos
    ADD CONSTRAINT rh_funcionario_contatos_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.seguradoras
    ADD CONSTRAINT seguradoras_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.seguradoras_os
    ADD CONSTRAINT seguradoras_os_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.seguradoras_os
    ADD CONSTRAINT seguradoras_os_ordem_servico_id_fkey FOREIGN KEY (ordem_servico_id) REFERENCES public.ordens_servico(id);

ALTER TABLE ONLY public.seguradoras_os
    ADD CONSTRAINT seguradoras_os_seguradora_id_fkey FOREIGN KEY (seguradora_id) REFERENCES public.seguradoras(id);

ALTER TABLE ONLY public.series_documentos_fiscais_empresa
    ADD CONSTRAINT series_documentos_fiscais_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.subareas_oficina
    ADD CONSTRAINT subareas_oficina_area_id_fkey FOREIGN KEY (area_id) REFERENCES public.departamentos_contabio(id);

ALTER TABLE ONLY public.subareas_oficina
    ADD CONSTRAINT subareas_oficina_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.subgrupos_pecas
    ADD CONSTRAINT subgrupos_pecas_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.tags_itens_ordem_servico_empresa
    ADD CONSTRAINT tags_itens_ordem_servico_empresa_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.tags_itens_ordem_servico_empresa
    ADD CONSTRAINT tags_itens_ordem_servico_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.termos_empresa
    ADD CONSTRAINT termos_empresa_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.termos_empresa
    ADD CONSTRAINT termos_empresa_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.trial_aceites_legais
    ADD CONSTRAINT trial_aceites_legais_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES public.empresa(id);

ALTER TABLE ONLY public.trial_aceites_legais
    ADD CONSTRAINT trial_aceites_legais_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.tributos_reforma_item_compra
    ADD CONSTRAINT tributos_reforma_item_compra_item_compra_id_fkey FOREIGN KEY (item_compra_id) REFERENCES public.itens_lancamento_compra(id) ON DELETE CASCADE;
