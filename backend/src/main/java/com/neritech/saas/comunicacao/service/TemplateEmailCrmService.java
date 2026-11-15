package com.neritech.saas.comunicacao.service;

import com.neritech.saas.comunicacao.domain.TemplateComunicacao;
import com.neritech.saas.comunicacao.domain.enums.CategoriaTemplate;
import com.neritech.saas.comunicacao.domain.enums.PublicoCrmTemplate;
import com.neritech.saas.comunicacao.domain.enums.TipoTemplate;
import com.neritech.saas.comunicacao.dto.TemplateEmailCrmRequest;
import com.neritech.saas.comunicacao.dto.TemplateEmailCrmResponse;
import com.neritech.saas.comunicacao.repository.TemplateComunicacaoRepository;
import com.neritech.saas.common.exception.BusinessException;
import com.neritech.saas.gestaoUsuarios.service.UsuarioService;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class TemplateEmailCrmService {
    private final TemplateComunicacaoRepository repository;
    private final UsuarioService usuarioService;

    @Transactional(readOnly = true)
    public Page<TemplateEmailCrmResponse> listar(Pageable pageable) {
        long empresa = empresaAtual();
        return repository.findByEmpresaIdAndTipoTemplateAndPublicoCrmIsNotNullAndAtivoTrue(
                empresa, TipoTemplate.EMAIL, pageable).map(this::response);
    }

    @Transactional(readOnly = true)
    public TemplateEmailCrmResponse buscar(long id) { return response(obter(id)); }

    public TemplateEmailCrmResponse criar(TemplateEmailCrmRequest request) {
        validar(request, null);
        TemplateComunicacao entity = new TemplateComunicacao();
        entity.setEmpresaId(empresaAtual());
        entity.setNome(nomeInterno(request));
        entity.setTipoTemplate(TipoTemplate.EMAIL);
        entity.setCategoria(categoria(request.publico()));
        entity.setPublicoCrm(request.publico());
        entity.setAssunto(request.assunto().trim());
        entity.setConteudo(request.conteudo().trim());
        entity.setVariaveisDisponiveis("[\"cliente.nome\",\"cliente.email\",\"cliente.cpf\",\"cliente.cnpj\",\"cliente.veiculos\"]");
        entity.setAtivo(true);
        return response(repository.save(entity));
    }

    public TemplateEmailCrmResponse atualizar(long id, TemplateEmailCrmRequest request) {
        validar(request, id);
        TemplateComunicacao entity = obter(id);
        entity.setPublicoCrm(request.publico());
        entity.setCategoria(categoria(request.publico()));
        entity.setAssunto(request.assunto().trim());
        entity.setConteudo(request.conteudo().trim());
        entity.setNome(nomeInterno(request));
        return response(repository.save(entity));
    }

    public void inativar(long id) {
        TemplateComunicacao entity = obter(id);
        entity.setAtivo(false);
        repository.save(entity);
    }

    private TemplateComunicacao obter(long id) {
        return repository.findByIdAndEmpresaIdAndTipoTemplateAndPublicoCrmIsNotNull(
                id, empresaAtual(), TipoTemplate.EMAIL)
                .orElseThrow(() -> new EntityNotFoundException("Template de e-mail do CRM não encontrado."));
    }

    private long empresaAtual() {
        Long empresa = usuarioService.getCurrentUser().getEmpresaId();
        if (empresa == null || empresa <= 0) throw new BusinessException("Não foi possível identificar a empresa autenticada.");
        return empresa;
    }

    private void validar(TemplateEmailCrmRequest request, Long id) {
        long empresa = empresaAtual();
        String nome = nomeInterno(request);
        boolean existe = id == null
                ? repository.existsByEmpresaIdAndTipoTemplateAndPublicoCrmAndAtivoTrueAndNomeIgnoreCase(
                        empresa, TipoTemplate.EMAIL, request.publico(), nome)
                : repository.existsByEmpresaIdAndTipoTemplateAndPublicoCrmAndAtivoTrueAndNomeIgnoreCaseAndIdNot(
                        empresa, TipoTemplate.EMAIL, request.publico(), nome, id);
        if (existe) throw new BusinessException("Já existe um template ativo para este público e assunto.");
        if (request.conteudo().trim().length() < 10)
            throw new BusinessException("O conteúdo do e-mail deve ter pelo menos 10 caracteres.");
    }

    private String nomeInterno(TemplateEmailCrmRequest request) {
        String assunto = request.assunto().trim();
        return assunto.length() <= 100 ? assunto : assunto.substring(0, 100);
    }

    private CategoriaTemplate categoria(PublicoCrmTemplate publico) {
        return switch (publico) {
            case ANIVERSARIANTES -> CategoriaTemplate.ANIVERSARIO;
            case PESQUISA_SATISFACAO -> CategoriaTemplate.PESQUISA_SATISFACAO;
            case OS_SEM_MOVIMENTO, VENDAS_SEM_MOVIMENTO -> CategoriaTemplate.PROMOCIONAL;
            case PROXIMAS_REVISOES, SERVICOS_FUTUROS -> CategoriaTemplate.LEMBRETE;
        };
    }

    private TemplateEmailCrmResponse response(TemplateComunicacao entity) {
        return new TemplateEmailCrmResponse(entity.getId(), entity.getPublicoCrm(), entity.getAssunto(),
                entity.getConteudo(), entity.getAtivo(), entity.getDataCadastro(), entity.getDataAtualizacao());
    }
}
