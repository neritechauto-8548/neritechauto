package com.neritech.saas.estoque.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.estoque.domain.Estoque;
import com.neritech.saas.estoque.domain.MovimentacaoEstoque;
import com.neritech.saas.estoque.domain.enums.TipoMovimentacao;
import com.neritech.saas.estoque.dto.AjusteEstoqueRequest;
import com.neritech.saas.estoque.dto.MovimentacaoEstoqueRequest;
import com.neritech.saas.estoque.mapper.MovimentacaoEstoqueMapper;
import com.neritech.saas.estoque.repository.EstoqueRepository;
import com.neritech.saas.estoque.repository.LocalizacaoEstoqueRepository;
import com.neritech.saas.estoque.repository.MovimentacaoEstoqueRepository;
import com.neritech.saas.gestaoUsuarios.domain.Usuario;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import com.neritech.saas.produtoServico.domain.Produto;
import com.neritech.saas.produtoServico.repository.FornecedorRepository;
import com.neritech.saas.produtoServico.repository.ProdutoRepository;
import jakarta.validation.Validation;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.web.server.ResponseStatusException;

@ExtendWith(MockitoExtension.class)
class MovimentacaoEstoqueAjusteTest {

    private static final Long EMPRESA_ID = 15L;
    private static final Long PRODUTO_ID = 42L;

    @Mock private MovimentacaoEstoqueRepository movimentacaoRepository;
    @Mock private ProdutoRepository produtoRepository;
    @Mock private LocalizacaoEstoqueRepository localizacaoRepository;
    @Mock private FornecedorRepository fornecedorRepository;
    @Mock private EstoqueRepository estoqueRepository;
    @Mock private com.neritech.saas.financeiro.service.ContasPagarService contasPagarService;
    @Mock private MovimentacaoEstoqueMapper mapper;
    @Mock private UsuarioRepository usuarioRepository;

    private MovimentacaoEstoqueService service;
    private Produto produto;
    private Estoque estoque;
    private Usuario usuario;

    @BeforeEach
    void configurar() {
        TenantContext.setCurrentTenant(EMPRESA_ID);
        var authentication = UsernamePasswordAuthenticationToken.authenticated(
                "qa@example.invalid", null, List.of(new SimpleGrantedAuthority("ROLE_ADMIN")));
        org.springframework.security.core.context.SecurityContextHolder.getContext().setAuthentication(authentication);
        service = new MovimentacaoEstoqueService(movimentacaoRepository, produtoRepository,
                localizacaoRepository, fornecedorRepository, estoqueRepository, contasPagarService, mapper, usuarioRepository);

        produto = new Produto();
        produto.setId(PRODUTO_ID);
        produto.setEmpresaId(EMPRESA_ID);
        produto.setQuantidadeEstoque(new BigDecimal("8.00"));

        estoque = new Estoque();
        estoque.setId(17L);
        estoque.setEmpresaId(EMPRESA_ID);
        estoque.setProduto(produto);
        estoque.setQuantidadeAtual(new BigDecimal("8.00"));

        usuario = new Usuario();
        usuario.setId(99L);
        usuario.setEmpresaId(EMPRESA_ID);

    }

    @AfterEach
    void limparContexto() {
        TenantContext.clear();
        org.springframework.security.core.context.SecurityContextHolder.clearContext();
    }

    @Test
    void atualizaSaldoSincronizadoERegistraDiferencaComAutorDoJwt() {
        prepararAjusteGravavel();
        estoque.setQuantidadeAtual(new BigDecimal("9.00"));
        service.ajustarSaldo(new AjusteEstoqueRequest(EMPRESA_ID, PRODUTO_ID,
                new BigDecimal("5.50"), "Contagem física", "Prateleira A"));

        assertEquals(new BigDecimal("5.50"), estoque.getQuantidadeAtual());
        ArgumentCaptor<MovimentacaoEstoque> captor = ArgumentCaptor.forClass(MovimentacaoEstoque.class);
        verify(movimentacaoRepository).save(captor.capture());
        MovimentacaoEstoque movimento = captor.getValue();
        assertEquals(TipoMovimentacao.AJUSTE, movimento.getTipoMovimentacao());
        assertEquals("REDUCAO", movimento.getSubtipoMovimentacao());
        assertEquals(new BigDecimal("3.50"), movimento.getQuantidade());
        assertEquals(new BigDecimal("9.00"), movimento.getQuantidadeAnterior());
        assertEquals(new BigDecimal("5.50"), movimento.getQuantidadeAtual());
        assertEquals("Contagem física", movimento.getMotivo());
        assertEquals(99L, movimento.getUsuarioResponsavel());
        verify(estoqueRepository).save(estoque);
        verify(produtoRepository, never()).save(any(Produto.class));
    }

    @Test
    void saldoSemVariacaoNaoGeraMovimentoNemEscrita() {
        when(produtoRepository.findByIdAndEmpresaId(PRODUTO_ID, EMPRESA_ID)).thenReturn(Optional.of(produto));
        when(estoqueRepository.bloquearPorEmpresaEProduto(EMPRESA_ID, PRODUTO_ID)).thenReturn(List.of(estoque));
        assertThrows(ResponseStatusException.class, () -> service.ajustarSaldo(
                new AjusteEstoqueRequest(EMPRESA_ID, PRODUTO_ID, new BigDecimal("8.00"), "Contagem", null)));
        verify(movimentacaoRepository, never()).save(any(MovimentacaoEstoque.class));
        verify(estoqueRepository, never()).save(any(Estoque.class));
        verify(produtoRepository, never()).save(any(Produto.class));
    }

    @Test
    void dtoRejeitaSaldoNegativoPrecisaoExcedidaEJustificativaAusente() {
        var validator = Validation.buildDefaultValidatorFactory().getValidator();
        assertEquals(1, validator.validate(new AjusteEstoqueRequest(EMPRESA_ID, PRODUTO_ID,
                new BigDecimal("-0.01"), "Contagem", null)).size());
        assertEquals(1, validator.validate(new AjusteEstoqueRequest(EMPRESA_ID, PRODUTO_ID,
                new BigDecimal("1.234"), "Contagem", null)).size());
        assertEquals(1, validator.validate(new AjusteEstoqueRequest(EMPRESA_ID, PRODUTO_ID,
                BigDecimal.ONE, "  ", null)).size());
    }

    @ParameterizedTest
    @EnumSource(value = TipoMovimentacao.class, names = {"ENTRADA", "SAIDA"})
    void entradaESaidaMantemSaldoDoProdutoEEstoqueSincronizados(TipoMovimentacao tipo) {
        BigDecimal quantidade = new BigDecimal("1.25");
        BigDecimal esperado = tipo == TipoMovimentacao.ENTRADA
                ? new BigDecimal("9.25") : new BigDecimal("6.75");
        when(produtoRepository.findByIdAndEmpresaId(PRODUTO_ID, EMPRESA_ID)).thenReturn(Optional.of(produto));
        when(estoqueRepository.bloquearPorEmpresaEProduto(EMPRESA_ID, PRODUTO_ID)).thenReturn(List.of(estoque));
        MovimentacaoEstoque movimento = new MovimentacaoEstoque();
        movimento.setQuantidade(quantidade);
        when(mapper.toEntity(any(MovimentacaoEstoqueRequest.class))).thenReturn(movimento);
        when(movimentacaoRepository.save(any(MovimentacaoEstoque.class))).thenReturn(movimento);
        when(mapper.toResponse(movimento)).thenReturn(null);

        var request = new MovimentacaoEstoqueRequest(EMPRESA_ID, PRODUTO_ID, tipo, null, quantidade,
                null, null, null, null, null, null, null, null, null, null, "Movimentação QA",
                null, 99L, null, null);
        service.create(request);

        assertEquals(esperado, estoque.getQuantidadeAtual());
        assertEquals(new BigDecimal("8.00"), movimento.getQuantidadeAnterior());
        assertEquals(esperado, movimento.getQuantidadeAtual());
        verify(estoqueRepository).save(estoque);
        verify(produtoRepository, never()).save(any(Produto.class));
    }

    private void prepararAjusteGravavel() {
        when(produtoRepository.findByIdAndEmpresaId(PRODUTO_ID, EMPRESA_ID)).thenReturn(Optional.of(produto));
        when(estoqueRepository.bloquearPorEmpresaEProduto(EMPRESA_ID, PRODUTO_ID)).thenReturn(List.of(estoque));
        when(usuarioRepository.findByEmailIgnoreCaseAndEmpresaId("qa@example.invalid", EMPRESA_ID)).thenReturn(Optional.of(usuario));
        when(movimentacaoRepository.save(any(MovimentacaoEstoque.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        when(mapper.toResponse(any(MovimentacaoEstoque.class))).thenReturn(null);
    }
}
