package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.security.BackofficeIdentity;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class BackofficeCatalogoFontesService {
    private final JdbcTemplate banco;
    private final BackofficeStepUpService stepUp;

    @Transactional
    public void revisar(String codigo, Integer versao, String situacao, String termosUrl,
                        String justificativa, String senhaAtual, String codigoMfa,
                        BackofficeIdentity administrador) {
        String fonte = codigo == null ? "" : codigo.trim().toUpperCase(Locale.ROOT);
        if (!fonte.matches("[A-Z0-9_]{2,50}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Código da fonte inválido.");
        }
        if (versao == null || versao < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Versão da avaliação inválida.");
        }
        String estado = situacao == null ? "" : situacao.trim().toUpperCase(Locale.ROOT);
        if (!"VALIDADA".equals(estado) && !"RECUSADA".equals(estado)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A avaliação deve ser validada ou recusada.");
        }
        String url = validarUrl(termosUrl);
        String motivo = texto(justificativa, 10, 1000,
                "A justificativa deve ter entre 10 e 1000 caracteres.");
        if (senhaAtual == null || senhaAtual.isBlank() || senhaAtual.length() > 200
                || codigoMfa == null || !codigoMfa.matches("[0-9]{6,8}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe sua senha e um código MFA válido.");
        }
        Integer atual;
        try {
            atual = banco.queryForObject("select versao_licenca from catalogo_fontes where codigo = ? for update",
                    Integer.class, fonte);
        } catch (EmptyResultDataAccessException inexistente) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Fonte de catálogo não encontrada.");
        }
        if (atual == null || !atual.equals(versao)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "A avaliação da fonte foi alterada. Atualize os dados e tente novamente.");
        }

        stepUp.validar(administrador.id(), senhaAtual, codigoMfa);
        int atualizados = banco.update("""
                update catalogo_fontes set situacao_licenca = ?, termos_url = ?,
                    validado_em = case when ? = 'VALIDADA' then current_timestamp else null end,
                    avaliada_em = current_timestamp, avaliada_por_id = ?, observacao_licenca = ?,
                    versao_licenca = versao_licenca + 1
                where codigo = ? and versao_licenca = ?
                """, estado, url, estado, administrador.id(), motivo, fonte, versao);
        if (atualizados != 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "A avaliação da fonte foi alterada. Atualize os dados e tente novamente.");
        }
        banco.update("""
                insert into auditoria_backoffice
                    (administrador_id, acao, recurso, recurso_id, resultado, justificativa)
                values (?, ?, 'CATALOGO_FONTE', ?, 'SUCESSO', ?)
                """, administrador.id(), "AVALIAR_LICENCA_CATALOGO_" + estado, fonte,
                "URL dos termos: " + url + ". Justificativa: " + motivo);
    }

    private String validarUrl(String value) {
        String url = value == null ? "" : value.trim();
        if (url.length() > 500) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A URL dos termos deve ter no máximo 500 caracteres.");
        }
        try {
            URI uri = URI.create(url);
            if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null
                    || uri.getUserInfo() != null || uri.getHost().isBlank()) {
                throw new IllegalArgumentException("URL inválida");
            }
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Informe uma URL HTTPS válida para os termos da fonte.");
        }
        return url;
    }

    private String texto(String value, int minimo, int maximo, String mensagem) {
        String texto = value == null ? "" : value.trim();
        if (texto.length() < minimo || texto.length() > maximo) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, mensagem);
        }
        return texto;
    }
}
