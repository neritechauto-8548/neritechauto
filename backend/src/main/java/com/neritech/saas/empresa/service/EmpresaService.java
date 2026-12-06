package com.neritech.saas.empresa.service;

import com.neritech.saas.common.exception.BusinessException;
import com.neritech.saas.common.exception.ResourceNotFoundException;
import com.neritech.saas.empresa.domain.Empresa;
import com.neritech.saas.empresa.dto.EmpresaRequest;
import com.neritech.saas.empresa.dto.EmpresaResponse;
import com.neritech.saas.empresa.mapper.EmpresaMapper;
import com.neritech.saas.common.tenancy.TenantAccess;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.util.DocumentoValidator;
import com.neritech.saas.util.EmailEmpresaValidator;
import com.neritech.saas.util.TelefoneBrasilValidator;
import com.neritech.saas.empresa.domain.AssinaturaEmpresa;
import com.neritech.saas.empresa.domain.PlanoAssinatura;
import com.neritech.saas.empresa.domain.enums.StatusAssinatura;
import com.neritech.saas.empresa.repository.AssinaturaEmpresaRepository;
import com.neritech.saas.empresa.repository.PlanoAssinaturaRepository;
import com.neritech.saas.produtoServico.domain.UnidadeMedida;
import com.neritech.saas.produtoServico.repository.UnidadeMedidaRepository;
import com.neritech.saas.produtoServico.domain.CategoriaProduto;
import com.neritech.saas.produtoServico.repository.CategoriaProdutoRepository;
import com.neritech.saas.trial.service.ElegibilidadeTesteService;
import com.neritech.saas.trial.service.TrialPolicy;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Map;
import java.util.LinkedHashMap;
import java.util.Objects;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.net.URI;

@Service
public class EmpresaService {

    private final EmpresaRepository empresaRepository;
    private final AssinaturaEmpresaRepository assinaturaEmpresaRepository;
    private final PlanoAssinaturaRepository planoAssinaturaRepository;
    private final UnidadeMedidaRepository unidadeMedidaRepository;
    private final CategoriaProdutoRepository categoriaProdutoRepository;
    private final EmpresaAlteracaoService auditoria;
    private final ElegibilidadeTesteService elegibilidadeTeste;
    private final StatusOSProvisioner statusOSProvisioner;

    public EmpresaService(EmpresaRepository empresaRepository,
                          AssinaturaEmpresaRepository assinaturaEmpresaRepository,
                          PlanoAssinaturaRepository planoAssinaturaRepository,
                          UnidadeMedidaRepository unidadeMedidaRepository,
                          CategoriaProdutoRepository categoriaProdutoRepository,
                          EmpresaAlteracaoService auditoria,
                          ElegibilidadeTesteService elegibilidadeTeste,
                          StatusOSProvisioner statusOSProvisioner) {
        this.empresaRepository = empresaRepository;
        this.assinaturaEmpresaRepository = assinaturaEmpresaRepository;
        this.planoAssinaturaRepository = planoAssinaturaRepository;
        this.unidadeMedidaRepository = unidadeMedidaRepository;
        this.categoriaProdutoRepository = categoriaProdutoRepository;
        this.auditoria = auditoria;
        this.elegibilidadeTeste = elegibilidadeTeste;
        this.statusOSProvisioner = statusOSProvisioner;
    }

    @Transactional(readOnly = true)
    public Empresa findById(Long id) {
        return empresaRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Empresa", "ID", id));
    }

    public EmpresaResponse respostaCadastro(Empresa empresa) {
        TenantAccess.require(empresa.getId());
        EmpresaResponse resposta = EmpresaMapper.toResponse(empresa);
        String cpf = cpfDoCadastro(empresa);
        if (cpf != null) resposta.setCnpj(cpf);
        return resposta;
    }

    private String cpfDoCadastro(Empresa empresa) {
        if (!"PF".equals(empresa.getTipoPessoa()) || empresa.getCnpj() != null) return null;
        return elegibilidadeTeste.buscarCpfDoCadastro(empresa.getId());
    }

    @Transactional(readOnly = true)
    public Optional<Empresa> findByCnpj(String cnpj) {
        return cnpj == null ? Optional.empty() : empresaRepository.buscarPorDocumento(normalizarDocumento(cnpj));
    }

    @Transactional(readOnly = true)
    public Page<Empresa> search(String cnpj, String razaoSocial, Pageable pageable) {
        if (cnpj != null && !cnpj.isBlank()) {
            Optional<Empresa> opt = findByCnpj(cnpj);
            return opt.map(e -> new org.springframework.data.domain.PageImpl<>(java.util.List.of(e), pageable, 1))
                    .orElse(new org.springframework.data.domain.PageImpl<>(java.util.List.of(), pageable, 0));
        }
        if (razaoSocial != null && !razaoSocial.isBlank()) {
            return empresaRepository.findByRazaoSocialContainingIgnoreCase(razaoSocial, pageable);
        }
        return empresaRepository.findAll(pageable);
    }

    @Transactional
    public Empresa create(Empresa empresa) {
        return createTrial(empresa, null);
    }

    @Transactional
    public Empresa createTrial(Empresa empresa, Long planoId) {
        // Cada novo tenant começa como sua própria matriz ativa. Não confiar nos campos do payload.
        empresa.setEmpresaPrincipal(true);
        empresa.setAtivo(true);
        validarEmpresa(empresa, null, true);
        PlanoAssinatura plano = planoId == null
                ? planoAssinaturaRepository.findByAtivoTrue().stream()
                    .filter(p -> p.getNivel() != null && p.getNivel() == 1).findFirst()
                    .orElseThrow(() -> new IllegalStateException("Plano de teste não configurado."))
                : planoAssinaturaRepository.findById(planoId)
                    .filter(p -> Boolean.TRUE.equals(p.getAtivo()) && p.getNivel() != null
                            && (p.getNivel() == 1 || p.getNivel() == 2))
                    .orElseThrow(() -> new IllegalArgumentException("Plano comercial indisponível."));
        Empresa saved = empresaRepository.save(empresa);
        statusOSProvisioner.provisionar(saved.getId());
        createTrialSubscription(saved, plano);
        preCarregarUnidadesMedida(saved);
        preCarregarCategorias(saved);
        return saved;
    }

    Empresa criarParaInstalacao(String nome, String email) {
        PlanoAssinatura plano = planoAssinaturaRepository.findByAtivoTrue().stream()
                .filter(p -> Integer.valueOf(3).equals(p.getNivel()))
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("Plano administrativo indisponível."));

        Empresa empresa = new Empresa();
        empresa.setNomeFantasia(nome);
        empresa.setRazaoSocial(nome);
        empresa.setEmail(email);
        // Identificador reservado à instalação até o cadastro do documento fiscal.
        empresa.setCnpj("00000000000000");
        Empresa salva = empresaRepository.save(empresa);

        AssinaturaEmpresa assinatura = new AssinaturaEmpresa();
        assinatura.setEmpresa(salva);
        assinatura.setPlano(plano);
        assinatura.setDataInicio(LocalDate.now());
        assinatura.setDataFim(LocalDate.of(9999, 12, 31));
        assinatura.setValorMensal(plano.getPrecoMensal());
        assinatura.setStatus(StatusAssinatura.ATIVO);
        assinatura.setRenovacaoAutomatica(false);
        assinaturaEmpresaRepository.save(assinatura);
        preCarregarUnidadesMedida(salva);
        preCarregarCategorias(salva);
        return salva;
    }

    private void preCarregarUnidadesMedida(Empresa empresa) {
        record UnidadeSeed(String sigla, String nome) {}
        List<UnidadeSeed> seeds = List.of(
            new UnidadeSeed("PC", "Peça"),
            new UnidadeSeed("CX", "Caixa"),
            new UnidadeSeed("JG", "Jogo"),
            new UnidadeSeed("KT", "Kit"),
            new UnidadeSeed("MT", "Metro"),
            new UnidadeSeed("LT", "Litro"),
            new UnidadeSeed("KG", "Quilograma"),
            new UnidadeSeed("FR", "Frasco"),
            new UnidadeSeed("UN", "Unidade"),
            new UnidadeSeed("AMPOLA", "Ampola"),
            new UnidadeSeed("BALDE", "Balde"),
            new UnidadeSeed("BANDEJ", "Bandeja"),
            new UnidadeSeed("BARRA", "Barra"),
            new UnidadeSeed("BISNAG", "Bisnaga"),
            new UnidadeSeed("BLOCO", "Bloco"),
            new UnidadeSeed("BOBINA", "Bobina"),
            new UnidadeSeed("BOMB", "Bombona"),
            new UnidadeSeed("CAPS", "Cápsula"),
            new UnidadeSeed("CART", "Cartela"),
            new UnidadeSeed("CENTO", "Cento"),
            new UnidadeSeed("CJ", "Conjunto"),
            new UnidadeSeed("CM", "Centímetro"),
            new UnidadeSeed("CM2", "Centímetro Quadrado"),
            new UnidadeSeed("CX2", "Caixa com 2 Unidades"),
            new UnidadeSeed("CX3", "Caixa com 3 Unidades"),
            new UnidadeSeed("CX5", "Caixa com 5 Unidades"),
            new UnidadeSeed("CX10", "Caixa com 10 Unidades"),
            new UnidadeSeed("CX15", "Caixa com 15 Unidades"),
            new UnidadeSeed("CX20", "Caixa com 20 Unidades"),
            new UnidadeSeed("CX25", "Caixa com 25 Unidades"),
            new UnidadeSeed("CX50", "Caixa com 50 Unidades"),
            new UnidadeSeed("CX100", "Caixa com 100 Unidades"),
            new UnidadeSeed("DISP", "Display"),
            new UnidadeSeed("DUZIA", "Dúzia"),
            new UnidadeSeed("EMBAL", "Embalagem"),
            new UnidadeSeed("FARDO", "Fardo"),
            new UnidadeSeed("FOLHA", "Folha"),
            new UnidadeSeed("GALAO", "Galão"),
            new UnidadeSeed("GF", "Garrafa"),
            new UnidadeSeed("GRAMAS", "Gramas"),
            new UnidadeSeed("LATA", "Lata"),
            new UnidadeSeed("M2", "Metro Quadrado"),
            new UnidadeSeed("M3", "Metro Cúbico"),
            new UnidadeSeed("MILHEI", "Milheiro"),
            new UnidadeSeed("ML", "Mililitro"),
            new UnidadeSeed("MWH", "Megawatt Hora"),
            new UnidadeSeed("PACOTE", "Pacote"),
            new UnidadeSeed("PALETE", "Palete"),
            new UnidadeSeed("PARES", "Pares"),
            new UnidadeSeed("POTE", "Pote"),
            new UnidadeSeed("K", "Quilate"),
            new UnidadeSeed("RESMA", "Resma"),
            new UnidadeSeed("ROLO", "Rolo"),
            new UnidadeSeed("SACO", "Saco"),
            new UnidadeSeed("SACOLA", "Sacola"),
            new UnidadeSeed("TAMBOR", "Tambor"),
            new UnidadeSeed("TANQUE", "Tanque"),
            new UnidadeSeed("TON", "Tonelada"),
            new UnidadeSeed("TUBO", "Tubo"),
            new UnidadeSeed("VASILHAME", "Vasil"),
            new UnidadeSeed("VIDRO", "Vidro")
        );

        List<UnidadeMedida> unidades = new ArrayList<>();
        for (UnidadeSeed seed : seeds) {
            UnidadeMedida u = new UnidadeMedida();
            u.setEmpresaId(empresa.getId());
            u.setNome(seed.nome());
            u.setSigla(seed.sigla());
            u.setAtivo(true);
            unidades.add(u);
        }
        unidadeMedidaRepository.saveAll(unidades);
    }

    private void preCarregarCategorias(Empresa empresa) {
        List<String> nomes = List.of(
            "ABRAÇADEIRAS",
            "AR CONDICIONADO",
            "ACESSÓRIOS",
            "CÂMBIO",
            "CORREIAS",
            "COXIM",
            "DIESEL",
            "DIREÇÃO HIDRÁULICA",
            "ELÉTRICA",
            "FIAT",
            "FILTROS",
            "FREIO",
            "LATARIA",
            "LUBRIFICANTES E ADITIVOS",
            "MOTOR",
            "ÓLEO",
            "PARAFUSO / ARRUELAS / ABRAÇADEIRA",
            "PERSONALIZADOS",
            "PROTEÇÃO MOTOR",
            "REPAROS",
            "RETENTORES",
            "SUSPENSÃO",
            "TAMPA"
        );

        List<CategoriaProduto> categorias = new ArrayList<>();
        for (String nome : nomes) {
            CategoriaProduto c = new CategoriaProduto();
            c.setEmpresaId(empresa.getId());
            c.setNome(nome);
            c.setAtivo(true);
            categorias.add(c);
        }
        categoriaProdutoRepository.saveAll(categorias);
    }

    private void createTrialSubscription(Empresa empresa, PlanoAssinatura plano) {
        java.time.LocalDateTime inicioTeste = TrialPolicy.now();
        AssinaturaEmpresa assinatura = new AssinaturaEmpresa();
        assinatura.setEmpresa(empresa);
        assinatura.setPlano(plano);
        assinatura.setDataInicio(inicioTeste.toLocalDate());
        assinatura.setDataFim(inicioTeste.toLocalDate().plusDays(TrialPolicy.DURATION_DAYS));
        assinatura.setTrialEndsAt(inicioTeste.plusDays(TrialPolicy.DURATION_DAYS));
        assinatura.setValorMensal(plano.getPrecoMensal());
        assinatura.setStatus(StatusAssinatura.TESTE);
        assinaturaEmpresaRepository.save(assinatura);
    }

    /** Modifica somente a empresa da sessão, com controle de versão e auditoria atômica. */
    @Transactional
    public Empresa updateCadastro(Long id, EmpresaRequest request) {
        return atualizarDadosGerais(id, request.getVersao(), request);
    }

    @Transactional
    public Empresa atualizarDadosGerais(Long id, Integer versao, EmpresaRequest request) {
        TenantAccess.require(id);
        if (versao == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "A versão da empresa é obrigatória para atualização.");
        }
        Empresa current = empresaRepository.bloquearCadastro(id)
                .orElseThrow(() -> new ResourceNotFoundException("Empresa", "ID", id));
        validarControlesInternos(current, request == null ? null : request.getAtivo(),
                request == null ? null : request.getEmpresaPrincipal());
        if (!Objects.equals(versao, current.getVersao())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Os dados foram alterados. Recarregue antes de salvar.");
        }
        Map<String, Object> antes = camposAuditaveis(current);
        if (request != null) {
            EmpresaMapper.updateEntity(current, request);
            if (Boolean.TRUE.equals(current.getEmpresaPrincipal())) current.setAtivo(true);
            validarEmpresa(current, current);
        }
        current.setDataAtualizacao(LocalDateTime.now());
        Empresa saved = empresaRepository.saveAndFlush(current);
        auditoria.registrar(id, "empresa", id, saved.getVersao(), antes, camposAuditaveis(saved));
        return saved;
    }

    private static Map<String, Object> camposAuditaveis(Empresa e) {
        Map<String, Object> campos = new LinkedHashMap<>();
        campos.put("nomeFantasia", e.getNomeFantasia());
        campos.put("razaoSocial", e.getRazaoSocial());
        campos.put("cnpj", e.getCnpj());
        campos.put("inscricaoEstadual", e.getInscricaoEstadual());
        campos.put("inscricaoMunicipal", e.getInscricaoMunicipal());
        campos.put("email", e.getEmail());
        campos.put("telefone", e.getTelefone());
        campos.put("site", e.getSite());
        campos.put("ativo", e.getAtivo());
        campos.put("tipoEmpresa", e.getTipoEmpresa());
        campos.put("empresaPrincipal", e.getEmpresaPrincipal());
        return campos;
    }

    @Transactional
    public Empresa update(Long id, Empresa empresa) {
        TenantAccess.require(id);
        Empresa current = empresaRepository.bloquearCadastro(id)
                .orElseThrow(() -> new ResourceNotFoundException("Empresa", "ID", id));
        validarControlesInternos(current, empresa.getAtivo(), empresa.getEmpresaPrincipal());
        validarEmpresa(empresa, current);
        empresa.setAtivo(Boolean.TRUE.equals(current.getEmpresaPrincipal()) ? true : current.getAtivo());
        empresa.setEmpresaPrincipal(current.getEmpresaPrincipal());
        empresa.setId(current.getId());
        return empresaRepository.save(empresa);
    }

    private static void validarControlesInternos(Empresa atual, Boolean ativoSolicitado,
            Boolean empresaPrincipalSolicitada) {
        if (ativoSolicitado != null && !Objects.equals(ativoSolicitado, atual.getAtivo())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "O status da empresa é controlado pelo sistema e não pode ser alterado diretamente.");
        }
        if (empresaPrincipalSolicitada != null
                && !Objects.equals(empresaPrincipalSolicitada, atual.getEmpresaPrincipal())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    Boolean.TRUE.equals(atual.getEmpresaPrincipal())
                            ? "A empresa principal não pode perder sua classificação de matriz."
                            : "A classificação hierárquica da empresa é controlada pelo sistema.");
        }
    }

    @Transactional
    public Empresa updateLogoPath(Long id, String logoPath) {
        TenantAccess.require(id);
        Empresa current = empresaRepository.bloquearCadastro(id)
                .orElseThrow(() -> new ResourceNotFoundException("Empresa", "ID", id));
        String previous = current.getLogoPath();
        if (Objects.equals(previous, logoPath)) return current;
        String before = previous == null || previous.isBlank()
                ? "Sem logomarca" : "Versão " + current.getVersao();
        current.setLogoPath(logoPath);
        Empresa saved = empresaRepository.saveAndFlush(current);
        String after = logoPath == null || logoPath.isBlank()
                ? "Sem logomarca" : "Versão " + saved.getVersao();
        // Nunca colocar o caminho físico do arquivo no histórico.
        auditoria.registrar(id, "empresa", id, saved.getVersao(),
                Map.of("marca", before), Map.of("marca", after));
        return saved;
    }

    /**
     * Valida todas as regras de negócio da Empresa.
     *
     * @param empresa Dados novos a serem salvos
     * @param current Entidade atual (null no caso de criação)
     */
    private void validarEmpresa(Empresa empresa, Empresa current) {
        validarEmpresa(empresa, current, false);
    }

    private void validarEmpresa(Empresa empresa, Empresa current, boolean cadastroInicial) {
        // ── RN-EMPRESA-01: Nome Fantasia obrigatório ──────────────────────────
        if (empresa.getNomeFantasia() == null || empresa.getNomeFantasia().isBlank()) {
            throw new BusinessException("O Nome Fantasia é obrigatório.");
        }
        empresa.setNomeFantasia(empresa.getNomeFantasia().trim());
        if (empresa.getNomeFantasia().length() < 2 || empresa.getNomeFantasia().length() > 255) {
            throw new BusinessException("O Nome Fantasia deve ter pelo menos 2 caracteres.");
        }

        // ── RN-EMPRESA-02: Razão Social obrigatória ───────────────────────────
        if (empresa.getRazaoSocial() == null || empresa.getRazaoSocial().isBlank()) {
            if (!cadastroInicial && (current == null || current.getRazaoSocial() != null)) {
                throw new BusinessException("A Razão Social é obrigatória.");
            }
            empresa.setRazaoSocial(null);
        } else {
            empresa.setRazaoSocial(empresa.getRazaoSocial().trim());
            if (empresa.getRazaoSocial().length() < 2 || empresa.getRazaoSocial().length() > 255) {
                throw new BusinessException("A Razão Social deve ter pelo menos 2 caracteres.");
            }
        }
        if (empresa.getTipoEmpresa() == null || empresa.getTipoEmpresa().isBlank()) {
            throw new BusinessException("O tipo da empresa é obrigatório.");
        }
        String tipoEmpresaNormalizado = empresa.getTipoEmpresa().trim().toUpperCase(Locale.ROOT);
        if (tipoEmpresaNormalizado.length() > 40) throw new BusinessException("O tipo da empresa excede 40 caracteres.");
        empresa.setTipoEmpresa(tipoEmpresaNormalizado);

        // O campo de cadastro aceita CPF para pessoa física e CNPJ para pessoa jurídica.
        String tipoPessoa = empresa.getTipoPessoa() == null ? "PJ"
                : empresa.getTipoPessoa().trim().toUpperCase(Locale.ROOT);
        if (!tipoPessoa.equals("PF") && !tipoPessoa.equals("PJ")) {
            throw new BusinessException("Selecione pessoa física ou jurídica.");
        }
        empresa.setTipoPessoa(tipoPessoa);
        String documentoNormalizado = empresa.getCnpj() == null || empresa.getCnpj().isBlank()
                ? null : normalizarDocumento(empresa.getCnpj());
        if (tipoPessoa.equals("PJ") && (documentoNormalizado == null
                || !DocumentoValidator.isValidCnpj(documentoNormalizado))) {
            throw new BusinessException("Informe um CNPJ válido para pessoa jurídica.");
        }
        if (tipoPessoa.equals("PF") && documentoNormalizado != null
                && !DocumentoValidator.isValidCpf(documentoNormalizado)) {
            throw new BusinessException("Informe um CPF válido para pessoa física.");
        }
        if (documentoNormalizado != null && empresaRepository.existeOutroCadastroComDocumento(
                documentoNormalizado, current == null ? 0L : current.getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Já existe uma empresa cadastrada com este documento.");
        }
        empresa.setCnpj(documentoNormalizado);

        if (empresa.getCepCadastro() != null && !empresa.getCepCadastro().isBlank()) {
            String cep = empresa.getCepCadastro().replaceAll("[^0-9]", "");
            if (!cep.matches("[0-9]{8}")) throw new BusinessException("Informe um CEP válido com 8 dígitos.");
            empresa.setCepCadastro(cep);
        } else {
            empresa.setCepCadastro(null);
        }

        // E-mail e telefone são legados no cadastro; a tela atual edita os contatos
        // em contatos_empresa. Valide somente quando o payload realmente os altera.
        boolean emailAlterado = current == null || !Objects.equals(empresa.getEmail(), current.getEmail());
        if (emailAlterado) {
            try {
                empresa.setEmail(EmailEmpresaValidator.normalizarOpcional(empresa.getEmail(), 120));
            } catch (IllegalArgumentException invalido) {
                throw new BusinessException(invalido.getMessage());
            }
        }
        boolean telefoneAlterado = current == null || !Objects.equals(empresa.getTelefone(), current.getTelefone());
        if (telefoneAlterado) {
            try {
                String telefone = TelefoneBrasilValidator.normalizar(empresa.getTelefone());
                if (empresa.getTelefone() != null && !empresa.getTelefone().isBlank() && telefone == null) {
                    throw new IllegalArgumentException("Telefone inválido.");
                }
                empresa.setTelefone(telefone);
            } catch (IllegalArgumentException invalido) {
                throw new BusinessException(invalido.getMessage());
            }
        }

        // ── RN-EMPRESA-06: Site deve começar com http(s) quando preenchido ────
        boolean siteAlterado = current == null || !Objects.equals(empresa.getSite(), current.getSite());
        if (siteAlterado && empresa.getSite() != null) {
            String site = empresa.getSite().trim();
            if (!site.isEmpty()) {
                try {
                    URI uri = URI.create(site);
                    if (!("http".equalsIgnoreCase(uri.getScheme()) || "https".equalsIgnoreCase(uri.getScheme()))
                            || uri.getHost() == null || uri.getRawUserInfo() != null) {
                        throw new IllegalArgumentException();
                    }
                    empresa.setSite(uri.toASCIIString());
                } catch (IllegalArgumentException invalido) {
                    throw new BusinessException("Informe um endereço de site HTTP ou HTTPS válido, sem credenciais.");
                }
            } else {
                empresa.setSite(null);
            }
        }

        // ── RN-EMPRESA-07: Data de abertura não pode ser no futuro ────────────
        if ((current == null || !Objects.equals(empresa.getDataAbertura(), current.getDataAbertura()))
                && empresa.getDataAbertura() != null && empresa.getDataAbertura().isAfter(LocalDate.now())) {
            throw new BusinessException("A data de abertura da empresa não pode ser uma data futura.");
        }
    }

    private static String normalizarDocumento(String documento) {
        String valor = documento == null ? "" : documento.trim();
        if (!valor.matches("[a-zA-Z0-9./\\-\\s]+")) {
            throw new BusinessException("CPF ou CNPJ contém caracteres não permitidos.");
        }
        return valor.replaceAll("[./\\-\\s]", "").toUpperCase(Locale.ROOT);
    }

    @Transactional
    public void delete(Long id) {
        TenantAccess.require(id);
        Empresa empresa = empresaRepository.bloquearCadastro(id)
                .orElseThrow(() -> new ResourceNotFoundException("Empresa", "ID", id));
        if (Boolean.TRUE.equals(empresa.getEmpresaPrincipal())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "A empresa principal (matriz) não pode ser excluída.");
        }
        empresaRepository.deleteById(id);
    }

    @Transactional(readOnly = true)
    public Optional<AssinaturaEmpresa> findActiveSubscriptionByEmpresa(Long empresaId) {
        return assinaturaEmpresaRepository.findFirstByEmpresaIdOrderByDataFimDesc(empresaId);
    }
}
