package com.neritech.saas.agendamento.service;

import com.neritech.saas.agendamento.domain.Agendamento;
import com.neritech.saas.agendamento.domain.Reagendamento;
import com.neritech.saas.agendamento.dto.ReagendamentoRequest;
import com.neritech.saas.agendamento.dto.ReagendamentoResponse;
import com.neritech.saas.agendamento.mapper.ReagendamentoMapper;
import com.neritech.saas.agendamento.repository.AgendamentoRepository;
import com.neritech.saas.agendamento.repository.ReagendamentoRepository;
import com.neritech.saas.common.tenancy.TenantAccess;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor
public class ReagendamentoService {

    private final ReagendamentoRepository repository;
    private final AgendamentoRepository agendamentoRepository;
    private final ReagendamentoMapper mapper;

    @Transactional
    public ReagendamentoResponse criar(ReagendamentoRequest request) {
        Long empresaId = TenantAccess.requireCurrent();
        Reagendamento reagendamento = mapper.toEntity(request);

        Agendamento agendamentoOriginal = agendamentoRepository.findByIdAndEmpresaId(request.agendamentoOriginalId(), empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Agendamento original nÃ£o encontrado"));
        validarDadosOriginais(request, agendamentoOriginal);
        reagendamento.setAgendamentoOriginal(agendamentoOriginal);
        reagendamento.setEmpresaId(empresaId);
        reagendamento.setClienteId(agendamentoOriginal.getClienteId());
        reagendamento.setVeiculoId(agendamentoOriginal.getVeiculoId());

        if (request.agendamentoNovoId() != null) {
            Agendamento agendamentoNovo = agendamentoRepository.findByIdAndEmpresaId(request.agendamentoNovoId(), empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("Novo agendamento nÃ£o encontrado"));
            if (!agendamentoOriginal.getClienteId().equals(agendamentoNovo.getClienteId())
                    || !java.util.Objects.equals(agendamentoOriginal.getVeiculoId(), agendamentoNovo.getVeiculoId())) {
                throw new EntityNotFoundException("Novo agendamento nÃ£o encontrado");
            }
            reagendamento.setAgendamentoNovo(agendamentoNovo);
        }

        Reagendamento salvo = repository.save(reagendamento);
        return mapper.toResponse(salvo);
    }

    @Transactional(readOnly = true)
    public ReagendamentoResponse buscarPorId(Long id) {
        Reagendamento reagendamento = repository.findByIdAndEmpresaId(id, TenantAccess.requireCurrent())
                .orElseThrow(() -> new EntityNotFoundException("Reagendamento nÃ£o encontrado"));
        return mapper.toResponse(reagendamento);
    }

    @Transactional(readOnly = true)
    public List<ReagendamentoResponse> listarPorAgendamentoOriginal(Long agendamentoOriginalId) {
        Long empresaId = TenantAccess.requireCurrent();
        if (agendamentoRepository.findByIdAndEmpresaId(agendamentoOriginalId, empresaId).isEmpty()) {
            throw new EntityNotFoundException("Agendamento original nÃ£o encontrado");
        }
        return repository.findByAgendamentoOriginalIdAndEmpresaId(agendamentoOriginalId, empresaId).stream()
                .map(mapper::toResponse)
                .toList();
    }

    @Transactional
    public void deletar(Long id) {
        Long empresaId = TenantAccess.requireCurrent();
        Reagendamento reagendamento = repository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Reagendamento nÃ£o encontrado"));
        repository.delete(reagendamento);
    }

    private void validarDadosOriginais(ReagendamentoRequest request, Agendamento original) {
        if (!java.util.Objects.equals(request.dataOriginal(), original.getDataAgendamento())
                || !java.util.Objects.equals(request.horaOriginal(), original.getHoraInicio())) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "A data e a hora originais devem corresponder ao agendamento selecionado.");
        }
    }
}
