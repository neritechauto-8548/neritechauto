package com.neritech.saas.cliente.service;

import com.neritech.saas.common.exception.ResourceNotFoundException;
import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.cliente.domain.Cliente;
import com.neritech.saas.cliente.domain.enums.StatusCliente;
import com.neritech.saas.cliente.domain.enums.TipoCliente;
import com.neritech.saas.cliente.dto.ClienteRequest;
import com.neritech.saas.cliente.mapper.ClienteMapper;
import com.neritech.saas.cliente.repository.ClienteRepository;
import com.neritech.saas.cliente.repository.ClienteSpecification;
import com.neritech.saas.cliente.repository.ContatoClienteRepository;
import com.neritech.saas.cliente.repository.DocumentoClienteRepository;
import com.neritech.saas.cliente.repository.EnderecoClienteRepository;
import com.neritech.saas.veiculo.repository.VeiculoRepository;
import com.neritech.saas.common.exception.BusinessException;
import com.neritech.saas.util.DocumentoValidator;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ClienteService {

    private final ClienteRepository repository;
    private final ContatoClienteRepository contatoRepository;
    private final EnderecoClienteRepository enderecoRepository;
    private final DocumentoClienteRepository documentoRepository;
    private final VeiculoRepository veiculoRepository;

    public ClienteService(ClienteRepository repository,
                          ContatoClienteRepository contatoRepository,
                          EnderecoClienteRepository enderecoRepository,
                          DocumentoClienteRepository documentoRepository,
                          VeiculoRepository veiculoRepository) {
        this.repository = repository;
        this.contatoRepository = contatoRepository;
        this.enderecoRepository = enderecoRepository;
        this.documentoRepository = documentoRepository;
        this.veiculoRepository = veiculoRepository;
    }

    /**
     * Busca um cliente pelo seu ID.
     *
     * @param id Identificador Ãºnico do cliente
     * @return A entidade Cliente encontrada
     * @throws ResourceNotFoundException se o cliente nÃ£o for encontrado
     */
    @Transactional(readOnly = true)
    public Cliente findById(Long id) {
        return repository.findByIdScoped(id)
                .orElseThrow(() -> new ResourceNotFoundException("Cliente", "ID", id));
    }

    /**
     * Cria um novo cliente.
     *
     * @param c Entidade Cliente a ser persistida
     * @return O cliente persistido com ID gerado
     * @throws BusinessException se houver violaÃ§Ã£o de regras de negÃ³cio (ex:
     *                           duplicidade)
     */
    @Transactional
    public Cliente create(Cliente c) {
        normalizarDocumentos(c, null);
        return repository.save(c);
    }

    /**
     * Atualiza um cliente existente com base em uma entidade completa.
     * Preserva o ID e o Tenant (empresaId) originais.
     *
     * @param id Identificador do cliente a ser atualizado
     * @param c  Entidade com os novos dados
     * @return O cliente atualizado
     * @throws ResourceNotFoundException se o cliente nÃ£o for encontrado
     */
    @Transactional
    public Cliente update(Long id, Cliente c) {
        Cliente current = findById(id);
        normalizarDocumentos(c, id);
        // Garante que o id e o empresaId do registro nÃ£o sejam alterados
        c.setId(current.getId());
        c.setEmpresaId(current.getEmpresaId());
        return repository.save(c);
    }

    /**
     * Atualiza um cliente existente com base em um DTO de requisiÃ§Ã£o.
     * Aplica as alteraÃ§Ãµes na entidade recuperada do banco.
     *
     * @param id      Identificador do cliente a ser atualizado
     * @param request DTO com os dados a serem atualizados
     * @return O cliente atualizado
     * @throws ResourceNotFoundException se o cliente nÃ£o for encontrado
     */
    @Transactional
    public Cliente update(Long id, ClienteRequest request) {
        Cliente current = findById(id);
        boolean juridica = request.getTipoCliente() == TipoCliente.PESSOA_JURIDICA;
        String documento = validarDocumento(juridica ? request.getCnpj() : request.getCpf(), juridica, id);
        ClienteMapper.updateEntity(current, request);
        current.setCpf(juridica ? null : documento);
        current.setCnpj(juridica ? documento : null);
        return repository.save(current);
    }

    @Transactional
    public Cliente atualizarCategoria(Long id, String categoria) {
        Cliente cliente = findById(id);
        cliente.setCategoria(categoria == null || categoria.isBlank() ? null : categoria.trim());
        return repository.save(cliente);
    }

    private void normalizarDocumentos(Cliente cliente, Long id) {
        boolean juridica = cliente.getTipoCliente() == TipoCliente.PESSOA_JURIDICA;
        String documento = validarDocumento(juridica ? cliente.getCnpj() : cliente.getCpf(), juridica, id);
        cliente.setCpf(juridica ? null : documento);
        cliente.setCnpj(juridica ? documento : null);
    }

    private String validarDocumento(String valor, boolean juridica, Long id) {
        if (valor == null || valor.isBlank()) {
            return null;
        }
        String tipo = juridica ? "CNPJ" : "CPF";
        boolean valido = juridica ? DocumentoValidator.isValidCnpj(valor) : DocumentoValidator.isValidCpf(valor);
        if (!valido) {
            throw new BusinessException("O " + tipo + " informado é inválido.");
        }
        String documento = ClienteSpecification.normalizarDocumento(valor);
        String chave = "cliente:" + TenantContext.getCurrentTenant() + ":" + tipo + ":" + documento;
        repository.bloquearDocumentoParaEscrita(chave);
        if (repository.exists(ClienteSpecification.documentoDeOutroCliente(documento, juridica, id))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Já existe um cliente com este " + tipo + ".");
        }
        return documento;
    }

    /**
     * Remove um cliente do sistema.
     * Realiza exclusÃ£o lÃ³gica ou fÃ­sica dependendo da implementaÃ§Ã£o do repositÃ³rio.
     *
     * @param id Identificador do cliente a ser removido
     * @throws ResourceNotFoundException se o cliente nÃ£o for encontrado
     */
    @Transactional
    public void delete(Long id) {
        if (!repository.existsByIdScoped(id)) {
            throw new ResourceNotFoundException("Cliente", "ID", id);
        }
        if (veiculoRepository.existePorClienteNoEscopo(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Não é possível excluir o cliente enquanto houver veículos vinculados.");
        }

        // Dados anexos ao cadastro são removidos; veículos e históricos são preservados.
        contatoRepository.deleteByClienteIdScoped(id);
        enderecoRepository.deleteByClienteIdScoped(id);
        documentoRepository.excluirPorClienteNoEscopo(id);
        try {
            int afetados = repository.deleteByIdScoped(id);
            if (afetados == 0) {
                throw new ResourceNotFoundException("Cliente", "ID", id);
            }
        } catch (DataIntegrityViolationException vinculoExistente) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Não é possível excluir o cliente porque existem registros históricos vinculados.", vinculoExistente);
        }
    }

    /**
     * Busca um cliente pelo CPF.
     *
     * @param cpf CPF a ser pesquisado
     * @return Optional contendo o cliente se encontrado
     */
    @Transactional(readOnly = true)
    public Optional<Cliente> findByCpf(String cpf) {
        return repository.findByCpf(cpf);
    }

    /**
     * Busca um cliente pelo CNPJ.
     *
     * @param cnpj CNPJ a ser pesquisado
     * @return Optional contendo o cliente se encontrado
     */
    @Transactional(readOnly = true)
    public Optional<Cliente> findByCnpj(String cnpj) {
        return repository.findByCnpj(cnpj);
    }

    /**
     * Realiza uma busca paginada de clientes com base em mÃºltiplos filtros.
     *
     * @param nomeCompleto Filtro por nome (contÃ©m, case insensitive)
     * @param razaoSocial  Filtro por razÃ£o social (contÃ©m, case insensitive)
     * @param cpf          Filtro por CPF (exato)
     * @param cnpj         Filtro por CNPJ (exato)
     * @param tipoCliente  Filtro por tipo de cliente
     * @param status       Filtro por status
     * @param pageable     ParÃ¢metros de paginaÃ§Ã£o
     * @return PÃ¡gina de clientes encontrados
     */
    @Transactional(readOnly = true)
    public Page<Cliente> search(String busca,
            String nomeCompleto,
            String razaoSocial,
            String cpf,
            String cnpj,
            TipoCliente tipoCliente,
            StatusCliente status,
            java.time.LocalDate dataInicio,
            java.time.LocalDate dataFim,
            String nomeFantasia,
            String contato,
            com.neritech.saas.rh.domain.enums.Sexo sexo,
            String placa,
            Pageable pageable) {
        
        org.springframework.data.jpa.domain.Specification<Cliente> spec = 
            com.neritech.saas.cliente.repository.ClienteSpecification.buildSpecification(busca, nomeCompleto, razaoSocial, cpf, cnpj, tipoCliente, status, dataInicio, dataFim, nomeFantasia, contato, sexo, placa);
            
        return repository.findAll(spec, pageable);
    }
    /** Mantém consumidores anteriores que ainda enviam somente os filtros originais. */
    public Page<Cliente> search(String busca, String nomeCompleto, String razaoSocial, String cpf, String cnpj,
            TipoCliente tipoCliente, StatusCliente status, java.time.LocalDate dataInicio, java.time.LocalDate dataFim,
            Pageable pageable) {
        return search(busca, nomeCompleto, razaoSocial, cpf, cnpj, tipoCliente, status, dataInicio, dataFim,
                null, null, null, null, pageable);
    }
}
