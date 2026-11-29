package com.neritech.saas.cliente;

import com.neritech.saas.AbstractIntegrationTest;
import com.neritech.saas.cliente.domain.Cliente;
import com.neritech.saas.cliente.domain.enums.StatusCliente;
import com.neritech.saas.cliente.domain.enums.TipoCliente;
import com.neritech.saas.cliente.domain.enums.TipoContato;
import com.neritech.saas.cliente.dto.ClienteRequest;
import com.neritech.saas.cliente.dto.ContatoClienteRequest;
import com.neritech.saas.cliente.service.ClienteService;
import com.neritech.saas.cliente.service.ContatoClienteService;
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
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@Transactional
class ClientePostgresIntegrationTest extends AbstractIntegrationTest {
    @Autowired JdbcTemplate jdbc;
    @Autowired ClienteService clientes;
    @Autowired ContatoClienteService contatos;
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
