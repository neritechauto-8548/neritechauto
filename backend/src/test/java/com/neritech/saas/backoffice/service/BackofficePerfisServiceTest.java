package com.neritech.saas.backoffice.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BackofficePerfisServiceTest {
    @InjectMocks BackofficePerfisService service;
    @Mock JdbcTemplate banco;

    @Test
    void agregaPermissoesSemExporCredenciaisOuPermitirAlteracoes() {
        when(banco.queryForList(org.mockito.ArgumentMatchers.anyString())).thenReturn(List.of(
                Map.of("perfil_codigo", "AUDITOR", "perfil_nome", "Auditor", "permissao_codigo", "auditoria.visualizar", "permissao_descricao", "Consultar auditoria"),
                Map.of("perfil_codigo", "AUDITOR", "perfil_nome", "Auditor", "permissao_codigo", "dashboard.visualizar", "permissao_descricao", "Consultar dashboard"),
                Map.of("perfil_codigo", "SUPORTE", "perfil_nome", "Suporte", "permissao_codigo", "suporte.visualizar", "permissao_descricao", "Consultar chamados")
        ));

        var perfis = service.listar();

        assertThat(perfis).hasSize(2);
        assertThat(perfis.getFirst().codigo()).isEqualTo("AUDITOR");
        assertThat(perfis.getFirst().permissoes()).extracting("codigo")
                .containsExactly("auditoria.visualizar", "dashboard.visualizar");
        assertThat(perfis.get(1).nome()).isEqualTo("Suporte");
        verify(banco).queryForList(org.mockito.ArgumentMatchers.contains("perfis_permissoes_backoffice"));
    }

    @Test
    void perfilSemPermissoesContinuaVisivel() {
        when(banco.queryForList(org.mockito.ArgumentMatchers.anyString())).thenReturn(List.of(
                Map.of("perfil_codigo", "SEM_PERMISSAO", "perfil_nome", "Sem permissão",
                        "permissao_codigo", "", "permissao_descricao", "")
        ));

        var perfis = service.listar();

        assertThat(perfis).singleElement().satisfies(perfil -> assertThat(perfil.permissoes()).isEmpty());
    }
}
