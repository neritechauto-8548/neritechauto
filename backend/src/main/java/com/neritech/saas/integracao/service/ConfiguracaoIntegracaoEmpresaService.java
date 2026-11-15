package com.neritech.saas.integracao.service;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ConfiguracaoIntegracaoEmpresaService {
    private static final List<String> INTEGRACOES_CONFIGURAVEIS = List.of("AUDATEX_WEB", "IMPORTACAO_CILIA");
    private final JdbcTemplate banco;
    private final UsuarioRepository usuarios;
    private final String chaveBase64;

    public ConfiguracaoIntegracaoEmpresaService(JdbcTemplate banco, UsuarioRepository usuarios,
            @Value("${neritech.criptografia.chave:${NERITECH_CHAVE_CRIPTOGRAFIA:}}") String chaveBase64) {
        this.banco = banco;
        this.usuarios = usuarios;
        this.chaveBase64 = chaveBase64;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listar() {
        long empresa = TenantAccess.requireCurrent();
        return banco.query("select c.integracao, c.versao, c.atualizada_em, (s.segredo_cifrado is not null) configurada, " +
                "c.area_funilaria_id,c.area_vidracaria_id,c.area_tapecaria_id,c.area_eletrica_id,c.area_mecanica_id " +
                "from (select unnest(array['AUDATEX_WEB','IMPORTACAO_CILIA']) integracao) x " +
                "left join configuracoes_conectores_empresa c on c.empresa_id=? and c.integracao=x.integracao " +
                "left join segredos_conectores_empresa s on s.empresa_id=c.empresa_id and s.integracao=c.integracao order by x.integracao",
            (rs, n) -> {
                Map<String, Object> resposta = new java.util.LinkedHashMap<>();
                resposta.put("integracao", rs.getString("integracao")); resposta.put("configurada", rs.getBoolean("configurada"));
                resposta.put("versao", rs.getObject("versao") == null ? 0 : rs.getInt("versao"));
                resposta.put("atualizadaEm", rs.getTimestamp("atualizada_em") == null ? "" : rs.getTimestamp("atualizada_em").toLocalDateTime().toString());
                resposta.put("areaFunilariaId", rs.getObject("area_funilaria_id")); resposta.put("areaVidracariaId", rs.getObject("area_vidracaria_id"));
                resposta.put("areaTapecariaId", rs.getObject("area_tapecaria_id")); resposta.put("areaEletricaId", rs.getObject("area_eletrica_id"));
                resposta.put("areaMecanicaId", rs.getObject("area_mecanica_id")); return resposta;
            }, empresa);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> empresaAtual() {
        long empresa = TenantAccess.requireCurrent();
        return banco.query("select coalesce(nullif(trim(nome_fantasia),''),razao_social) nome, cnpj from empresa where id=?",
            rs -> {
                if (!rs.next()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Empresa autenticada não encontrada.");
                return Map.of("nome", rs.getString("nome"), "cnpj", rs.getString("cnpj"));
            }, empresa);
    }

    @Transactional
    public Map<String, Object> salvar(String integracao, RequisicaoConfiguracao pedido) {
        validarIntegracao(integracao);
        if (pedido == null || pedido.token() == null || pedido.token().isBlank() || pedido.token().length() > 4096)
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Informe um token válido.");
        long empresa = TenantAccess.requireCurrent();
        validarArea(empresa, pedido.areaFunilariaId()); validarArea(empresa, pedido.areaVidracariaId());
        validarArea(empresa, pedido.areaTapecariaId()); validarArea(empresa, pedido.areaEletricaId()); validarArea(empresa, pedido.areaMecanicaId());
        var autenticacao = SecurityContextHolder.getContext().getAuthentication();
        var usuario = autenticacao == null ? java.util.Optional.<com.neritech.saas.gestaoUsuarios.domain.Usuario>empty()
            : usuarios.findByEmailIgnoreCaseAndEmpresaId(autenticacao.getName(), empresa);
        if (usuario.isEmpty()) throw new AccessDeniedException("Usuário autenticado inválido para a empresa");
        byte[] tokenCifrado = cifrar(pedido.token().trim().getBytes(StandardCharsets.UTF_8));
        banco.update("insert into configuracoes_conectores_empresa(empresa_id,integracao,configurada_por,versao,area_funilaria_id,area_vidracaria_id,area_tapecaria_id,area_eletrica_id,area_mecanica_id) values(?,?,?,0,?,?,?,?,?) " +
            "on conflict(empresa_id,integracao) do update set configurada_por=excluded.configurada_por, " +
            "versao=configuracoes_conectores_empresa.versao+1, atualizada_em=current_timestamp, area_funilaria_id=excluded.area_funilaria_id, " +
            "area_vidracaria_id=excluded.area_vidracaria_id, area_tapecaria_id=excluded.area_tapecaria_id, area_eletrica_id=excluded.area_eletrica_id, area_mecanica_id=excluded.area_mecanica_id",
            empresa, integracao, usuario.get().getId(), pedido.areaFunilariaId(), pedido.areaVidracariaId(), pedido.areaTapecariaId(), pedido.areaEletricaId(), pedido.areaMecanicaId());
        banco.update("insert into segredos_conectores_empresa(empresa_id,integracao,segredo_cifrado,atualizado_em) values(?,?,?,current_timestamp) " +
            "on conflict(empresa_id,integracao) do update set segredo_cifrado=excluded.segredo_cifrado, atualizado_em=current_timestamp",
            empresa, integracao, tokenCifrado);
        banco.update("insert into logs_alteracoes (empresa_id,tabela_afetada,registro_id,operacao,campos_alterados,valores_novos,usuario_responsavel,contexto_operacao,data_alteracao) " +
            "select ?, 'configuracoes_conectores_empresa', c.id, 'UPDATE', '[\"token\"]', '[\"[PROTEGIDO]\"]', ?, 'INTEGRACAO-001', current_timestamp " +
            "from configuracoes_conectores_empresa c where c.empresa_id=? and c.integracao=?",
            empresa, usuario.get().getId(), empresa, integracao);
        return Map.of("integracao", integracao, "configurada", true, "estado", "CADASTRADA");
    }

    private void validarIntegracao(String integracao) {
        if (!INTEGRACOES_CONFIGURAVEIS.contains(integracao))
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Integração não configurável nesta tela.");
    }

    private void validarArea(long empresa, Long areaId) {
        if (areaId != null && banco.queryForObject("select count(*) from departamentos_contabio where empresa_id=? and id=? and ativo", Integer.class, empresa, areaId) == 0)
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Uma das áreas selecionadas não está disponível para esta empresa.");
    }

    private byte[] cifrar(byte[] texto) {
        try {
            byte[] chave = Base64.getDecoder().decode(chaveBase64 == null ? "" : chaveBase64);
            if (chave.length != 32) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                "A chave de proteção de dados não está configurada corretamente no servidor.");
            byte[] iv = new byte[12]; new SecureRandom().nextBytes(iv);
            Cipher cifra = Cipher.getInstance("AES/GCM/NoPadding");
            cifra.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(chave, "AES"), new GCMParameterSpec(128, iv));
            byte[] protegido = cifra.doFinal(texto); byte[] saida = new byte[iv.length + protegido.length];
            System.arraycopy(iv, 0, saida, 0, iv.length); System.arraycopy(protegido, 0, saida, iv.length, protegido.length);
            return saida;
        } catch (ResponseStatusException falha) { throw falha; }
        catch (Exception falha) { throw new IllegalStateException("Falha ao proteger credencial de integração", falha); }
    }

    public record RequisicaoConfiguracao(String token, Long areaFunilariaId, Long areaVidracariaId,
            Long areaTapecariaId, Long areaEletricaId, Long areaMecanicaId) {}
}
