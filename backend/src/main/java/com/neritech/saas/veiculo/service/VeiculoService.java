package com.neritech.saas.veiculo.service;

import com.neritech.saas.cliente.domain.Cliente;
import com.neritech.saas.cliente.repository.ClienteRepository;
import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.veiculo.domain.MarcaVeiculo;
import com.neritech.saas.veiculo.repository.MarcaVeiculoRepository;
import com.neritech.saas.veiculo.domain.AnoModelo;
import com.neritech.saas.veiculo.domain.ModeloVeiculo;
import com.neritech.saas.veiculo.repository.AnoModeloRepository;
import com.neritech.saas.veiculo.repository.ModeloVeiculoRepository;
import com.neritech.saas.veiculo.domain.TipoCombustivel;
import com.neritech.saas.veiculo.repository.TipoCombustivelRepository;
import com.neritech.saas.veiculo.domain.Veiculo;
import com.neritech.saas.veiculo.dto.VeiculoRequest;
import com.neritech.saas.veiculo.dto.VeiculoResponse;
import com.neritech.saas.veiculo.dto.FiltroVeiculos;
import com.neritech.saas.veiculo.dto.DadosManuaisVeiculo;
import com.neritech.saas.veiculo.mapper.VeiculoMapper;
import com.neritech.saas.veiculo.repository.ConsultaVeiculos;
import com.neritech.saas.veiculo.repository.VeiculoRepository;
import com.neritech.saas.veiculo.domain.enums.StatusVeiculo;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.time.Year;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional
public class VeiculoService {

    private final VeiculoRepository repository;
    private final ClienteRepository clienteRepository;
    private final MarcaVeiculoRepository marcaRepository;
    private final ModeloVeiculoRepository modeloRepository;
    private final AnoModeloRepository anoModeloRepository;
    private final TipoCombustivelRepository tipoCombustivelRepository;
    private final VeiculoMapper mapper;
    private final HistoricoCadastroVeiculo historico;

    public VeiculoService(VeiculoRepository repository,
            ClienteRepository clienteRepository,
            MarcaVeiculoRepository marcaRepository,
            ModeloVeiculoRepository modeloRepository,
            AnoModeloRepository anoModeloRepository,
            TipoCombustivelRepository tipoCombustivelRepository,
            VeiculoMapper mapper,
            HistoricoCadastroVeiculo historico) {
        this.repository = repository;
        this.clienteRepository = clienteRepository;
        this.marcaRepository = marcaRepository;
        this.modeloRepository = modeloRepository;
        this.anoModeloRepository = anoModeloRepository;
        this.tipoCombustivelRepository = tipoCombustivelRepository;
        this.mapper = mapper;
        this.historico = historico;
    }

    public VeiculoResponse create(VeiculoRequest request) {
        Long tenantId = TenantAccess.requireCurrent();
        historico.bloquearEscritas(tenantId);
        // O cliente vinculado tem de pertencer à empresa da sessão.
        Cliente cliente = clienteRepository.findByIdScoped(request.clienteId())
                .orElseThrow(() -> new EntityNotFoundException("Cliente não encontrado"));

        MarcaVeiculo marca = null;
        if (request.marcaId() != null) {
            marca = marcaRepository.findById(request.marcaId())
                    .orElseThrow(() -> new EntityNotFoundException("Marca não encontrada"));
        }

        ModeloVeiculo modelo = null;
        if (request.modeloId() != null) {
            modelo = modeloRepository.findById(request.modeloId())
                    .orElseThrow(() -> new EntityNotFoundException("Modelo não encontrado"));
        }
        if (modelo != null && (marca == null || !modelo.getMarca().getId().equals(marca.getId()))) {
            throw new IllegalArgumentException("O modelo não pertence à marca informada");
        }

        AnoModelo anoModelo = null;
        if (request.anoModeloId() != null) {
            anoModelo = anoModeloRepository.findById(request.anoModeloId())
                    .orElseThrow(() -> new EntityNotFoundException("Ano Modelo não encontrado"));
        }

        TipoCombustivel tipoCombustivel = null;
        if (request.combustivelId() != null) {
            tipoCombustivel = tipoCombustivelRepository.findById(request.combustivelId())
                    .orElseThrow(() -> new EntityNotFoundException("Tipo de Combustível não encontrado"));
        }

        validarAnoDoModelo(anoModelo, modelo);

        Identificadores identificadores = validarIdentificadores(tenantId, null, request);
        validarQuilometragem(null, request.quilometragemAtual(), request.justificativaQuilometragem());
        Veiculo entity = mapper.toEntity(request);
        aplicarIdentificadores(entity, identificadores);
        aplicarDadosManuais(entity, request);
        entity.setEmpresaId(tenantId);
        entity.setCliente(cliente);
        entity.setMarca(marca);
        entity.setModelo(modelo);
        entity.setAnoModelo(anoModelo);
        entity.setTipoCombustivel(tipoCombustivel);
        if (entity.getStatus() == null) entity.setStatus(StatusVeiculo.ATIVO);

        Veiculo salvo = repository.saveAndFlush(entity);
        if (request.quilometragemAtual() != null) {
            historico.registrarQuilometragem(tenantId, salvo.getId(), null,
                    request.quilometragemAtual(), null, "CADASTRO");
        }
        historico.auditar(tenantId, salvo.getId(), "INSERT");
        return mapper.toResponse(salvo);
    }

    public VeiculoResponse update(Long id, VeiculoRequest request) {
        return update(id, request, null);
    }

    public VeiculoResponse update(Long id, VeiculoRequest request, Integer versaoEsperada) {
        Long tenantId = TenantAccess.requireCurrent();
        historico.bloquearEscritas(tenantId);
        Veiculo entity = repository.findByIdAndEmpresaId(id, tenantId)
                .orElseThrow(() -> new EntityNotFoundException("Veículo não encontrado"));
        if (versaoEsperada != null && !Objects.equals(versaoEsperada, entity.getVersao())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "O veículo foi alterado por outra pessoa. Reabra o cadastro.");
        }

        Cliente cliente = clienteRepository.findByIdScoped(request.clienteId())
                .orElseThrow(() -> new EntityNotFoundException("Cliente não encontrado"));

        MarcaVeiculo marca = null;
        if (request.marcaId() != null) {
            marca = marcaRepository.findById(request.marcaId())
                    .orElseThrow(() -> new EntityNotFoundException("Marca não encontrada"));
        }

        ModeloVeiculo modelo = null;
        if (request.modeloId() != null) {
            modelo = modeloRepository.findById(request.modeloId())
                    .orElseThrow(() -> new EntityNotFoundException("Modelo não encontrado"));
        }
        if (modelo != null && (marca == null || !modelo.getMarca().getId().equals(marca.getId()))) {
            throw new IllegalArgumentException("O modelo não pertence à marca informada");
        }

        AnoModelo anoModelo = null;
        if (request.anoModeloId() != null) {
            anoModelo = anoModeloRepository.findById(request.anoModeloId())
                    .orElseThrow(() -> new EntityNotFoundException("Ano Modelo não encontrado"));
        }

        TipoCombustivel tipoCombustivel = null;
        if (request.combustivelId() != null) {
            tipoCombustivel = tipoCombustivelRepository.findById(request.combustivelId())
                    .orElseThrow(() -> new EntityNotFoundException("Tipo de Combustível não encontrado"));
        }

        validarAnoDoModelo(anoModelo, modelo);
        Identificadores identificadores = validarIdentificadores(tenantId, entity, request);
        Long proprietarioAnterior = entity.getCliente().getId();
        Integer kmAnterior = entity.getQuilometragemAtual();
        Integer kmCadastro = entity.getQuilometragemCadastro();
        StatusVeiculo statusAnterior = entity.getStatus();
        validarQuilometragem(kmAnterior, request.quilometragemAtual(), request.justificativaQuilometragem());

        mapper.updateEntityFromRequest(request, entity);
        aplicarIdentificadores(entity, identificadores);
        aplicarDadosManuais(entity, request);
        entity.setQuilometragemCadastro(kmCadastro);
        if (request.quilometragemAtual() == null) entity.setQuilometragemAtual(kmAnterior);
        if (request.status() == null) entity.setStatus(statusAnterior);
        entity.setCliente(cliente);
        entity.setMarca(marca);
        entity.setModelo(modelo);
        entity.setAnoModelo(anoModelo);
        entity.setTipoCombustivel(tipoCombustivel);

        Veiculo salvo = repository.saveAndFlush(entity);
        if (!Objects.equals(proprietarioAnterior, cliente.getId())) {
            historico.transferir(tenantId, id, proprietarioAnterior, cliente.getId());
        }
        if (request.quilometragemAtual() != null && !Objects.equals(kmAnterior, request.quilometragemAtual())) {
            historico.registrarQuilometragem(tenantId, id, kmAnterior,
                    request.quilometragemAtual(), limpar(request.justificativaQuilometragem()), "EDICAO");
        }
        historico.auditar(tenantId, id, "UPDATE");
        return mapper.toResponse(salvo);
    }

    @Transactional(readOnly = true)
    public VeiculoResponse findById(Long id) {
        return repository.findByIdAndEmpresaId(id, TenantAccess.requireCurrent())
                .map(mapper::toResponse)
                .orElseThrow(() -> new EntityNotFoundException("Veículo não encontrado"));
    }

    @Transactional(readOnly = true)
    public List<VeiculoResponse> findAll() {
        Long tenantId = TenantAccess.requireCurrent();
        return repository.findByEmpresaId(tenantId).stream()
                .map(mapper::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<VeiculoResponse> findByCliente(Long clienteId) {
        Long tenantId = TenantAccess.requireCurrent();
        return repository.findByClienteIdAndEmpresaId(clienteId, tenantId).stream()
                .map(mapper::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public Page<VeiculoResponse> paginar(FiltroVeiculos filtro, int pagina, int tamanho, String ordem) {
        Long empresa = TenantAccess.requireCurrent();
        if (pagina < 0 || tamanho < 1 || tamanho > 100) {
            throw new IllegalArgumentException("Informe uma página válida com até 100 registros.");
        }
        if (!List.of("recentes", "placa", "marca", "modelo", "cliente").contains(ordem)) {
            throw new IllegalArgumentException("Ordenação de veículos desconhecida.");
        }
        return repository.findAll(ConsultaVeiculos.porEmpresa(empresa, filtro, ordem),
                PageRequest.of(pagina, tamanho)).map(mapper::toResponse);
    }

    /** Consulta apenas registros da empresa autenticada, sem serviços externos. */
    @Transactional(readOnly = true)
    public Optional<VeiculoResponse> findInternoByPlaca(String placa) {
        Long tenantId = TenantAccess.requireCurrent();
        String normalizada = IdentificacaoVeiculo.placa(placa);
        if (normalizada == null) return Optional.empty();
        return repository.findByEmpresaIdAndPlacaIgnoreCase(tenantId, normalizada).map(mapper::toResponse);
    }

    @Transactional(readOnly = true)
    public Optional<VeiculoResponse> findInternoByChassi(String chassi) {
        Long tenantId = TenantAccess.requireCurrent();
        String normalizado = IdentificacaoVeiculo.chassi(chassi);
        if (normalizado == null) return Optional.empty();
        List<Veiculo> encontrados = repository.findTop2ByEmpresaIdAndChassiIgnoreCase(tenantId, normalizado);
        if (encontrados.size() > 1) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Chassi duplicado na oficina. Consulte os cadastros pela placa.");
        }
        return encontrados.stream().findFirst().map(mapper::toResponse);
    }

    private static void validarAnoDoModelo(AnoModelo ano, ModeloVeiculo modelo) {
        if (ano != null && (modelo == null || !ano.getModelo().getId().equals(modelo.getId()))) {
            throw new IllegalArgumentException("O ano informado não pertence ao modelo selecionado.");
        }
    }

    private static void aplicarDadosManuais(Veiculo veiculo, VeiculoRequest request) {
        DadosManuaisVeiculo dados = request.dadosManuais();
        if (dados != null && (request.marcaId() != null || request.modeloId() != null || request.anoModeloId() != null)) {
            throw new IllegalArgumentException("Escolha o catálogo ou informe os dados do veículo manualmente.");
        }
        if (dados != null) {
            if (limpar(dados.marca()) == null || limpar(dados.modelo()) == null) {
                throw new IllegalArgumentException("Informe marca e modelo para o cadastro manual.");
            }
            Integer fabricacao = dados.anoFabricacao();
            Integer anoModelo = dados.anoModelo();
            int limite = Year.now().getValue() + 2;
            if (anoForaDaFaixa(fabricacao, limite) || anoForaDaFaixa(anoModelo, limite)
                    || (fabricacao != null && anoModelo != null && (anoModelo < fabricacao - 1 || anoModelo > fabricacao + 2))) {
                throw new IllegalArgumentException("Confira os anos de fabricação e de modelo.");
            }
        }
        if (dados == null && request.marcaId() == null && request.modeloId() == null) return;
        veiculo.setMarcaInformada(dados == null ? null : limpar(dados.marca()));
        veiculo.setModeloInformado(dados == null ? null : limpar(dados.modelo()));
        veiculo.setVersaoInformada(dados == null ? null : limpar(dados.versaoModelo()));
        veiculo.setAnoFabricacaoInformado(dados == null ? null : dados.anoFabricacao());
        veiculo.setAnoModeloInformado(dados == null ? null : dados.anoModelo());
    }

    private static boolean anoForaDaFaixa(Integer ano, int limite) {
        return ano != null && (ano < 1886 || ano > limite);
    }

    private static String limpar(String valor) {
        return valor == null || valor.isBlank() ? null : valor.strip();
    }

    private static void validarQuilometragem(Integer anterior, Integer atual, String justificativa) {
        if (atual == null) return;
        if (atual < 0) throw new IllegalArgumentException("A quilometragem não pode ser negativa.");
        if (anterior != null && atual < anterior && limpar(justificativa) == null) {
            throw new IllegalArgumentException("Justifique a redução da quilometragem, por exemplo, troca de hodômetro.");
        }
    }

    private Identificadores validarIdentificadores(Long empresa, Veiculo atual, VeiculoRequest request) {
        long id = atual == null ? 0L : atual.getId();
        String placa = atual != null && Objects.equals(atual.getPlaca(), request.placa())
                ? atual.getPlaca() : IdentificacaoVeiculo.placa(request.placa());
        if (placa == null) throw new IllegalArgumentException("A placa é obrigatória.");
        String chassi = atual != null && Objects.equals(atual.getChassi(), request.chassi())
                ? atual.getChassi() : IdentificacaoVeiculo.chassi(request.chassi());
        String renavam = atual != null && Objects.equals(atual.getRenavam(), request.renavam())
                ? atual.getRenavam() : IdentificacaoVeiculo.renavam(request.renavam());
        if ((atual == null || !Objects.equals(atual.getPlaca(), placa))
                && repository.existsByEmpresaIdAndPlacaIgnoreCaseAndIdNot(empresa, placa, id)) {
            throw duplicado("placa");
        }
        if (chassi != null && (atual == null || !Objects.equals(atual.getChassi(), chassi))
                && repository.existsByEmpresaIdAndChassiIgnoreCaseAndIdNot(empresa, chassi, id)) {
            throw duplicado("chassi");
        }
        if (renavam != null && (atual == null || !Objects.equals(atual.getRenavam(), renavam))
                && repository.existsByEmpresaIdAndRenavamAndIdNot(empresa, renavam, id)) {
            throw duplicado("RENAVAM");
        }
        return new Identificadores(placa, chassi, renavam);
    }

    private static void aplicarIdentificadores(Veiculo veiculo, Identificadores identificadores) {
        veiculo.setPlaca(identificadores.placa());
        veiculo.setChassi(identificadores.chassi());
        veiculo.setRenavam(identificadores.renavam());
    }

    private static ResponseStatusException duplicado(String campo) {
        return new ResponseStatusException(HttpStatus.CONFLICT, "Já existe um veículo com este identificador na oficina: " + campo + ".");
    }

    private record Identificadores(String placa, String chassi, String renavam) {}

    @Transactional(readOnly = true)
    public List<HistoricoCadastroVeiculo.Movimento> movimentos(Long id) {
        Long empresa = TenantAccess.requireCurrent();
        repository.findByIdAndEmpresaId(id, empresa)
                .orElseThrow(() -> new EntityNotFoundException("Veículo não encontrado"));
        return historico.listar(empresa, id);
    }

    public void delete(Long id) {
        Long empresa = TenantAccess.requireCurrent();
        historico.bloquearEscritas(empresa);
        Veiculo entity = repository.findByIdAndEmpresaId(id, empresa)
                .orElseThrow(() -> new EntityNotFoundException("Veículo não encontrado"));
        if (historico.temVinculos(empresa, id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "O veículo possui histórico ou vínculos. Inative-o para preservar os registros.");
        }
        repository.delete(entity);
        repository.flush();
        historico.auditar(empresa, id, "DELETE");
    }
}
