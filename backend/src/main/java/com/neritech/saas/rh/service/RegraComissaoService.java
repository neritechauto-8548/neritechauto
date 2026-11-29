package com.neritech.saas.rh.service;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.empresa.domain.Setor;
import com.neritech.saas.empresa.repository.SetorRepository;
import com.neritech.saas.rh.domain.Funcionario;
import com.neritech.saas.rh.domain.RegraComissao;
import com.neritech.saas.rh.dto.RegraComissaoRequest;
import com.neritech.saas.rh.dto.RegraComissaoResponse;
import com.neritech.saas.rh.mapper.RegraComissaoMapper;
import com.neritech.saas.rh.repository.FuncionarioRepository;
import com.neritech.saas.rh.repository.RegraComissaoRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import com.neritech.saas.common.exception.BusinessException;
import java.util.List;
import java.util.Objects;

@Service
public class RegraComissaoService {

    private final RegraComissaoRepository repository;
    private final FuncionarioRepository funcionarioRepository;
    private final SetorRepository setorRepository;
    private final RegraComissaoMapper mapper;

    public RegraComissaoService(RegraComissaoRepository repository,
                                FuncionarioRepository funcionarioRepository,
                                SetorRepository setorRepository,
                                RegraComissaoMapper mapper) {
        this.repository = repository;
        this.funcionarioRepository = funcionarioRepository;
        this.setorRepository = setorRepository;
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public Page<RegraComissaoResponse> listarPorFuncionario(Long funcionarioId, Pageable pageable) {
        Long empresaId = TenantAccess.requireCurrent();
        buscarFuncionario(funcionarioId, empresaId);
        return repository.findByEmpresaIdAndFuncionarioId(empresaId, funcionarioId, pageable)
                .map(mapper::toResponse);
    }

    private void validarRegraDeNegocio(RegraComissaoRequest request) {
        boolean temServico = "SIM".equals(request.getSobreServico());
        boolean temProdutos = "SIM".equals(request.getSobreProdutos());
        String faturamentoGeral = request.getFaturamentoGeral();
        boolean temFaturamento = faturamentoGeral != null && faturamentoGeral.startsWith("SIM");

        if (!temServico && !temProdutos && !temFaturamento) {
            throw new BusinessException("A regra deve comissionar sobre serviços, produtos ou faturamento geral.");
        }

        if (request.getDataInicio() == null) {
            throw new BusinessException("A data de início da regra é obrigatória.");
        }

        if (request.getDataFinal() != null && request.getDataFinal().isBefore(request.getDataInicio())) {
            throw new BusinessException("A data final não pode ser anterior à data de início.");
        }
    }

    private void processarAutoFechamento(Long currentId, Long empresaId, Long funcionarioId, RegraComissaoRequest request) {
        if (Boolean.FALSE.equals(request.getAtivo())) return;
        var dataInicio = request.getDataInicio();
        var setorId = request.getSetorId();
        List<RegraComissao> regrasExistentes = repository.findByEmpresaIdAndFuncionarioId(empresaId, funcionarioId);
        for (RegraComissao regra : regrasExistentes) {
            if (currentId != null && regra.getId().equals(currentId)) {
                continue;
            }

            if (Boolean.TRUE.equals(regra.getAtivo())) {
                boolean mesmoSetor = (setorId == null && regra.getSetor() == null) 
                        || (setorId != null && regra.getSetor() != null && regra.getSetor().getId().equals(setorId));

                if (mesmoSetor) {
                    java.time.LocalDateTime rInicio = regra.getDataInicio();
                    java.time.LocalDateTime rFinal = regra.getDataFinal();

                    if (rInicio.isBefore(dataInicio)) {
                        if (rFinal == null || rFinal.isAfter(dataInicio)) {
                            regra.setDataFinal(dataInicio);
                            regra.setAtivo(false);
                            repository.save(regra);
                        }
                    } else {
                        // Se a regra anterior começa na mesma data ou depois, desativa
                        regra.setAtivo(false);
                        repository.save(regra);
                    }
                }
            }
        }
    }

    @Transactional
    public RegraComissaoResponse criar(RegraComissaoRequest request) {
        Long empresaId = empresaDoPedido(request);
        Funcionario funcionario = buscarFuncionario(request.getFuncionarioId(), empresaId);
        validarRegraDeNegocio(request);
        Setor setor = buscarSetor(request.getSetorId(), empresaId);
        processarAutoFechamento(null, empresaId, funcionario.getId(), request);

        RegraComissao entity = mapper.toEntity(request);
        entity.setFuncionario(funcionario);
        entity.setEmpresaId(empresaId);
        entity.setSetor(setor);
        if (entity.getAtivo() == null) entity.setAtivo(true);

        entity = repository.save(entity);
        return mapper.toResponse(entity);
    }

    @Transactional
    public RegraComissaoResponse atualizar(Long id, RegraComissaoRequest request) {
        Long empresaId = empresaDoPedido(request);
        RegraComissao entity = buscarRegra(id, empresaId);
        Long funcionarioId = entity.getFuncionario().getId();
        if (request.getFuncionarioId() != null && !Objects.equals(request.getFuncionarioId(), funcionarioId)) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Funcionário da regra não pode ser alterado");
        }
        buscarFuncionario(funcionarioId, empresaId);
        validarRegraDeNegocio(request);
        Setor setor = buscarSetor(request.getSetorId(), empresaId);
        if (request.getAtivo() == null) request.setAtivo(entity.getAtivo());
        processarAutoFechamento(id, empresaId, funcionarioId, request);

        mapper.updateEntity(request, entity);

        entity.setSetor(setor);

        entity = repository.save(entity);
        return mapper.toResponse(entity);
    }

    @Transactional
    public void excluir(Long id) {
        repository.delete(buscarRegra(id, TenantAccess.requireCurrent()));
    }

    private Long empresaDoPedido(RegraComissaoRequest request) {
        return request.getEmpresaId() == null ? TenantAccess.requireCurrent() : TenantAccess.require(request.getEmpresaId());
    }

    private Funcionario buscarFuncionario(Long id, Long empresaId) {
        if (id == null) throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Informe o funcionário");
        return funcionarioRepository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Funcionário não encontrado"));
    }

    private Setor buscarSetor(Long id, Long empresaId) {
        if (id == null) return null;
        return setorRepository.findById(id).filter(setor -> empresaId.equals(setor.getEmpresa().getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Setor não encontrado"));
    }

    private RegraComissao buscarRegra(Long id, Long empresaId) {
        return repository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Regra não encontrada"));
    }
}
