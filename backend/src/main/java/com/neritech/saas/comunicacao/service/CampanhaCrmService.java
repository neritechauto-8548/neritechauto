package com.neritech.saas.comunicacao.service;

import com.neritech.saas.cliente.domain.Cliente;
import com.neritech.saas.cliente.repository.ClienteRepository;
import com.neritech.saas.common.exception.BusinessException;
import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.comunicacao.domain.CampanhaMarketing;
import com.neritech.saas.comunicacao.domain.TemplateComunicacao;
import com.neritech.saas.comunicacao.domain.enums.DestinatarioTipo;
import com.neritech.saas.comunicacao.domain.enums.PublicoCrmTemplate;
import com.neritech.saas.comunicacao.domain.enums.StatusCampanha;
import com.neritech.saas.comunicacao.domain.enums.StatusComunicacao;
import com.neritech.saas.comunicacao.domain.enums.TipoCampanha;
import com.neritech.saas.comunicacao.domain.enums.TipoComunicacao;
import com.neritech.saas.comunicacao.domain.enums.TipoTemplate;
import com.neritech.saas.comunicacao.dto.CampanhaCrmRequest;
import com.neritech.saas.comunicacao.dto.CampanhaCrmResponse;
import com.neritech.saas.comunicacao.dto.ComunicacaoEnviadaRequest;
import com.neritech.saas.comunicacao.dto.ComunicacaoEnviadaResponse;
import com.neritech.saas.comunicacao.repository.CampanhaMarketingRepository;
import com.neritech.saas.comunicacao.repository.ComunicacaoEnviadaRepository;
import com.neritech.saas.comunicacao.repository.TemplateComunicacaoRepository;
import com.neritech.saas.gestaoUsuarios.domain.Usuario;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import com.neritech.saas.gestaoUsuarios.service.UsuarioService;
import jakarta.persistence.EntityNotFoundException;
import java.time.LocalDateTime;
import java.util.List;
import com.neritech.saas.gestaoUsuarios.dto.UsuarioResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.HtmlUtils;

@Service
@Transactional
public class CampanhaCrmService {

    private final CampanhaMarketingRepository campanhas;
    private final TemplateComunicacaoRepository templates;
    private final ClienteRepository clientes;
    private final ComunicacaoEnviadaRepository comunicacoes;
    private final ComunicacaoEnviadaService comunicacaoService;
    private final UsuarioRepository usuarios;
    private final UsuarioService usuarioService;
    private final OportunidadeCrmService oportunidades;

    public CampanhaCrmService(CampanhaMarketingRepository campanhas,
            TemplateComunicacaoRepository templates, ClienteRepository clientes,
            ComunicacaoEnviadaRepository comunicacoes, ComunicacaoEnviadaService comunicacaoService,
            UsuarioRepository usuarios, UsuarioService usuarioService, OportunidadeCrmService oportunidades) {
        this.campanhas = campanhas;
        this.templates = templates;
        this.clientes = clientes;
        this.comunicacoes = comunicacoes;
        this.comunicacaoService = comunicacaoService;
        this.usuarios = usuarios;
        this.usuarioService = usuarioService;
        this.oportunidades = oportunidades;
    }

    @Transactional(readOnly = true)
    public Page<CampanhaCrmResponse> listar(PublicoCrmTemplate publico, Long templateId, Pageable pageable) {
        long empresa = TenantAccess.requireCurrent();
        var publicosCrm = List.of(PublicoCrmTemplate.values()).stream().map(Enum::name).toList();
        Specification<CampanhaMarketing> spec = (root, query, cb) -> {
            var filtros = new java.util.ArrayList<jakarta.persistence.criteria.Predicate>();
            filtros.add(cb.equal(root.get("empresaId"), empresa));
            filtros.add(root.get("publicoAlvo").in(publicosCrm));
            if (publico != null) filtros.add(cb.equal(root.get("publicoAlvo"), publico.name()));
            if (templateId != null) filtros.add(cb.equal(root.get("templateEmailId"), templateId));
            return cb.and(filtros.toArray(jakarta.persistence.criteria.Predicate[]::new));
        };
        return campanhas.findAll(spec, pageable).map(this::resposta);
    }

    @Transactional(readOnly = true)
    public long contarDestinatarios(PublicoCrmTemplate publico) {
        validarPublico(publico);
        return destinatarios(publico).size();
    }

    @Transactional(readOnly = true)
    public CampanhaCrmResponse buscar(long id) { return resposta(obter(id)); }

    public CampanhaCrmResponse criar(CampanhaCrmRequest request) {
        validarPublico(request.publico());
        long empresa = TenantAccess.requireCurrent();
        TemplateComunicacao template = obterTemplate(request.templateEmailId(), empresa, request.publico());
        UsuarioResponse usuario = usuarioService.getCurrentUser();
        LocalDateTime agora = LocalDateTime.now();
        CampanhaMarketing campanha = new CampanhaMarketing();
        campanha.setEmpresaId(empresa);
        campanha.setNome(template.getAssunto());
        campanha.setDescricao("Campanha de e-mail CRM");
        campanha.setTipoCampanha(TipoCampanha.SAZONAL);
        campanha.setObjetivo(request.publico().name());
        campanha.setPublicoAlvo(request.publico().name());
        campanha.setCanaisComunicacao("[\"EMAIL\"]");
        campanha.setDataInicio(agora);
        campanha.setDataFim(agora);
        campanha.setMetaAlcance(Math.toIntExact(contarDestinatarios(request.publico())));
        campanha.setAlcanceRealizado(0);
        campanha.setTemplateEmailId(template.getId());
        campanha.setStatus(StatusCampanha.RASCUNHO);
        campanha.setCriadaPor(usuario.getId());
        return resposta(campanhas.save(campanha));
    }

    public CampanhaCrmResponse atualizar(long id, CampanhaCrmRequest request) {
        validarPublico(request.publico());
        CampanhaMarketing campanha = obter(id);
        exigirRascunho(campanha);
        long empresa = TenantAccess.requireCurrent();
        TemplateComunicacao template = obterTemplate(request.templateEmailId(), empresa, request.publico());
        campanha.setNome(template.getAssunto());
        campanha.setPublicoAlvo(request.publico().name());
        campanha.setTemplateEmailId(template.getId());
        campanha.setMetaAlcance(Math.toIntExact(contarDestinatarios(request.publico())));
        return resposta(campanhas.save(campanha));
    }

    public CampanhaCrmResponse publicar(long id) {
        CampanhaMarketing campanha = obter(id);
        exigirRascunho(campanha);
        PublicoCrmTemplate publico = parsePublico(campanha.getPublicoAlvo());
        validarPublico(publico);
        long empresa = TenantAccess.requireCurrent();
        TemplateComunicacao template = obterTemplate(campanha.getTemplateEmailId(), empresa, publico);
        List<Cliente> destinatarios = destinatarios(publico);
        if (destinatarios.isEmpty()) throw new BusinessException("Não há destinatários ativos com e-mail válido para este público.");

        Long usuarioId = usuarioService.getCurrentUser().getId();
        int enviados = 0;
        for (Cliente cliente : destinatarios) {
            String nome = primeiroNome(cliente);
            var request = new ComunicacaoEnviadaRequest(
                    empresa, template.getId(), campanha.getId(), TipoComunicacao.EMAIL, DestinatarioTipo.CLIENTE,
                    cliente.getId(), nome, cliente.getEmail().trim(), template.getAssunto(),
                    renderizar(template.getConteudo(), cliente), null, null, null, false, null, null, null, usuarioId);
            ComunicacaoEnviadaResponse envio = comunicacaoService.create(request);
            if (envio.status() == StatusComunicacao.ENVIADA || envio.status() == StatusComunicacao.ENTREGUE
                    || envio.status() == StatusComunicacao.LIDA || envio.status() == StatusComunicacao.CLICADA) enviados++;
        }
        campanha.setAlcanceRealizado(enviados);
        campanha.setDataFim(LocalDateTime.now());
        campanha.setStatus(StatusCampanha.CONCLUIDA);
        return resposta(campanhas.save(campanha));
    }

    public void excluir(long id) {
        CampanhaMarketing campanha = obter(id);
        exigirRascunho(campanha);
        if (comunicacoes.existsByCampanhaIdAndEmpresaId(id, TenantAccess.requireCurrent())) {
            throw new BusinessException("A campanha possui envios vinculados e não pode ser excluída.");
        }
        campanhas.delete(campanha);
    }

    private CampanhaMarketing obter(long id) {
        return campanhas.findByIdAndEmpresaId(id, TenantAccess.requireCurrent())
                .filter(c -> isPublicoCrm(c.getPublicoAlvo()))
                .orElseThrow(() -> new EntityNotFoundException("Campanha de CRM não encontrada."));
    }

    private TemplateComunicacao obterTemplate(Long id, long empresa, PublicoCrmTemplate publico) {
        TemplateComunicacao template = templates.findByIdAndEmpresaIdAndTipoTemplateAndPublicoCrmIsNotNull(
                id, empresa, TipoTemplate.EMAIL).orElseThrow(() -> new EntityNotFoundException("Template CRM não encontrado."));
        if (!Boolean.TRUE.equals(template.getAtivo())) throw new BusinessException("O template selecionado está inativo.");
        if (template.getPublicoCrm() != publico) throw new BusinessException("O público do template não corresponde ao público da campanha.");
        return template;
    }

    private List<Cliente> destinatarios(PublicoCrmTemplate publico) {
        return clientes.findAllById(oportunidades.destinatarios(publico)).stream()
                .filter(cliente -> cliente.getEmail() != null && cliente.getEmail().trim().matches("(?i)^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$"))
                .toList();
    }

    private void validarPublico(PublicoCrmTemplate publico) {
        if (publico == PublicoCrmTemplate.PESQUISA_SATISFACAO) {
            throw new BusinessException("O público de pesquisa de satisfação não pode ser usado em uma campanha de oportunidades.");
        }
    }

    private void exigirRascunho(CampanhaMarketing campanha) {
        if (campanha.getStatus() != StatusCampanha.RASCUNHO) {
            throw new BusinessException("Somente campanhas em rascunho podem ser alteradas ou excluídas.");
        }
    }

    private PublicoCrmTemplate parsePublico(String valor) {
        try { return PublicoCrmTemplate.valueOf(valor); }
        catch (RuntimeException e) { throw new BusinessException("O público da campanha é inválido."); }
    }

    private boolean isPublicoCrm(String valor) {
        try { PublicoCrmTemplate.valueOf(valor); return true; }
        catch (RuntimeException e) { return false; }
    }

    private CampanhaCrmResponse resposta(CampanhaMarketing campanha) {
        PublicoCrmTemplate publico = parsePublico(campanha.getPublicoAlvo());
        TemplateComunicacao template = templates.findByIdAndEmpresaIdAndTipoTemplateAndPublicoCrmIsNotNull(
                campanha.getTemplateEmailId(), TenantAccess.requireCurrent(), TipoTemplate.EMAIL).orElse(null);
        String criadaPor = campanha.getCriadaPor() == null ? "—"
                : usuarios.findByIdAndEmpresaId(campanha.getCriadaPor(), TenantAccess.requireCurrent())
                    .map(Usuario::getNomeCompleto).orElse("—");
        return new CampanhaCrmResponse(campanha.getId(), campanha.getTemplateEmailId(), campanha.getNome(), publico,
                "EMAIL", campanha.getStatus(), campanha.getMetaAlcance() == null ? 0 : campanha.getMetaAlcance(),
                campanha.getDataCadastro(), criadaPor, template == null ? "" : template.getConteudo());
    }

    private String primeiroNome(Cliente cliente) {
        String nome = cliente.getNomeCompleto();
        if (nome == null || nome.isBlank()) nome = cliente.getNomeFantasia();
        if (nome == null || nome.isBlank()) nome = cliente.getRazaoSocial();
        return nome == null || nome.isBlank() ? "Cliente" : nome.trim();
    }

    private String renderizar(String conteudo, Cliente cliente) {
        return conteudo
                .replace("{{cliente.nome}}", HtmlUtils.htmlEscape(primeiroNome(cliente)))
                .replace("{{cliente.email}}", HtmlUtils.htmlEscape(cliente.getEmail() == null ? "" : cliente.getEmail()))
                .replace("{{cliente.cpf}}", HtmlUtils.htmlEscape(cliente.getCpf() == null ? "" : cliente.getCpf()))
                .replace("{{cliente.cnpj}}", HtmlUtils.htmlEscape(cliente.getCnpj() == null ? "" : cliente.getCnpj()))
                .replace("{{cliente.veiculos}}", "");
    }
}
