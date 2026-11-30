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
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

@ExtendWith(MockitoExtension.class)
class BackofficeRelatoriosServiceTest {
    @InjectMocks BackofficeRelatoriosService service;
    @Mock JdbcTemplate banco;
    private final BackofficeIdentity auditor = new BackofficeIdentity(31, "auditor@example.test", "Auditor QA",
            Set.of("AUDITOR"), Set.of("relatorios.visualizar"));

    @Test
    void rejeitaSecaoForaDaListaSemGravarAuditoria() {
        assertThatThrownBy(() -> service.registrarExportacao("USUARIOS", auditor))
                .isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(banco);
    }

    @Test
    void registraExportacaoAgregadaSemReceberDadosDaPlanilhaDoCliente() {
        service.registrarExportacao(" receita ", auditor);

        verify(banco).update(anyString(), any(Object[].class));
        verify(banco).update(org.mockito.ArgumentMatchers.contains("EXPORTAR_RELATORIO_CSV"),
                org.mockito.ArgumentMatchers.eq(31L), org.mockito.ArgumentMatchers.eq("RECEITA"));
    }
}
