package com.neritech.saas.veiculo;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.AbstractIntegrationTest;
import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.veiculo.dto.FiltroVeiculos;
import com.neritech.saas.veiculo.dto.VeiculoRequest;
import com.neritech.saas.veiculo.service.VeiculoService;
import com.neritech.saas.ordemservico.repository.OrdemServicoRepository;
import org.springframework.data.domain.PageRequest;
import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@Transactional
class VeiculoPostgresIntegrationTest extends AbstractIntegrationTest {
    @Autowired JdbcTemplate jdbc;
    @Autowired VeiculoService veiculos;
    @Autowired PasswordEncoder senhas;
    @Autowired ObjectMapper json;
    @Autowired OrdemServicoRepository ordens;

    @AfterEach void limparContexto() {
        TenantContext.clear();
        SecurityContextHolder.clearContext();
    }

    @Test void persisteCadastroManualECombinaFiltrosComPaginacao() {
        long empresa = oficina();
        long cliente = cliente(empresa, "Cliente QA");
        var primeiro = veiculos.create(requisicao(cliente, "qat-1523", "Zeta", null, null));
        var segundo = veiculos.create(requisicao(cliente, "QAT1A24", "Alfa", null, null));

        assertThat(primeiro.placa()).isEqualTo("QAT1523");
        assertThat(veiculos.findInternoByPlaca("qat-1523")).hasValueSatisfying(v -> {
            assertThat(v.modeloNome()).isEqualTo("Zeta");
            assertThat(v.versaoModelo()).isEqualTo("Versão QA");
            assertThat(v.anoModelo()).isEqualTo(2025);
        });
        assertThat(jdbc.queryForObject("select modelo_informado from veiculos where id = ?", String.class, segundo.id()))
                .isEqualTo("Alfa");
        var filtro = new FiltroVeiculos(cliente, "qat", "Cliente", "Marca QA", null, null, null);
        var pagina = veiculos.paginar(filtro, 0, 1, "modelo");
        assertThat(pagina.getTotalElements()).isEqualTo(2);
        assertThat(pagina.getContent()).extracting(v -> v.modeloNome()).containsExactly("Alfa");
        assertThat(veiculos.paginar(filtro, 1, 1, "modelo").getContent())
                .extracting(v -> v.modeloNome()).containsExactly("Zeta");

        long outraOficina = oficina();
        assertThat(veiculos.paginar(new FiltroVeiculos(null, "QAT1523", null, null, null, null, null), 0, 10, "recentes"))
                .isEmpty();
        assertThat(veiculos.create(requisicao(cliente(outraOficina, "Outro cliente QA"), "QAT1523", "Zeta", null, null)).id())
                .isNotEqualTo(primeiro.id());
        assertThatThrownBy(() -> veiculos.findById(primeiro.id())).isInstanceOf(EntityNotFoundException.class);
    }

    @Test void persisteCamposDeVeiculoNosLimitesPermitidos() {
        long empresa = oficina();
        long cliente = cliente(empresa, "Cliente Limites QA");
        Map<String, Object> corpo = new LinkedHashMap<>();
        corpo.put("clienteId", cliente);
        corpo.put("placa", "QAT8D90");
        corpo.put("dadosManuais", Map.of("marca", "M".repeat(100), "modelo", "D".repeat(120),
                "versaoModelo", "V".repeat(120), "anoFabricacao", 2024, "anoModelo", 2025));
        corpo.put("renavam", "00000000019");
        corpo.put("chassi", "C".repeat(17));
        corpo.put("numeroMotor", "N".repeat(50));
        corpo.put("corExterna", "C".repeat(50));
        corpo.put("direcao", "D".repeat(30));
        corpo.put("cambio", "A".repeat(30));
        corpo.put("portas", 6);
        corpo.put("quilometragemAtual", 0);
        corpo.put("quilometragemCadastro", 0);
        corpo.put("proximaRevisaoKm", 0);
        corpo.put("geracao", "G".repeat(40));
        corpo.put("frota", "F".repeat(80));
        corpo.put("tipoVeiculo", "T".repeat(80));
        corpo.put("acessorios", "A".repeat(2_000));
        corpo.put("cilindrada", new BigDecimal("99.99"));
        corpo.put("quantidadeValvulas", 99);
        corpo.put("quantidadeCilindros", 99);
        corpo.put("nomeMotor", "M".repeat(100));
        corpo.put("codigoMotor", "C".repeat(80));
        corpo.put("potenciasCv", "P".repeat(180));
        corpo.put("linha", "L".repeat(80));
        corpo.put("entradaAr", "E".repeat(80));
        corpo.put("sistemaFreios", "F".repeat(80));
        corpo.put("sistemaTracao", "T".repeat(80));
        corpo.put("sistemaInjecao", "I".repeat(80));
        corpo.put("configuracaoMotor", "C".repeat(80));
        corpo.put("freioDianteiro", "D".repeat(80));
        corpo.put("freioTraseiro", "T".repeat(80));

        var salvo = veiculos.create(json.convertValue(corpo, VeiculoRequest.class));

        assertThat(salvo.placa()).isEqualTo("QAT8D90");
        assertThat(salvo.renavam()).isEqualTo("00000000019");
        assertThat(salvo.chassi()).hasSize(17);
        assertThat(salvo.numeroMotor()).hasSize(50);
        assertThat(salvo.corExterna()).hasSize(50);
        assertThat(salvo.direcao()).hasSize(30);
        assertThat(salvo.cambio()).hasSize(30);
        assertThat(salvo.portas()).isEqualTo(6);
        assertThat(salvo.quilometragemAtual()).isZero();
        assertThat(salvo.quilometragemCadastro()).isZero();
        assertThat(salvo.proximaRevisaoKm()).isZero();
        assertThat(salvo.geracao()).hasSize(40);
        assertThat(salvo.frota()).hasSize(80);
        assertThat(salvo.tipoVeiculo()).hasSize(80);
        assertThat(salvo.acessorios()).hasSize(2_000);
        assertThat(salvo.cilindrada()).isEqualByComparingTo("99.99");
        assertThat(salvo.quantidadeValvulas()).isEqualTo(99);
        assertThat(salvo.quantidadeCilindros()).isEqualTo(99);
        assertThat(salvo.nomeMotor()).hasSize(100);
        assertThat(salvo.codigoMotor()).hasSize(80);
        assertThat(salvo.potenciasCv()).hasSize(180);
        assertThat(salvo.linha()).hasSize(80);
        assertThat(salvo.entradaAr()).hasSize(80);
        assertThat(salvo.sistemaFreios()).hasSize(80);
        assertThat(salvo.sistemaTracao()).hasSize(80);
        assertThat(salvo.sistemaInjecao()).hasSize(80);
        assertThat(salvo.configuracaoMotor()).hasSize(80);
        assertThat(salvo.freioDianteiro()).hasSize(80);
        assertThat(salvo.freioTraseiro()).hasSize(80);
        assertThat(salvo.marcaNome()).hasSize(100);
        assertThat(salvo.modeloNome()).hasSize(120);
        assertThat(salvo.versaoModelo()).hasSize(120);
        assertThat(salvo.anoFabricacao()).isEqualTo(2024);
    }

    @Test void registraTransferenciaEQuilometragemSemApagarHistorico() {
        long empresa = oficina();
        long atual = cliente(empresa, "Primeiro responsável QA");
        long novo = cliente(empresa, "Segundo responsável QA");
        var registrado = veiculos.create(requisicao(atual, "QAT2A34", "Zeta", 120_000, null));
        assertThatThrownBy(() -> veiculos.update(registrado.id(),
                requisicao(atual, registrado.placa(), "Zeta", 119_999, "   "), registrado.versao()))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Justifique a redução");
        assertThat(veiculos.findById(registrado.id()).quilometragemAtual()).isEqualTo(120_000);
        assertThat(veiculos.movimentos(registrado.id())).hasSize(1);

        var alterado = veiculos.update(registrado.id(),
                requisicao(novo, registrado.placa(), "Zeta", 1_500, "Troca de hodômetro"), registrado.versao());

        assertThat(alterado.clienteId()).isEqualTo(novo);
        assertThat(alterado.versao()).isGreaterThan(registrado.versao());
        var movimentos = veiculos.movimentos(registrado.id());
        assertThat(movimentos).hasSize(3);
        assertThat(movimentos).anySatisfy(movimento -> {
            assertThat(movimento.tipo()).isEqualTo("QUILOMETRAGEM");
            assertThat(movimento.quilometragem()).isEqualTo(1_500);
            assertThat(movimento.justificativa()).isEqualTo("Troca de hodômetro");
        });
        assertThat(jdbc.queryForObject("""
                select cliente_anterior_id from historico_proprietarios_veiculos
                where veiculo_id = ? and empresa_id = ?
                """, Long.class, registrado.id(), empresa)).isEqualTo(atual);
        assertThatThrownBy(() -> veiculos.delete(registrado.id()))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Inative-o");
        assertThat(veiculos.findById(registrado.id()).quilometragemAtual()).isEqualTo(1_500);

        oficina();
        assertThatThrownBy(() -> veiculos.movimentos(registrado.id()))
                .isInstanceOf(EntityNotFoundException.class);
    }

    @Test void removeVeiculoSemDependenciasERegistraAuditoria() {
        long empresa = oficina();
        var registrado = veiculos.create(requisicao(cliente(empresa, "Cliente QA"), "QAT3A45", "Alfa", null, null));
        veiculos.delete(registrado.id());
        assertThat(jdbc.queryForObject("select count(*) from veiculos where id = ?", Long.class, registrado.id())).isZero();
        assertThat(jdbc.queryForObject("""
                select count(*) from logs_alteracoes where empresa_id = ?
                  and tabela_afetada = 'veiculos' and registro_id = ? and operacao = 'DELETE'
                """, Long.class, empresa, registrado.id())).isEqualTo(1L);
    }

    @Test void historicoDistingueFechadasAutorizadasEBuscaComIsolamento() {
        long empresa = oficina();
        long cliente = cliente(empresa, "Cliente Histórico QA");
        long veiculo = veiculos.create(requisicao(cliente, "QAT4A56", "Histórico", null, null)).id();
        long fechado = jdbc.queryForObject("""
                insert into status_os (empresa_id,nome,codigo,finaliza_os,ativo)
                values (?, 'Finalizada QA', 'QA_FINAL', true, true) returning id
                """, Long.class, empresa);
        jdbc.update("""
                insert into ordens_servico (empresa_id,numero_os,cliente_id,veiculo_id,status_id,tipo_os,valor_total,aprovado_cliente,problema_relatado)
                values (?, 'QA-FECHADA', ?, ?, ?, 'MANUTENCAO', 0, false, 'Revisão fechada'),
                       (?, 'QA-AUTORIZADA', ?, ?, null, 'MANUTENCAO', 0, true, 'Troca autorizada'),
                       (?, 'QA-ABERTA', ?, ?, null, 'MANUTENCAO', 0, false, 'Rascunho aberto')
                """, empresa, cliente, veiculo, fechado, empresa, cliente, veiculo, empresa, cliente, veiculo);
        var page = PageRequest.of(0, 10);
        assertThat(ordens.historicoPorVeiculo(empresa, veiculo, false, false, "", page))
                .extracting(o -> o.getNumeroOS()).containsExactly("QA-FECHADA");
        assertThat(ordens.historicoPorVeiculo(empresa, veiculo, true, false, "", page))
                .extracting(o -> o.getNumeroOS()).containsExactlyInAnyOrder("QA-FECHADA", "QA-AUTORIZADA");
        assertThat(ordens.historicoPorVeiculo(empresa, veiculo, true, true, "troca", page))
                .extracting(o -> o.getNumeroOS()).containsExactly("QA-AUTORIZADA");
        assertThat(ordens.historicoPorVeiculo(empresa, veiculo, true, false, "", PageRequest.of(0, 1)).getTotalElements())
                .isEqualTo(2);
        long outraEmpresa = oficina();
        assertThat(ordens.historicoPorVeiculo(outraEmpresa, veiculo, true, false, "", page)).isEmpty();
    }

    private VeiculoRequest requisicao(long cliente, String placa, String modelo, Integer km, String justificativa) {
        Map<String, Object> corpo = new LinkedHashMap<>();
        corpo.put("clienteId", cliente);
        corpo.put("placa", placa);
        corpo.put("dadosManuais", Map.of("marca", "Marca QA", "modelo", modelo, "versaoModelo", "Versão QA",
                "anoFabricacao", 2024, "anoModelo", 2025));
        corpo.put("quilometragemAtual", km);
        corpo.put("justificativaQuilometragem", justificativa);
        return json.convertValue(corpo, VeiculoRequest.class);
    }

    private long oficina() {
        String documento = Long.toString(ThreadLocalRandom.current().nextLong(10_000_000_000_000L, 99_999_999_999_999L));
        long empresa = jdbc.queryForObject("""
                insert into empresa (cnpj, nome_fantasia, razao_social, ativo, data_cadastro)
                values (?, 'Oficina Veículos QA', 'Oficina Veículos QA', true, current_timestamp) returning id
                """, Long.class, documento);
        long grupo = jdbc.queryForObject("""
                insert into grupos_usuarios (empresa_id, descricao) values (?, 'QA Veículos') returning id
                """, Long.class, empresa);
        String login = "qa-veiculos-" + documento;
        String email = login + "@teste.invalid";
        jdbc.update("""
                insert into usuarios (empresa_id, nome_completo, email, senha, login, grupo_id)
                values (?, 'Auditor QA', ?, ?, ?, ?)
                """, empresa, email, senhas.encode(UUID.randomUUID().toString()), login, grupo);
        TenantContext.setCurrentTenant(empresa);
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(email, null, List.of(new SimpleGrantedAuthority("ROLE_ADMIN"))));
        return empresa;
    }

    private long cliente(long empresa, String nome) {
        return jdbc.queryForObject("""
                insert into cliente (empresa_id, tipo_cliente, nome_completo, status)
                values (?, 'PESSOA_FISICA', ?, 'ATIVO') returning id
                """, Long.class, empresa, nome);
    }
}
