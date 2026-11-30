package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.dto.BackofficePerfilAcesso;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class BackofficePerfisService {
    private final JdbcTemplate banco;

    @Transactional(readOnly = true)
    public List<BackofficePerfilAcesso> listar() {
        List<Map<String, Object>> linhas = banco.queryForList("""
                select perfil.codigo as perfil_codigo, perfil.nome as perfil_nome,
                       permissao.codigo as permissao_codigo, permissao.descricao as permissao_descricao
                from perfis_backoffice perfil
                left join perfis_permissoes_backoffice vinculacao on vinculacao.perfil_id = perfil.id
                left join permissoes_backoffice permissao on permissao.id = vinculacao.permissao_id
                order by perfil.nome, permissao.codigo
                """);
        Map<String, List<BackofficePerfilAcesso.Permissao>> permissoesPorPerfil = new LinkedHashMap<>();
        Map<String, String> nomesPorPerfil = new LinkedHashMap<>();
        for (Map<String, Object> linha : linhas) {
            String codigoPerfil = (String) linha.get("perfil_codigo");
            nomesPorPerfil.putIfAbsent(codigoPerfil, (String) linha.get("perfil_nome"));
            permissoesPorPerfil.computeIfAbsent(codigoPerfil, ignorado -> new ArrayList<>());
            String codigoPermissao = (String) linha.get("permissao_codigo");
            if (codigoPermissao != null && !codigoPermissao.isBlank()) {
                permissoesPorPerfil.get(codigoPerfil).add(new BackofficePerfilAcesso.Permissao(
                        codigoPermissao, (String) linha.get("permissao_descricao")));
            }
        }
        return nomesPorPerfil.entrySet().stream()
                .map(perfil -> new BackofficePerfilAcesso(perfil.getKey(), perfil.getValue(),
                        List.copyOf(permissoesPorPerfil.get(perfil.getKey()))))
                .toList();
    }
}
