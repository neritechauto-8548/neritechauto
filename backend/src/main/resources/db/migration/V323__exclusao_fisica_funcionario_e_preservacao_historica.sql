-- Exclusão física do cadastro sem apagar registros operacionais que apontam para o funcionário.
-- Referências históricas passam a guardar o nome e ficam sem FK após a exclusão.

ALTER TABLE avaliacoes_funcionarios ADD COLUMN IF NOT EXISTS nome_avaliador VARCHAR(255);
UPDATE avaliacoes_funcionarios a
SET nome_avaliador = f.nome_completo
FROM funcionarios f
WHERE a.avaliador_id = f.id AND a.nome_avaliador IS NULL;
ALTER TABLE avaliacoes_funcionarios ALTER COLUMN avaliador_id DROP NOT NULL;
ALTER TABLE avaliacoes_funcionarios DROP CONSTRAINT IF EXISTS fk_avaliacoes_avaliador;
ALTER TABLE avaliacoes_funcionarios ADD CONSTRAINT fk_avaliacoes_avaliador
    FOREIGN KEY (avaliador_id) REFERENCES funcionarios(id) ON DELETE SET NULL;

ALTER TABLE ferias_funcionarios ADD COLUMN IF NOT EXISTS nome_substituto VARCHAR(255);
UPDATE ferias_funcionarios x
SET nome_substituto = f.nome_completo
FROM funcionarios f
WHERE x.substituido_por = f.id AND x.nome_substituto IS NULL;
ALTER TABLE ferias_funcionarios DROP CONSTRAINT IF EXISTS fk_ferias_substituto;
ALTER TABLE ferias_funcionarios ADD CONSTRAINT fk_ferias_substituto
    FOREIGN KEY (substituido_por) REFERENCES funcionarios(id) ON DELETE SET NULL;

ALTER TABLE fin_comissoes_funcionarios ADD COLUMN IF NOT EXISTS nome_funcionario VARCHAR(255);
UPDATE fin_comissoes_funcionarios x
SET nome_funcionario = f.nome_completo
FROM funcionarios f
WHERE x.funcionario_id = f.id AND x.nome_funcionario IS NULL;
ALTER TABLE fin_comissoes_funcionarios DROP CONSTRAINT IF EXISTS fk_fin_comissoes_funcionario;
ALTER TABLE fin_comissoes_funcionarios ADD CONSTRAINT fk_fin_comissoes_funcionario
    FOREIGN KEY (funcionario_id) REFERENCES funcionarios(id) ON DELETE SET NULL;

ALTER TABLE gar_reclamacoes_garantia ADD COLUMN IF NOT EXISTS nome_tecnico_responsavel VARCHAR(255);
UPDATE gar_reclamacoes_garantia x
SET nome_tecnico_responsavel = f.nome_completo
FROM funcionarios f
WHERE x.tecnico_responsavel_id = f.id AND x.nome_tecnico_responsavel IS NULL;
ALTER TABLE gar_reclamacoes_garantia DROP CONSTRAINT IF EXISTS fk_reclamacoes_tecnico;
ALTER TABLE gar_reclamacoes_garantia ADD CONSTRAINT fk_reclamacoes_tecnico
    FOREIGN KEY (tecnico_responsavel_id) REFERENCES funcionarios(id) ON DELETE SET NULL;

ALTER TABLE gar_resolucoes_garantia ADD COLUMN IF NOT EXISTS nome_funcionario_executor VARCHAR(255);
UPDATE gar_resolucoes_garantia x
SET nome_funcionario_executor = f.nome_completo
FROM funcionarios f
WHERE x.funcionario_executor_id = f.id AND x.nome_funcionario_executor IS NULL;
ALTER TABLE gar_resolucoes_garantia DROP CONSTRAINT IF EXISTS fk_resolucoes_funcionario;
ALTER TABLE gar_resolucoes_garantia ADD CONSTRAINT fk_resolucoes_funcionario
    FOREIGN KEY (funcionario_executor_id) REFERENCES funcionarios(id) ON DELETE SET NULL;

ALTER TABLE logs_sistema ADD COLUMN IF NOT EXISTS nome_responsavel_resolucao VARCHAR(255);
UPDATE logs_sistema x
SET nome_responsavel_resolucao = f.nome_completo
FROM funcionarios f
WHERE x.responsavel_resolucao = f.id AND x.nome_responsavel_resolucao IS NULL;
ALTER TABLE logs_sistema DROP CONSTRAINT IF EXISTS fk_logs_sistema_responsavel;
ALTER TABLE logs_sistema ADD CONSTRAINT fk_logs_sistema_responsavel
    FOREIGN KEY (responsavel_resolucao) REFERENCES funcionarios(id) ON DELETE SET NULL;

ALTER TABLE treinamentos ADD COLUMN IF NOT EXISTS nome_instrutor_funcionario VARCHAR(255);
UPDATE treinamentos x
SET nome_instrutor_funcionario = f.nome_completo
FROM funcionarios f
WHERE x.instrutor_interno_id = f.id AND x.nome_instrutor_funcionario IS NULL;
ALTER TABLE treinamentos DROP CONSTRAINT IF EXISTS fk_treinamentos_instrutor;
ALTER TABLE treinamentos ADD CONSTRAINT fk_treinamentos_instrutor
    FOREIGN KEY (instrutor_interno_id) REFERENCES funcionarios(id) ON DELETE SET NULL;

-- O histórico de entrega de EPIs permanece disponível mesmo após a remoção do cadastro.
ALTER TABLE rh_epi_entregas ADD COLUMN IF NOT EXISTS nome_funcionario VARCHAR(255);
UPDATE rh_epi_entregas x
SET nome_funcionario = f.nome_completo
FROM funcionarios f
WHERE x.funcionario_id = f.id AND x.nome_funcionario IS NULL;
ALTER TABLE rh_epi_entregas ALTER COLUMN funcionario_id DROP NOT NULL;
ALTER TABLE rh_epi_entregas DROP CONSTRAINT IF EXISTS rh_epi_entregas_funcionario_id_fkey;
ALTER TABLE rh_epi_entregas ADD CONSTRAINT fk_rh_epi_entregas_funcionario
    FOREIGN KEY (funcionario_id) REFERENCES funcionarios(id) ON DELETE SET NULL;

-- Referências operacionais sem FK também são preservadas com identificação nominal.
ALTER TABLE tempos_execucao ADD COLUMN IF NOT EXISTS nome_funcionario VARCHAR(255);
UPDATE tempos_execucao x
SET nome_funcionario = f.nome_completo
FROM funcionarios f
WHERE x.funcionario_id = f.id AND x.nome_funcionario IS NULL;

ALTER TABLE fin_fluxo_caixa ADD COLUMN IF NOT EXISTS nome_funcionario VARCHAR(255);
UPDATE fin_fluxo_caixa x
SET nome_funcionario = f.nome_completo
FROM funcionarios f
WHERE x.funcionario_id = f.id AND x.nome_funcionario IS NULL;

ALTER TABLE agd_disponibilidade_agenda ADD COLUMN IF NOT EXISTS nome_funcionario VARCHAR(255);
UPDATE agd_disponibilidade_agenda x
SET nome_funcionario = f.nome_completo
FROM funcionarios f
WHERE x.funcionario_id = f.id AND x.nome_funcionario IS NULL;
ALTER TABLE agd_disponibilidade_agenda ALTER COLUMN funcionario_id DROP NOT NULL;

ALTER TABLE agd_bloqueios_agenda ADD COLUMN IF NOT EXISTS nome_funcionario VARCHAR(255);
UPDATE agd_bloqueios_agenda x
SET nome_funcionario = f.nome_completo
FROM funcionarios f
WHERE x.funcionario_id = f.id AND x.nome_funcionario IS NULL;

-- Contatos pessoais pertencem ao cadastro e são removidos junto dele.
ALTER TABLE rh_funcionario_contatos DROP CONSTRAINT IF EXISTS rh_funcionario_contatos_funcionario_id_fkey;
ALTER TABLE rh_funcionario_contatos ADD CONSTRAINT fk_rh_funcionario_contatos_funcionario
    FOREIGN KEY (funcionario_id) REFERENCES funcionarios(id) ON DELETE CASCADE;
