package com.neritech.saas.integracao.service;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.configuracoes.ConfiguracoesSegurasService;
import com.neritech.saas.integracao.domain.Webhook;
import com.neritech.saas.integracao.dto.WebhookRequest;
import com.neritech.saas.integracao.dto.WebhookResponse;
import com.neritech.saas.integracao.mapper.WebhookMapper;
import com.neritech.saas.integracao.repository.WebhookRepository;
import jakarta.persistence.EntityNotFoundException;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class WebhookService {
    private final WebhookRepository repository;
    private final WebhookMapper mapper;
    private final JdbcTemplate banco;
    private final ConfiguracoesSegurasService protecao;

    @Transactional(readOnly = true)
    public List<WebhookResponse> findAll() {
        return repository.findAllByEmpresaId(TenantAccess.requireCurrent()).stream()
                .map(this::resposta).toList();
    }

    @Transactional(readOnly = true)
    public WebhookResponse findById(Long id) {
        return resposta(webhookDaEmpresa(id));
    }

    @Transactional
    public WebhookResponse create(WebhookRequest request) {
        Webhook entity = mapper.toEntity(request);
        entity.setEmpresaId(TenantAccess.requireCurrent());
        Webhook salvo = repository.saveAndFlush(entity);
        salvarSegredos(salvo, request);
        return mapper.toResponse(salvo);
    }

    @Transactional
    public WebhookResponse update(Long id, WebhookRequest request) {
        Webhook entity = webhookDaEmpresa(id);
        mapper.updateEntityFromRequest(request, entity);
        salvarSegredos(entity, request);
        return mapper.toResponse(repository.save(entity));
    }

    @Transactional
    public void delete(Long id) {
        repository.delete(webhookDaEmpresa(id));
    }

    private Webhook webhookDaEmpresa(Long id) {
        return repository.findByIdAndEmpresaId(id, TenantAccess.requireCurrent())
                .orElseThrow(() -> new EntityNotFoundException("Webhook não encontrado."));
    }

    private void salvarSegredos(Webhook webhook, WebhookRequest request) {
        banco.update("""
                insert into segredos_webhook (empresa_id, webhook_id, headers_cifrados, segredo_cifrado)
                values (?, ?, ?, ?)
                on conflict (empresa_id, webhook_id) do update
                set headers_cifrados = excluded.headers_cifrados, segredo_cifrado = excluded.segredo_cifrado
                """, webhook.getEmpresaId(), webhook.getId(), protecao.cifrarSegredo(request.headers()),
                protecao.cifrarSegredo(request.secretKey()));
    }

    private WebhookResponse resposta(Webhook webhook) {
        byte[] headers = banco.query("""
                select headers_cifrados from segredos_webhook where empresa_id = ? and webhook_id = ?
                """, rs -> rs.next() ? rs.getBytes(1) : null, webhook.getEmpresaId(), webhook.getId());
        webhook.setHeaders(protecao.decifrarSegredo(headers));
        return mapper.toResponse(webhook);
    }
}
