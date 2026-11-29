package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.security.BackofficeIdentity;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BackofficeConhecimentoServiceTest {
    @InjectMocks BackofficeConhecimentoService service;
    @Mock JdbcTemplate banco;
    private final BackofficeIdentity admin = new BackofficeIdentity(17, "admin@example.test", "Admin QA", Set.of("SUPORTE"), Set.of("suporte.editar"));

    @Test
    void rejeitaCategoriaDesconhecidaSemConsultarOBanco() {
        assertThatThrownBy(() -> service.listar(0, 25, "", "HTML", null)).isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(banco);
    }

    @Test
    void criaArtigoERegistraAcaoSemCopiarOConteudoNaAuditoria() {
        when(banco.queryForObject(anyString(), eq(Long.class), any(Object[].class))).thenReturn(801L);
        String conteudo = "Procedimento interno para recuperar o acesso da oficina.";

        long id = service.criar(" Guia de acesso ", " acesso ", conteudo, admin);

        assertThat(id).isEqualTo(801L);
        ArgumentCaptor<Object[]> auditoria = ArgumentCaptor.forClass(Object[].class);
        verify(banco).update(org.mockito.ArgumentMatchers.startsWith("insert into auditoria_backoffice"), auditoria.capture());
        assertThat(auditoria.getValue()).contains("CRIAR_ARTIGO_SUPORTE", "Artigo interno criado: Guia de acesso")
                .doesNotContain(conteudo);
    }
}
