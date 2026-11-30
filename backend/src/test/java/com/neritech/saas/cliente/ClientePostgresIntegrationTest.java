package com.neritech.saas.cliente;

import com.neritech.saas.AbstractIntegrationTest;
import com.neritech.saas.cliente.domain.Cliente;
import com.neritech.saas.cliente.domain.enums.StatusCliente;
import com.neritech.saas.cliente.domain.enums.TipoCliente;
import com.neritech.saas.cliente.domain.enums.TipoContato;
import com.neritech.saas.cliente.dto.ClienteRequest;
import com.neritech.saas.cliente.dto.ContatoClienteRequest;
import com.neritech.saas.cliente.dto.EnderecoClienteRequest;
import com.neritech.saas.cliente.service.ClienteService;
import com.neritech.saas.cliente.service.ContatoClienteService;
import com.neritech.saas.cliente.service.EnderecoClienteService;
import com.neritech.saas.common.exception.BusinessException;
import com.neritech.saas.common.exception.ResourceNotFoundException;
import com.neritech.saas.common.tenancy.TenantContext;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@Transactional
class ClientePostgresIntegrationTest extends AbstractIntegrationTest {
    @Autowired JdbcTemplate jdbc;
    @Autowired ClienteService clientes;
    @Autowired ContatoClienteService contatos;
    @Autowired EnderecoClienteService enderecos;
    @Autowired EntityManager entidade;

    @AfterEach
    void limparContexto() {
        TenantContext.clear();
    }

    @Test
    void normalizaCpfRecusaDuplicidadeEPermiteMesmoDocumentoEmOutraEmpresa() {
        long primeiraOficina = oficina();
        Cliente primeiraPessoa = clientes.create(pessoaFisica("Pessoa QA", "529.982.247-25"));
        long id = primeiraPessoa.getId();
        assertThat(jdbc.queryForObject("select cpf from cliente where id = ?", String.class, id))
                .isEqualTo("52998224725");

        assertThatThrownBy(() -> clientes.create(pessoaFisica("Mesmo documento", "52998224725")))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        erro -> assertThat(erro.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
        assertThatThrownBy(() -> clientes.create(pessoaFisica("Documento inválido", "111.111.111-11")))
                .isInstanceOf(BusinessException.class);

        ClienteRequest alteracao = new ClienteRequest();
        alteracao.setTipoCliente(TipoCliente.PESSOA_FISICA);
        alteracao.setNomeCompleto("Pessoa revisada");
        alteracao.setCpf("529.982.247-25");
        Cliente atualizado = clientes.update(id, alteracao);
        assertThat(atualizado.getNomeCompleto()).isEqualTo("Pessoa revisada");
        assertThat(atualizado.getEmpresaId()).isEqualTo(primeiraOficina);
        entidade.flush();
        entidade.clear();

        oficina();
        Cliente segundaPessoa = clientes.create(pessoaFisica("Pessoa da segunda oficina", "52998224725"));
        assertThat(segundaPessoa.getId()).isNotEqualTo(id);
        assertThat(clientes.search("529.982.247-25", null, null, null, null, null, null, null, null, PageRequest.of(0, 5)))
                .extracting(Cliente::getId).containsExactly(segundaPessoa.getId());
        assertThatThrownBy(() -> clientes.findById(id)).isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void filtraRazaoSocialECnpjEReconheceDocumentoLegadoComMascara() {
        long empresa = oficina();
        Long legado = jdbc.queryForObject("""
                insert into cliente (empresa_id, tipo_cliente, nome_completo, razao_social, cnpj, status)
                values (?, 'PESSOA_JURIDICA', 'Legado QA', 'Sociedade QA', '11.222.333/0001-81', 'ATIVO')
                returning id
                """, Long.class, empresa);
        clientes.create(pessoaFisica("Pessoa QA avulsa", null));

        assertThat(clientes.search(null, null, " sociedade qa ", null, null, null, null, null, null, PageRequest.of(0, 5)))
                .extracting(Cliente::getId).containsExactly(legado);
        var resultado = clientes.search(null, null, null, null, "11222333000181",
                TipoCliente.PESSOA_JURIDICA, StatusCliente.ATIVO, null, null, PageRequest.of(0, 1));
        assertThat(resultado.getTotalElements()).isOne();
        assertThat(resultado).extracting(Cliente::getId).containsExactly(legado);
        assertThat(clientes.search("11222333000181", null, null, null, null, null, null, null, null, PageRequest.of(0, 5)))
                .extracting(Cliente::getId).containsExactly(legado);
        assertThatThrownBy(() -> clientes.create(pessoaJuridica("Outra sociedade QA", "11222333000181")))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        erro -> assertThat(erro.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void filtraPorContatoEConfirmaIsolamentoDoVinculo() {
        oficina();
        Long clienteId = clientes.create(pessoaFisica("Pessoa QA de contato", null)).getId();
        ContatoClienteRequest contato = new ContatoClienteRequest();
        contato.setTipoContato(TipoContato.OUTROS);
        contato.setNome("Contato QA");
        contato.setContato("contato-qa@t.invalid");
        Long contatoId = contatos.criar(clienteId, contato).getId();

        assertThat(clientes.search(null, null, null, null, null, null, null, null, null,
                null, "contato-qa@t.invalid", null, null, PageRequest.of(0, 5)))
                .extracting(Cliente::getId).containsExactly(clienteId);
        assertThat(contatos.listarPorCliente(clienteId, PageRequest.of(0, 5)).getTotalElements()).isOne();
        long outraEmpresa = oficina();
        assertThat(clientes.search(null, null, null, null, null, null, null, null, null,
                null, "contato-qa@t.invalid", null, null, PageRequest.of(0, 5))).isEmpty();
        assertThatThrownBy(() -> contatos.listarPorCliente(clienteId, PageRequest.of(0, 5)))
                .isInstanceOf(ResourceNotFoundException.class);
        assertThat(jdbc.queryForObject("select count(*) from contatos_clientes where id = ? and empresa_id = ?",
                Long.class, contatoId, outraEmpresa)).isZero();
    }

    @Test
    void mantemContatoPrincipalAoEditarEPromoveSomenteOContatoSelecionado() {
        oficina();
        Long clienteId = clientes.create(pessoaFisica("Pessoa QA", null)).getId();
        ContatoClienteRequest contato = new ContatoClienteRequest();
        contato.setTipoContato(TipoContato.OUTROS);
        contato.setContato("Primeiro contato");
        contato.setPrincipal(true);
        Long primeiro = contatos.criar(clienteId, contato).getId();

        contato.setContato("Segundo contato");
        contato.setPrincipal(false);
        Long segundo = contatos.criar(clienteId, contato).getId();
        contato.setPrincipal(true);
        contatos.atualizar(segundo, contato);
        contato.setContato("Segundo contato revisado");
        contatos.atualizar(segundo, contato);
        entidade.flush();
        entidade.clear();

        assertThat(contatos.buscarPorId(primeiro).getPrincipal()).isFalse();
        assertThat(contatos.buscarPorId(segundo).getPrincipal()).isTrue();
        assertThat(contatos.buscarPorId(segundo).getContato()).isEqualTo("Segundo contato revisado");
    }

    @Test
    void mantemEnderecoPrincipalAoEditarEPreservaDemaisEnderecos() {
        oficina();
        Long clienteId = clientes.create(pessoaFisica("Pessoa QA", null)).getId();
        EnderecoClienteRequest endereco = new EnderecoClienteRequest();
        endereco.setCep("01001-000");
        endereco.setLogradouro("Praça da Sé");
        endereco.setNumero("1");
        endereco.setBairro("Sé");
        endereco.setCidade("São Paulo");
        endereco.setEstado("SP");
        endereco.setPrincipal(true);
        Long principal = enderecos.create(clienteId, endereco).getId();

        endereco.setPrincipal(false);
        endereco.setNumero("2");
        Long outro = enderecos.create(clienteId, endereco).getId();
        endereco.setPrincipal(true);
        endereco.setNumero("10");
        enderecos.update(clienteId, principal, endereco);
        entidade.flush();
        entidade.clear();

        assertThat(enderecos.findById(principal).getPrincipal()).isTrue();
        assertThat(enderecos.findById(principal).getNumero()).isEqualTo("10");
        assertThat(enderecos.findById(outro).getPrincipal()).isFalse();
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void cadastrosConcorrentesComMesmoCpfGravamApenasUmCliente() throws Exception {
        long empresa = oficina();
        var inicio = new CountDownLatch(1);
        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            var primeiro = executor.submit(() -> tentarCadastro(empresa, "529.982.247-25", inicio));
            var segundo = executor.submit(() -> tentarCadastro(empresa, "52998224725", inicio));
            inicio.countDown();
            assertThat(java.util.List.of(primeiro.get(15, TimeUnit.SECONDS), segundo.get(15, TimeUnit.SECONDS)))
                    .containsExactlyInAnyOrder(HttpStatus.CREATED, HttpStatus.CONFLICT);
            assertThat(jdbc.queryForObject("select count(*) from cliente where empresa_id = ?",
                    Long.class, empresa)).isOne();
        } finally {
            jdbc.update("delete from cliente where empresa_id = ?", empresa);
            jdbc.update("delete from empresa where id = ?", empresa);
        }
    }

    private HttpStatus tentarCadastro(long empresa, String cpf, CountDownLatch inicio) throws InterruptedException {
        TenantContext.setCurrentTenant(empresa);
        try {
            if (!inicio.await(5, TimeUnit.SECONDS)) {
                throw new IllegalStateException("Os dois cadastros não iniciaram.");
            }
            clientes.create(pessoaFisica("Cliente concorrente QA", cpf));
            return HttpStatus.CREATED;
        } catch (ResponseStatusException erro) {
            return HttpStatus.valueOf(erro.getStatusCode().value());
        } finally {
            TenantContext.clear();
        }
    }

    private long oficina() {
        String documento = UUID.randomUUID().toString().replace("-", "").substring(0, 14);
        Long id = jdbc.queryForObject("""
                insert into empresa (cnpj, nome_fantasia, razao_social, ativo, data_cadastro)
                values (?, 'Oficina Clientes QA', 'Oficina Clientes QA', true, current_timestamp) returning id
                """, Long.class, documento);
        TenantContext.setCurrentTenant(id);
        return id;
    }

    private Cliente pessoaFisica(String nome, String cpf) {
        Cliente cliente = new Cliente();
        cliente.setTipoCliente(TipoCliente.PESSOA_FISICA);
        cliente.setNomeCompleto(nome);
        cliente.setCpf(cpf);
        cliente.setStatus(StatusCliente.ATIVO);
        return cliente;
    }

    private Cliente pessoaJuridica(String nome, String cnpj) {
        Cliente cliente = new Cliente();
        cliente.setTipoCliente(TipoCliente.PESSOA_JURIDICA);
        cliente.setNomeCompleto(nome);
        cliente.setRazaoSocial(nome);
        cliente.setCnpj(cnpj);
        cliente.setStatus(StatusCliente.ATIVO);
        return cliente;
    }
}
