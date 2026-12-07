package com.neritech.saas.portalCliente.veiculo;

import com.neritech.saas.portalCliente.auth.PortalEscopo;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class PortalVeiculoService {
    private static final int TAMANHO_PADRAO = 20;
    private static final int TAMANHO_MAXIMO = 100;

    private final JdbcTemplate jdbc;

    public PortalVeiculoService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public PortalVeiculosPaginaResposta listar(PortalEscopo escopo, int page, int size, String busca) {
        if (page < 0 || size < 1 || size > TAMANHO_MAXIMO) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Parâmetros de paginação inválidos.");
        }
        String termo = busca == null || busca.isBlank() ? null : busca.trim();
        if (termo != null && termo.length() > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A busca deve ter até 100 caracteres.");
        }
        long offset;
        try {
            offset = Math.multiplyExact((long) page, size);
        } catch (ArithmeticException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Página fora do limite permitido.");
        }

        Long total = jdbc.queryForObject("""
                SELECT COUNT(*)
                FROM public.veiculos v
                WHERE v.empresa_id = ? AND v.cliente_id = ?
                  AND (CAST(? AS text) IS NULL OR position(lower(CAST(? AS text)) IN lower(concat_ws(' ', v.placa,
                      v.marca_informada, v.modelo_informado, v.versao_informada))) > 0)
                """, Long.class, escopo.empresaId(), escopo.clienteId(), termo, termo);

        List<PortalVeiculoResumoResposta> veiculos = jdbc.query("""
                SELECT v.id::text AS id,
                       COALESCE(NULLIF(BTRIM(v.marca_informada), ''), NULLIF(BTRIM(m.nome), '')) AS marca,
                       COALESCE(NULLIF(BTRIM(v.modelo_informado), ''), NULLIF(BTRIM(md.nome), '')) AS modelo,
                       NULLIF(BTRIM(v.versao_informada), '') AS versao,
                       NULLIF(BTRIM(v.placa), '') AS placa,
                       COALESCE(v.ano_fabricacao_informado, am.ano_fabricacao) AS ano_fabricacao,
                       COALESCE(v.ano_modelo_informado, am.ano_modelo) AS ano_modelo,
                       v.quilometragem_atual AS quilometragem
                FROM public.veiculos v
                LEFT JOIN public.marcas_veiculos m ON m.id = v.marca_id
                LEFT JOIN public.modelos_veiculos md ON md.id = v.modelo_id
                LEFT JOIN public.anos_modelo am ON am.id = v.ano_modelo_id
                WHERE v.empresa_id = ? AND v.cliente_id = ?
                  AND (CAST(? AS text) IS NULL OR position(lower(CAST(? AS text)) IN lower(concat_ws(' ', v.placa,
                      v.marca_informada, v.modelo_informado, v.versao_informada))) > 0)
                ORDER BY v.id DESC
                LIMIT ? OFFSET ?
                """, (rs, row) -> new PortalVeiculoResumoResposta(
                rs.getString("id"), rs.getString("marca"), rs.getString("modelo"), rs.getString("versao"),
                rs.getString("placa"), (Integer) rs.getObject("ano_fabricacao"), (Integer) rs.getObject("ano_modelo"),
                null, (Integer) rs.getObject("quilometragem"), null),
                escopo.empresaId(), escopo.clienteId(), termo, termo, size, offset);

        return new PortalVeiculosPaginaResposta(veiculos, page, size, total == null ? 0 : total);
    }

    public static int tamanhoPadrao() {
        return TAMANHO_PADRAO;
    }
}
