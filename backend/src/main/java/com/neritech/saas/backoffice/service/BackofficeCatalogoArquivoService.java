package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.dto.BackofficeCatalogoArquivoImportacaoRecebida;
import com.neritech.saas.backoffice.security.BackofficeIdentity;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.BatchPreparedStatementSetter;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.sql.Date;
import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class BackofficeCatalogoArquivoService {
    private static final int LOTE = 50;
    private final JdbcTemplate banco;
    private final BackofficeStepUpService stepUp;
    private final CatalogoVeiculosCsvParser parser = new CatalogoVeiculosCsvParser();

    @Transactional
    public BackofficeCatalogoArquivoImportacaoRecebida receber(MultipartFile arquivo, boolean publicarNoCadastro,
                                                                String senhaAtual, BackofficeIdentity admin) {
        if (arquivo == null || arquivo.isEmpty()) throw erro(HttpStatus.BAD_REQUEST, "Selecione o CSV da carga de veículos.");
        if (arquivo.getSize() > 10L * 1024 * 1024) throw erro(HttpStatus.BAD_REQUEST, "O CSV deve ter no máximo 10 MB.");
        String nome = nomeSeguro(arquivo.getOriginalFilename());
        if (!nome.toLowerCase(Locale.ROOT).endsWith(".csv")) throw erro(HttpStatus.BAD_REQUEST, "Envie um arquivo com extensão .csv.");
        List<CatalogoVeiculosCsvParser.Linha> linhas;
        byte[] bytes;
        try {
            bytes = arquivo.getBytes();
            linhas = parser.parse(bytes);
        } catch (java.io.IOException ex) {
            throw erro(HttpStatus.BAD_REQUEST, "Não foi possível ler o arquivo enviado.");
        }
        long fonteId;
        try {
            fonteId = banco.queryForObject("""
                    select id from catalogo_fontes
                    where codigo = 'IMPORTACAO_AUTORIZADA' and ativo = true
                      and situacao_licenca = 'VALIDADA' and validado_em is not null
                    for update
                    """, Long.class);
        } catch (EmptyResultDataAccessException indisponivel) {
            throw erro(HttpStatus.CONFLICT,
                    "A fonte de importação autorizada está bloqueada até a licença ser validada.");
        }
        stepUp.validarSenhaAtual(admin.id(), senhaAtual);
        Long ativa = banco.queryForObject("""
                select count(*) from catalogo_importacoes
                where fonte_id = ? and tipo_veiculo_id is null
                  and status in ('AGUARDANDO', 'EXECUTANDO', 'PAUSADA', 'CANCELANDO')
                """, Long.class, fonteId);
        if (ativa != null && ativa > 0) throw erro(HttpStatus.CONFLICT,
                "Já existe uma atualização em andamento para esta fonte.");

        UUID id = UUID.randomUUID();
        String sha = sha256(bytes);
        banco.update("""
                insert into catalogo_importacoes
                    (id, fonte_id, status, etapa, checkpoint, descobertos, criada_por,
                     arquivo_nome, arquivo_sha256, arquivo_tamanho_bytes, publicar_no_cadastro)
                values (?, ?, 'AGUARDANDO', 'VALIDACAO_CONCLUIDA', 'Aguardando processamento em lotes', ?, ?, ?, ?, ?, ?)
                """, id, fonteId, linhas.size(), admin.id(), nome, sha, bytes.length, publicarNoCadastro);
        banco.batchUpdate("""
                insert into catalogo_importacao_linhas_arquivo
                    (importacao_id, numero_linha, tipo_codigo, tipo_nome, marca_codigo, marca_nome,
                     modelo_codigo, modelo_nome, versao_codigo, versao_nome, combustivel_codigo,
                     combustivel_nome, ano_codigo, codigo_fipe, descricao, ano_modelo, competencia, preco)
                values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, new BatchPreparedStatementSetter() {
            @Override public void setValues(PreparedStatement ps, int index) throws SQLException {
                String[] v = linhas.get(index).valores();
                ps.setObject(1, id); ps.setLong(2, linhas.get(index).numero());
                ps.setString(3, v[0]); ps.setString(4, v[1]); ps.setString(5, v[2]); ps.setString(6, v[3]);
                ps.setString(7, v[4]); ps.setString(8, v[5]); ps.setString(9, nulo(v[6])); ps.setString(10, nulo(v[7]));
                ps.setString(11, nulo(v[8])); ps.setString(12, nulo(v[9])); ps.setString(13, v[10]);
                ps.setString(14, nulo(v[11])); ps.setString(15, v[12]); ps.setInt(16, Integer.parseInt(v[13]));
                if (v[14].isBlank()) ps.setDate(17, null); else ps.setDate(17, Date.valueOf(LocalDate.parse(v[14])));
                if (v[15].isBlank()) ps.setBigDecimal(18, null); else ps.setBigDecimal(18, new java.math.BigDecimal(v[15]));
            }
            @Override public int getBatchSize() { return linhas.size(); }
        });
        banco.update("""
                insert into auditoria_backoffice (administrador_id, acao, recurso, recurso_id, resultado, justificativa)
                values (?, 'ENVIAR_CARGA_CATALOGO_CSV', 'CATALOGO_IMPORTACAO', ?, 'SUCESSO', ?)
                """, admin.id(), id.toString(), "Arquivo " + nome + ", SHA-256 " + sha + ", " + linhas.size()
                + " linhas validadas; publicação no cadastro=" + publicarNoCadastro + ".");
        return new BackofficeCatalogoArquivoImportacaoRecebida(id, nome, sha, linhas.size(), publicarNoCadastro, "AGUARDANDO");
    }

    /** Reserva uma única linha com lock de banco, permitindo mais de uma instância do backend. */
    @Transactional
    public Long reivindicarProximaLinha() {
        recuperarReservasExpiradas();
        Long id;
        try {
            id = banco.queryForObject("""
                    select l.id from catalogo_importacao_linhas_arquivo l
                    join catalogo_importacoes i on i.id = l.importacao_id
                    where l.status = 'AGUARDANDO' and l.proxima_tentativa_em <= current_timestamp
                      and i.status in ('AGUARDANDO', 'EXECUTANDO')
                    order by i.iniciada_em, l.id
                    limit 1 for update of l skip locked
                    """, Long.class);
        } catch (EmptyResultDataAccessException nenhuma) { return null; }
        banco.update("update catalogo_importacao_linhas_arquivo set status='PROCESSANDO', tentativas=tentativas+1, proxima_tentativa_em=current_timestamp + interval '10 minutes' where id=?", id);
        banco.update("update catalogo_importacoes set status='EXECUTANDO', etapa='PROCESSANDO_ARQUIVO' where id=(select importacao_id from catalogo_importacao_linhas_arquivo where id=?) and status='AGUARDANDO'", id);
        return id;
    }

    private void recuperarReservasExpiradas() {
        List<StaleLinha> expiradas = banco.query("""
                select id, importacao_id, numero_linha, ano_codigo, tentativas
                from catalogo_importacao_linhas_arquivo
                where status='PROCESSANDO' and proxima_tentativa_em < current_timestamp
                order by id limit 50 for update skip locked
                """, (rs, row) -> new StaleLinha(rs.getLong("id"), rs.getObject("importacao_id", UUID.class),
                rs.getLong("numero_linha"), rs.getString("ano_codigo"), rs.getInt("tentativas")));
        for (StaleLinha linha : expiradas) {
            if (linha.tentativas() < 3) {
                banco.update("update catalogo_importacao_linhas_arquivo set status='AGUARDANDO', proxima_tentativa_em=current_timestamp where id=?", linha.id());
                continue;
            }
            String motivo = "A execução foi interrompida após três tentativas.";
            banco.update("update catalogo_importacao_linhas_arquivo set status='FALHA', mensagem=? where id=?", motivo, linha.id());
            banco.update("insert into catalogo_importacao_itens (importacao_id, numero_linha, codigo_externo, status, mensagem) values (?, ?, ?, 'ERRO', ?)",
                    linha.importacaoId(), linha.numeroLinha(), linha.anoCodigo(), motivo);
            banco.update("update catalogo_importacoes set processados=processados+1, com_erro=com_erro+1, checkpoint=?, ultimo_erro=? where id=?",
                    "linha=" + linha.numeroLinha(), motivo, linha.importacaoId());
            concluirSeFinalizada(linha.importacaoId());
        }
    }

    @Transactional
    public void processarLinha(long linhaId) {
        LinhaImportacao l;
        try {
            l = banco.queryForObject("""
                    select l.*, i.fonte_id, i.publicar_no_cadastro
                    from catalogo_importacao_linhas_arquivo l join catalogo_importacoes i on i.id=l.importacao_id
                    where l.id=? and l.status='PROCESSANDO' and i.status='EXECUTANDO'
                    for update of l
                    """, (rs, row) -> new LinhaImportacao(rs.getLong("id"), rs.getObject("importacao_id", UUID.class),
                    rs.getLong("numero_linha"), rs.getLong("fonte_id"), rs.getBoolean("publicar_no_cadastro"),
                    rs.getString("tipo_codigo"), rs.getString("tipo_nome"), rs.getString("marca_codigo"),
                    rs.getString("marca_nome"), rs.getString("modelo_codigo"), rs.getString("modelo_nome"),
                    rs.getString("versao_codigo"), rs.getString("versao_nome"), rs.getString("combustivel_codigo"),
                    rs.getString("combustivel_nome"), rs.getString("ano_codigo"), rs.getString("codigo_fipe"),
                    rs.getString("descricao"), rs.getInt("ano_modelo"), rs.getDate("competencia") == null ? null : rs.getDate("competencia").toLocalDate(),
                    rs.getBigDecimal("preco")), linhaId);
        } catch (EmptyResultDataAccessException ignorada) { return; }

        boolean anoExistia = Boolean.TRUE.equals(banco.queryForObject("""
                select exists(select 1 from catalogo_anos_modelo where fonte_id=? and codigo_fonte=?
                  and modelo_id in (select id from catalogo_modelos where fonte_id=? and codigo_fonte=?))
                """, Boolean.class, l.fonteId(), l.anoCodigo(), l.fonteId(), l.modeloCodigo()));
        long tipoId = upsert("""
                insert into catalogo_tipos_veiculo (fonte_id, codigo_fonte, nome, ativo) values (?, ?, ?, true)
                on conflict (fonte_id, codigo_fonte) do update set nome=excluded.nome, ativo=true returning id
                """, l.fonteId(), l.tipoCodigo(), l.tipoNome());
        long marcaId = upsert("""
                insert into catalogo_marcas (tipo_veiculo_id, fonte_id, codigo_fonte, nome, situacao, revisao, atualizada_em)
                values (?, ?, ?, ?, 'ATIVO', case when ? then 'APROVADA' else 'PENDENTE' end, current_timestamp)
                on conflict (fonte_id, tipo_veiculo_id, codigo_fonte) do update set nome=excluded.nome, situacao='ATIVO',
                  revisao=case when ? then 'APROVADA' else catalogo_marcas.revisao end, atualizada_em=current_timestamp
                returning id
                """, tipoId, l.fonteId(), l.marcaCodigo(), l.marcaNome(), l.publicar(), l.publicar());
        long modeloId = upsert("""
                insert into catalogo_modelos (marca_id, fonte_id, codigo_fonte, nome, situacao, revisao, atualizada_em)
                values (?, ?, ?, ?, 'ATIVO', case when ? then 'APROVADA' else 'PENDENTE' end, current_timestamp)
                on conflict (fonte_id, marca_id, codigo_fonte) do update set nome=excluded.nome, situacao='ATIVO',
                  revisao=case when ? then 'APROVADA' else catalogo_modelos.revisao end, atualizada_em=current_timestamp
                returning id
                """, marcaId, l.fonteId(), l.modeloCodigo(), l.modeloNome(), l.publicar(), l.publicar());
        Long versaoId = null;
        if (l.versaoCodigo() != null) {
            versaoId = upsert("""
                    insert into catalogo_versoes (modelo_id, fonte_id, codigo_fonte, nome, situacao, revisao, atualizada_em)
                    values (?, ?, ?, ?, 'ATIVO', case when ? then 'APROVADA' else 'PENDENTE' end, current_timestamp)
                    on conflict (fonte_id, modelo_id, codigo_fonte) do update set nome=excluded.nome, situacao='ATIVO',
                      revisao=case when ? then 'APROVADA' else catalogo_versoes.revisao end, atualizada_em=current_timestamp
                    returning id
                    """, modeloId, l.fonteId(), l.versaoCodigo(), l.versaoNome(), l.publicar(), l.publicar());
        }
        Long combustivelId = null;
        if (l.combustivelCodigo() != null) combustivelId = upsert("""
                insert into catalogo_combustiveis (fonte_id, codigo_fonte, nome, ativo) values (?, ?, ?, true)
                on conflict (fonte_id, codigo_fonte) do update set nome=excluded.nome, ativo=true returning id
                """, l.fonteId(), l.combustivelCodigo(), l.combustivelNome());
        long anoId = upsert("""
                insert into catalogo_anos_modelo (modelo_id, versao_id, combustivel_id, fonte_id, codigo_fonte,
                    codigo_fipe, descricao, ano_modelo, situacao, revisao, atualizada_em)
                values (?, ?, ?, ?, ?, ?, ?, ?, 'ATIVO', case when ? then 'APROVADA' else 'PENDENTE' end, current_timestamp)
                on conflict (fonte_id, modelo_id, codigo_fonte) do update set versao_id=excluded.versao_id,
                    combustivel_id=excluded.combustivel_id, codigo_fipe=excluded.codigo_fipe, descricao=excluded.descricao,
                    ano_modelo=excluded.ano_modelo, situacao='ATIVO',
                    revisao=case when ? then 'APROVADA' else catalogo_anos_modelo.revisao end,
                    atualizada_em=current_timestamp returning id
                """, modeloId, versaoId, combustivelId, l.fonteId(), l.anoCodigo(), l.codigoFipe(), l.descricao(),
                l.anoModelo(), l.publicar(), l.publicar());
        if (l.competencia() != null) banco.update("""
                insert into catalogo_precos_fipe (ano_modelo_id, competencia, valor, moeda)
                values (?, ?, ?, 'BRL') on conflict (ano_modelo_id, competencia)
                do update set valor=excluded.valor, coletado_em=current_timestamp
                """, anoId, Date.valueOf(l.competencia()), l.preco());

        String resultado = anoExistia ? "ATUALIZADO" : "INSERIDO";
        banco.update("insert into catalogo_importacao_itens (importacao_id, numero_linha, codigo_externo, status, mensagem) values (?, ?, ?, ?, ?)",
                l.importacaoId(), l.numeroLinha(), l.anoCodigo(), resultado,
                l.publicar() ? "Registro liberado para o cadastro após confirmação administrativa." : "Registro importado pendente de aprovação.");
        banco.update("update catalogo_importacao_linhas_arquivo set status='CONCLUIDA', mensagem=null where id=?", linhaId);
        banco.update("""
                update catalogo_importacoes set processados=processados+1, inseridos=inseridos+?, atualizados=atualizados+?,
                    checkpoint=?, ultimo_erro=null
                where id=? and status='EXECUTANDO'
                """, anoExistia ? 0 : 1, anoExistia ? 1 : 0, "linha=" + l.numeroLinha(), l.importacaoId());
        concluirSeFinalizada(l.importacaoId());
    }

    @Transactional
    public void registrarFalha(long linhaId, String motivo) {
        FalhaLinha linha;
        try {
            linha = banco.queryForObject("select importacao_id, numero_linha, ano_codigo, tentativas from catalogo_importacao_linhas_arquivo where id=? and status='PROCESSANDO' for update",
                    (rs, row) -> new FalhaLinha(rs.getObject("importacao_id", UUID.class), rs.getLong("numero_linha"), rs.getString("ano_codigo"), rs.getInt("tentativas")), linhaId);
        } catch (EmptyResultDataAccessException ignorada) { return; }
        String mensagem = limitar(motivo == null || motivo.isBlank() ? "Falha ao processar o registro." : motivo, 1000);
        if (linha.tentativas() < 3) {
            banco.update("update catalogo_importacao_linhas_arquivo set status='AGUARDANDO', mensagem=?, proxima_tentativa_em=current_timestamp + (? * interval '10 seconds') where id=?",
                    mensagem, linha.tentativas(), linhaId);
            banco.update("update catalogo_importacoes set status='EXECUTANDO', ultimo_erro=? where id=?", mensagem, linha.importacaoId());
            return;
        }
        banco.update("update catalogo_importacao_linhas_arquivo set status='FALHA', mensagem=? where id=?", mensagem, linhaId);
        banco.update("insert into catalogo_importacao_itens (importacao_id, numero_linha, codigo_externo, status, mensagem) values (?, ?, ?, 'ERRO', ?)",
                linha.importacaoId(), linha.numeroLinha(), linha.anoCodigo(), mensagem);
        banco.update("update catalogo_importacoes set processados=processados+1, com_erro=com_erro+1, checkpoint=?, ultimo_erro=? where id=?",
                "linha=" + linha.numeroLinha(), mensagem, linha.importacaoId());
        concluirSeFinalizada(linha.importacaoId());
    }

    private void concluirSeFinalizada(UUID importacaoId) {
        Long pendentes = banco.queryForObject("select count(*) from catalogo_importacao_linhas_arquivo where importacao_id=? and status in ('AGUARDANDO','PROCESSANDO')", Long.class, importacaoId);
        if (pendentes != null && pendentes == 0) banco.update("""
                update catalogo_importacoes set status=case when com_erro > 0 then 'FALHA' else 'CONCLUIDA' end,
                    etapa=case when com_erro > 0 then 'CONCLUIDA_COM_ERROS' else 'CONCLUIDA' end,
                    concluida_em=current_timestamp, checkpoint='Carga concluída'
                where id=? and status in ('AGUARDANDO','EXECUTANDO')
                """, importacaoId);
    }

    private long upsert(String sql, Object... args) {
        Long id = banco.queryForObject(sql, Long.class, args);
        if (id == null) throw new IllegalStateException("O catálogo não retornou o identificador do registro atualizado.");
        return id;
    }

    private String nomeSeguro(String original) {
        String valor = original == null ? "" : original.replace('\\', '/');
        valor = valor.substring(valor.lastIndexOf('/') + 1).trim();
        if (valor.isBlank() || valor.length() > 120 || valor.contains("..") || valor.chars().anyMatch(Character::isISOControl)) {
            throw erro(HttpStatus.BAD_REQUEST, "Nome do arquivo inválido.");
        }
        return valor;
    }

    private String sha256(byte[] bytes) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes)); }
        catch (java.security.NoSuchAlgorithmException ex) { throw new IllegalStateException("SHA-256 indisponível.", ex); }
    }

    private String nulo(String value) { return value == null || value.isBlank() ? null : value; }
    private String limitar(String value, int tamanho) { return value.length() <= tamanho ? value : value.substring(0, tamanho); }
    private ResponseStatusException erro(HttpStatus estado, String mensagem) { return new ResponseStatusException(estado, mensagem); }

    private record LinhaImportacao(long id, UUID importacaoId, long numeroLinha, long fonteId, boolean publicar,
                                  String tipoCodigo, String tipoNome, String marcaCodigo, String marcaNome,
                                  String modeloCodigo, String modeloNome, String versaoCodigo, String versaoNome,
                                  String combustivelCodigo, String combustivelNome, String anoCodigo, String codigoFipe,
                                  String descricao, int anoModelo, LocalDate competencia, java.math.BigDecimal preco) {}
    private record FalhaLinha(UUID importacaoId, long numeroLinha, String anoCodigo, int tentativas) {}
    private record StaleLinha(long id, UUID importacaoId, long numeroLinha, String anoCodigo, int tentativas) {}
}
