package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.security.BackofficeIdentity;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BackofficeCatalogoFontesServiceTest {
    @InjectMocks BackofficeCatalogoFontesService service;
    @Mock JdbcTemplate banco;
    @Mock BackofficeStepUpService stepUp;
    private final BackofficeIdentity admin = new BackofficeIdentity(17, "admin@example.test", "Admin QA",
            Set.of("GESTOR_CATALOGO"), Set.of("catalogo.visualizar", "catalogo.editar"));

    @Test
    void naoAceitaUrlSemHttpsNemConsultaBanco() {
        assertThatThrownBy(() -> service.revisar("PARALLELUM", 0, "VALIDADA", "http://example.test/terms",
                "Licença revisada com autorização vigente.", "senha", "123456", admin))
                .isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(banco, stepUp);
    }

    @Test
    void naoConsomeMfaQuandoVersaoDaAvaliacaoEstaDesatualizada() {
        when(banco.queryForObject(anyString(), eq(Integer.class), any(Object[].class))).thenReturn(2);

        assertThatThrownBy(() -> service.revisar("PARALLELUM", 1, "VALIDADA", "https://example.test/terms",
                "Licença revisada com autorização vigente.", "senha", "123456", admin))
                .isInstanceOf(ResponseStatusException.class);

        verifyNoInteractions(stepUp);
        verify(banco).queryForObject("select versao_licenca from catalogo_fontes where codigo = ? for update",
                Integer.class, "PARALLELUM");
    }

    @Test
    void exigeReautenticacaoAntesDeAlterarAFonte() {
        when(banco.queryForObject(anyString(), eq(Integer.class), any(Object[].class))).thenReturn(0);
        org.mockito.Mockito.doThrow(new ResponseStatusException(org.springframework.http.HttpStatus.UNAUTHORIZED))
                .when(stepUp).validar(17, "senha", "123456");

        assertThatThrownBy(() -> service.revisar("PARALLELUM", 0, "VALIDADA", "https://example.test/terms",
                "Licença revisada com autorização vigente.", "senha", "123456", admin))
                .isInstanceOf(ResponseStatusException.class);

        verify(stepUp).validar(17, "senha", "123456");
        org.mockito.Mockito.verify(banco, org.mockito.Mockito.never()).update(anyString(), any(Object[].class));
    }

    @Test
    void alteraStatusERegistraEvidenciaNaAuditoria() {
        when(banco.queryForObject(anyString(), eq(Integer.class), any(Object[].class))).thenReturn(0);
        when(banco.update(anyString(), any(Object[].class))).thenReturn(1);

        service.revisar("parallelum", 0, "validada", "https://example.test/terms",
                "Licença revisada com autorização vigente.", "senha", "123456", admin);

        verify(stepUp).validar(17, "senha", "123456");
        verify(banco).update(org.mockito.ArgumentMatchers.contains("update catalogo_fontes"), any(Object[].class));
        verify(banco).update(org.mockito.ArgumentMatchers.contains("insert into auditoria_backoffice"),
                eq(new Object[]{17L, "AVALIAR_LICENCA_CATALOGO_VALIDADA", "PARALLELUM",
                        "URL dos termos: https://example.test/terms. Justificativa: Licença revisada com autorização vigente."}));
    }
}
