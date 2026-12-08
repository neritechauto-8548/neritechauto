package com.neritech.saas.ordemservico;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.ordemservico.domain.PropostaOrcamento;
import com.neritech.saas.ordemservico.domain.ItemPropostaOrcamento;
import com.neritech.saas.ordemservico.dto.ItemPropostaRequest;
import com.neritech.saas.ordemservico.repository.PropostaOrcamentoRepository;
import com.neritech.saas.ordemservico.repository.OrdemServicoRepository;
import com.neritech.saas.ordemservico.service.PropostaOrcamentoService;
import com.neritech.saas.ordemservico.service.OrdemServicoService;
import com.neritech.saas.ordemservico.service.ItemOSServicoService;
import com.neritech.saas.ordemservico.service.ItemOSProdutoService;
import com.neritech.saas.cliente.repository.ClienteRepository;
import com.neritech.saas.veiculo.repository.VeiculoRepository;
import com.neritech.saas.produtoServico.repository.ServicoRepository;
import com.neritech.saas.produtoServico.repository.ProdutoRepository;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.empresa.service.PoliticasGeraisService;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import com.neritech.saas.produtoServico.domain.Produto;
import com.neritech.saas.produtoServico.domain.Servico;
import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.jdbc.core.JdbcTemplate;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class PropostaOrcamentoServiceItemRulesTest {
    private static final long EMPRESA_ID = 17L;
    private static final long PROPOSTA_ID = 23L;

    private PropostaOrcamentoRepository propostas;
    private ServicoRepository servicos;
    private ProdutoRepository produtos;
    private PropostaOrcamentoService service;
    private PropostaOrcamento proposta;

    @BeforeEach
    void setUp() {
        TenantContext.setCurrentTenant(EMPRESA_ID);
        propostas = mock(PropostaOrcamentoRepository.class);
        servicos = mock(ServicoRepository.class);
        produtos = mock(ProdutoRepository.class);
        service = new PropostaOrcamentoService(propostas, mock(ClienteRepository.class), mock(VeiculoRepository.class),
                servicos, produtos, mock(OrdemServicoService.class), mock(ItemOSServicoService.class),
                mock(ItemOSProdutoService.class), mock(OrdemServicoRepository.class), mock(EmpresaRepository.class),
                mock(JasperRelatorioService.class), mock(PoliticasGeraisService.class), mock(JdbcTemplate.class),
                new ObjectMapper(), mock(com.neritech.saas.portalCliente.notificacao.PortalNotificacoesService.class));
        proposta = mock(PropostaOrcamento.class);
        when(proposta.getEmpresaId()).thenReturn(EMPRESA_ID);
        when(proposta.getStatus()).thenReturn("RASCUNHO");
        when(proposta.getItens()).thenReturn(new ArrayList<>());
        when(propostas.buscarParaEdicao(PROPOSTA_ID, EMPRESA_ID)).thenReturn(Optional.of(proposta));
    }

    @AfterEach
    void limparTenant() { TenantContext.clear(); }

    @Test
    void rejeitaTempoPrevistoNegativoMesmoQuandoServicoChamadoSemValidacaoHttp() {
        var request = new ItemPropostaRequest("SERVICO", null, null, "Diagnóstico", BigDecimal.ONE,
                BigDecimal.TEN, BigDecimal.ZERO, BigDecimal.ZERO, -1, null, true);

        assertThatThrownBy(() -> service.adicionarItem(PROPOSTA_ID, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("tempo previsto");
        verify(propostas, never()).save(any());
    }

    @Test
    void naoPermiteServicoAssociadoComoFilhoDeOutroServico() {
        var request = new ItemPropostaRequest("SERVICO", null, null, "Serviço", BigDecimal.ONE,
                BigDecimal.TEN, BigDecimal.ZERO, BigDecimal.ZERO, 15, 99L, true);

        assertThatThrownBy(() -> service.adicionarItem(PROPOSTA_ID, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Somente uma peça");
        verify(servicos, never()).findByIdAndEmpresaId(any(), any());
        verify(propostas, never()).save(any());
    }

    @Test
    void rejeitaServicoInativoDoCatalogoDaEmpresa() {
        Servico servico = mock(Servico.class);
        when(servico.getAtivo()).thenReturn(false);
        when(servicos.findByIdAndEmpresaId(31L, EMPRESA_ID)).thenReturn(Optional.of(servico));
        var request = new ItemPropostaRequest("SERVICO", 31L, null, null, BigDecimal.ONE,
                null, BigDecimal.ZERO, BigDecimal.ZERO, 15, null, false);

        assertThatThrownBy(() -> service.adicionarItem(PROPOSTA_ID, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("inativo");
        verify(propostas, never()).save(any());
    }

    @Test
    void rejeitaProdutoQueNaoSejaPecaAtiva() {
        Produto produto = mock(Produto.class);
        when(produto.getAtivo()).thenReturn(true);
        when(produto.getTipoProduto()).thenReturn("SERVICO");
        when(produtos.findByIdAndEmpresaId(41L, EMPRESA_ID)).thenReturn(Optional.of(produto));
        var request = new ItemPropostaRequest("PECA", null, 41L, null, BigDecimal.ONE,
                null, BigDecimal.ZERO, BigDecimal.ZERO, null, null, false);

        assertThatThrownBy(() -> service.adicionarItem(PROPOSTA_ID, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("peça ativa");
        verify(propostas, never()).save(any());
    }

    @Test
    void rejeitaProdutoInativoAindaQueSejaDoTipoPeca() {
        Produto produto = mock(Produto.class);
        when(produto.getAtivo()).thenReturn(false);
        when(produto.getTipoProduto()).thenReturn("PECA");
        when(produtos.findByIdAndEmpresaId(42L, EMPRESA_ID)).thenReturn(Optional.of(produto));
        var request = new ItemPropostaRequest("PECA", null, 42L, null, BigDecimal.ONE,
                null, BigDecimal.ZERO, BigDecimal.ZERO, null, null, false);

        assertThatThrownBy(() -> service.adicionarItem(PROPOSTA_ID, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("peça ativa");
        verify(propostas, never()).save(any());
    }

    @Test
    void idsDeCatalogoForaDaEmpresaSaoTratadosComoNaoEncontrados() {
        when(servicos.findByIdAndEmpresaId(55L, EMPRESA_ID)).thenReturn(Optional.empty());
        var request = new ItemPropostaRequest("SERVICO", 55L, null, null, BigDecimal.ONE,
                null, BigDecimal.ZERO, BigDecimal.ZERO, 15, null, false);

        assertThatThrownBy(() -> service.adicionarItem(PROPOSTA_ID, request))
                .isInstanceOf(EntityNotFoundException.class)
                .hasMessageContaining("Serviço não encontrado");
        verify(servicos).findByIdAndEmpresaId(55L, EMPRESA_ID);
        verify(propostas, never()).save(any());
    }
}
