package com.neritech.saas.comunicacao.service;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.common.exception.BusinessException;
import com.neritech.saas.comunicacao.domain.enums.TipoComunicacao;
import com.neritech.saas.comunicacao.domain.enums.StatusComunicacao;
import com.neritech.saas.comunicacao.domain.ComunicacaoEnviada;
import com.neritech.saas.comunicacao.dto.ComunicacaoEnviadaRequest;
import com.neritech.saas.comunicacao.dto.ComunicacaoEnviadaResponse;
import com.neritech.saas.comunicacao.mapper.ComunicacaoEnviadaMapper;
import com.neritech.saas.comunicacao.repository.ComunicacaoEnviadaRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import com.neritech.saas.comunicacao.domain.enums.DestinatarioTipo;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Map;
import java.util.stream.Collectors;
import jakarta.persistence.criteria.Predicate;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class ComunicacaoEnviadaService {

    private final ComunicacaoEnviadaRepository repository;
    private final ComunicacaoEnviadaMapper mapper;
    private final EmailSenderService emailSenderService;
    private final UsuarioRepository usuarioRepository;

    @Transactional(readOnly = true)
    public Page<ComunicacaoEnviadaResponse> findAll(Long empresaId, Pageable pageable) {
        return findAll(empresaId, pageable, null, null, null, null, null);
    }

    @Transactional(readOnly = true)
    public Page<ComunicacaoEnviadaResponse> findAll(
            Long empresaId, Pageable pageable, Long clienteId, TipoComunicacao canal,
            StatusComunicacao status, LocalDate dataInicio, LocalDate dataFim) {
        return findAll(empresaId, pageable, clienteId, canal, status, dataInicio, dataFim, null);
    }

    @Transactional(readOnly = true)
    public Page<ComunicacaoEnviadaResponse> findAll(
            Long empresaId, Pageable pageable, Long clienteId, TipoComunicacao canal,
            StatusComunicacao status, LocalDate dataInicio, LocalDate dataFim, String busca) {
        TenantAccess.require(empresaId);
        if (dataInicio != null && dataFim != null && dataInicio.isAfter(dataFim)) {
            throw new BusinessException("A data inicial deve ser anterior ou igual à data final.");
        }

        Specification<ComunicacaoEnviada> filtros = (root, query, cb) -> {
            var conditions = new ArrayList<Predicate>();
            conditions.add(cb.equal(root.get("empresaId"), empresaId));
            if (clienteId != null) {
                conditions.add(cb.equal(root.get("destinatarioTipo"), DestinatarioTipo.CLIENTE));
                conditions.add(cb.equal(root.get("destinatarioId"), clienteId));
            }
            if (canal != null) conditions.add(cb.equal(root.get("tipoComunicacao"), canal));
            if (status != null) conditions.add(cb.equal(root.get("status"), status));
            if (dataInicio != null) {
                conditions.add(cb.greaterThanOrEqualTo(root.get("dataCadastro"),
                    dataInicio.atStartOfDay()));
            }
            if (dataFim != null) {
                conditions.add(cb.lessThan(root.get("dataCadastro"),
                    dataFim.plusDays(1).atStartOfDay()));
            }
            if (busca != null && !busca.isBlank()) {
                String termo = "%" + busca.trim().toLowerCase(java.util.Locale.ROOT)
                        .replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
                conditions.add(cb.like(cb.lower(root.get("assunto")), termo, '\\'));
            }
            return cb.and(conditions.toArray(new Predicate[0]));
        };
        Page<ComunicacaoEnviadaResponse> page = repository.findAll(filtros, pageable).map(mapper::toResponse);
        var ids = page.getContent().stream().map(ComunicacaoEnviadaResponse::usuarioEnvio)
                .filter(java.util.Objects::nonNull).distinct().toList();
        if (ids.isEmpty()) return page;
        Map<Long, String> nomes = usuarioRepository.findNomesCompletosByIdsAndEmpresaId(ids, empresaId).stream()
                .collect(Collectors.toMap(row -> ((Number) row[0]).longValue(), row -> (String) row[1]));
        return page.map(item -> item.comNomeUsuarioEnvio(nomes.get(item.usuarioEnvio())));
    }

    @Transactional(readOnly = true)
    public ComunicacaoEnviadaResponse findById(Long id) {
        ComunicacaoEnviada entity = repository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Comunicação não encontrada com id: " + id));
        TenantAccess.require(entity.getEmpresaId());
        return mapper.toResponse(entity);
    }

    public ComunicacaoEnviadaResponse create(ComunicacaoEnviadaRequest request) {
        TenantAccess.require(request.empresaId());
        // Não simular integração WhatsApp/SMS/PUSH/telefonia, nem afirmar
        // entrega de mensagens sem confirmação real do provedor.
        if (request.tipoComunicacao() != TipoComunicacao.EMAIL) {
            throw new BusinessException("O envio por este canal ainda não possui provedor integrado.");
        }
        if (request.agendadaPara() != null) {
            throw new BusinessException("Agendamento de mensagens ainda não está disponível.");
        }
        ComunicacaoEnviada entity = mapper.toEntity(request);
        // O cliente HTTP não controla o status operacional da mensagem.
        entity.setStatus(StatusComunicacao.FALHOU);
        entity.setDataEnvio(null);
        entity.setErroEnvio(null);
        try {
            emailSenderService.enviarEmailCrm(
                request.destinatarioContato(),
                request.assunto() != null ? request.assunto() : "Notificação NERITECH AUTO",
                request.conteudo()
            );
            // SMTP aceitou o envio. Isso não confirma entrega nem leitura.
            entity.setStatus(StatusComunicacao.ENVIADA);
            entity.setDataEnvio(java.time.LocalDateTime.now());
        } catch (Exception e) {
            entity.setStatus(StatusComunicacao.FALHOU);
            // Não persistir mensagens internas do provedor (podem conter dados sensíveis).
            entity.setErroEnvio("Falha no envio SMTP. Confira a configuração e os registros do servidor.");
        }

        return mapper.toResponse(repository.save(entity));
    }

    public ComunicacaoEnviadaResponse update(Long id, ComunicacaoEnviadaRequest request) {
        TenantAccess.require(request.empresaId());
        ComunicacaoEnviada entity = repository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("ComunicaÃ§Ã£o nÃ£o encontrada com id: " + id));

        TenantAccess.require(entity.getEmpresaId());
        // O status e os timestamps resultam do provedor/servidor, nunca
        // de dados editáveis pelo usuário ou pelo cliente HTTP.
        StatusComunicacao actualStatus = entity.getStatus();
        var actualSentAt = entity.getDataEnvio();
        var actualDeliveryAt = entity.getDataEntrega();
        var actualReadAt = entity.getDataLeitura();
        String actualError = entity.getErroEnvio();
        mapper.updateEntity(request, entity);
        entity.setStatus(actualStatus);
        entity.setDataEnvio(actualSentAt);
        entity.setDataEntrega(actualDeliveryAt);
        entity.setDataLeitura(actualReadAt);
        entity.setErroEnvio(actualError);
        ComunicacaoEnviada updatedEntity = repository.save(entity);
        return mapper.toResponse(updatedEntity);
    }

    public void delete(Long id) {
        ComunicacaoEnviada entity = repository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Comunicação não encontrada com id: " + id));
        TenantAccess.require(entity.getEmpresaId());
        repository.delete(entity);
    }
}
