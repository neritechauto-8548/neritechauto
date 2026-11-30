package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.dto.BackofficeCatalogoLinha;
import com.neritech.saas.backoffice.dto.BackofficeCatalogoImportacao;
import com.neritech.saas.backoffice.dto.BackofficeCatalogoImportacaoItem;
import com.neritech.saas.backoffice.dto.BackofficeCatalogoArquivoImportacaoRecebida;
import com.neritech.saas.backoffice.dto.BackofficeCatalogoResumo;
import com.neritech.saas.backoffice.dto.BackofficeCatalogoTipo;
import com.neritech.saas.backoffice.dto.BackofficePageResponse;
import com.neritech.saas.backoffice.security.BackofficeIdentity;
import com.neritech.saas.backoffice.service.BackofficeCatalogoFontesService;
import com.neritech.saas.backoffice.service.BackofficeCatalogoImportacoesService;
import com.neritech.saas.backoffice.service.BackofficeCatalogoArquivoService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/v1/backoffice/catalogo")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('catalogo.visualizar')")
@Tag(name = "Backoffice — catálogo automotivo")
public class BackofficeCatalogoController {
    private final JdbcTemplate banco;
    private final BackofficeCatalogoFontesService fontesService;
    private final BackofficeCatalogoImportacoesService importacoesService;
    private final BackofficeCatalogoArquivoService arquivoService;

    public record RevisaoLicencaRequest(@NotNull Integer versao,
                                        @NotBlank @Size(max = 24) String situacao,
                                        @NotBlank @Size(max = 500) String termosUrl,
                                        @NotBlank @Size(min = 10, max = 1000) String justificativa,
                                        @NotBlank String senhaAtual) {}

    @PutMapping("/fontes/{codigo}/licenca")
    @PreAuthorize("hasAuthority('catalogo.editar')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Registrar avaliação administrativa da licença de uma fonte do catálogo")
    public void revisarLicenca(@PathVariable String codigo, @Valid @RequestBody RevisaoLicencaRequest request,
                               @AuthenticationPrincipal BackofficeIdentity administrador) {
        fontesService.revisar(codigo, request.versao(), request.situacao(), request.termosUrl(),
                request.justificativa(), request.senhaAtual(), administrador);
    }

    @PostMapping(value = "/importacoes/arquivo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAuthority('catalogo.editar')")
    @ResponseStatus(HttpStatus.ACCEPTED)
    @Operation(summary = "Validar e enfileirar uma carga CSV autorizada do catálogo")
    public BackofficeCatalogoArquivoImportacaoRecebida importarArquivo(
            @RequestParam("arquivo") MultipartFile arquivo,
            @RequestParam(defaultValue = "false") boolean publicarNoCadastro,
            @RequestParam String senhaAtual,
            @AuthenticationPrincipal BackofficeIdentity administrador) {
        return arquivoService.receber(arquivo, publicarNoCadastro, senhaAtual, administrador);
    }

    @GetMapping("/resumo")
    @Operation(summary = "Consultar os totais reais do catálogo global")
    public BackofficeCatalogoResumo resumo() {
        List<Long> totais = banco.queryForObject("""
                select (select count(*) from catalogo_tipos_veiculo),
                       (select count(*) from catalogo_marcas),
                       (select count(*) from catalogo_modelos),
                       (select count(*) from catalogo_versoes),
                       (select count(*) from catalogo_anos_modelo where codigo_fipe is not null),
                       (select count(*) from catalogo_imagens where status = 'APROVADA'),
                       (select count(*) from catalogo_importacoes where status = 'FALHA')
                """, (rs, row) -> List.of(
                rs.getLong(1), rs.getLong(2), rs.getLong(3), rs.getLong(4),
                rs.getLong(5), rs.getLong(6), rs.getLong(7)));
        List<BackofficeCatalogoResumo.Fonte> fontes = banco.query("""
                select f.codigo, f.nome, f.situacao_licenca, f.ativo, f.termos_url, f.avaliada_em,
                       u.nome as avaliador, f.observacao_licenca, f.versao_licenca
                from catalogo_fontes f left join administradores_plataforma u on u.id = f.avaliada_por_id
                order by f.nome
                """, (rs, row) -> new BackofficeCatalogoResumo.Fonte(
                rs.getString("codigo"), rs.getString("nome"), rs.getString("situacao_licenca"), rs.getBoolean("ativo"),
                rs.getString("termos_url"), rs.getTimestamp("avaliada_em") == null ? null : rs.getTimestamp("avaliada_em").toLocalDateTime(),
                rs.getString("avaliador"), rs.getString("observacao_licenca"), rs.getInt("versao_licenca")));
        return new BackofficeCatalogoResumo(totais.get(0), totais.get(1), totais.get(2), totais.get(3),
                totais.get(4), totais.get(5), totais.get(6), fontes);
    }

    @GetMapping("/importacoes")
    @Operation(summary = "Consultar o histórico paginado de importações do catálogo")
    public BackofficePageResponse<BackofficeCatalogoImportacao> importacoes(
            @RequestParam(defaultValue = "0") int pagina,
            @RequestParam(defaultValue = "25") int tamanho) {
        return importacoesService.listar(pagina, tamanho);
    }

    @GetMapping("/importacoes/{id}/itens")
    @Operation(summary = "Consultar os registros processados em uma importação")
    public BackofficePageResponse<BackofficeCatalogoImportacaoItem> itensImportacao(
            @PathVariable UUID id,
            @RequestParam(defaultValue = "0") int pagina,
            @RequestParam(defaultValue = "25") int tamanho) {
        return importacoesService.listarItens(id, pagina, tamanho);
    }

    @GetMapping("/tipos")
    @Operation(summary = "Listar os tipos de veículo do catálogo")
    public List<BackofficeCatalogoTipo> tipos() {
        return banco.query("""
                select id, codigo_fonte, nome, ativo from catalogo_tipos_veiculo
                order by nome
                """, (rs, row) -> new BackofficeCatalogoTipo(
                rs.getLong("id"), rs.getString("codigo_fonte"), rs.getString("nome"), rs.getBoolean("ativo")));
    }

    @GetMapping("/marcas")
    @Operation(summary = "Pesquisar marcas globais com paginação")
    public BackofficePageResponse<BackofficeCatalogoLinha> marcas(
            @RequestParam(required = false) Long tipoId,
            @RequestParam(defaultValue = "") String busca,
            @RequestParam(defaultValue = "0") int pagina,
            @RequestParam(defaultValue = "25") int tamanho) {
        validarPagina(pagina, tamanho);
        String termo = termo(busca);
        long filtroTipo = tipoId == null ? 0L : tipoId;
        Long total = banco.queryForObject("""
                select count(*) from catalogo_marcas m
                where (? = 0 or m.tipo_veiculo_id = ?)
                  and (? = '%%' or lower(m.nome) like ?)
                """, Long.class, filtroTipo, filtroTipo, termo, termo);
        List<BackofficeCatalogoLinha> itens = banco.query("""
                select m.id, m.nome, m.codigo_fonte, m.situacao, m.revisao,
                       t.nome as agrupador,
                       (select count(*) from catalogo_modelos mo where mo.marca_id = m.id) as relacionados
                from catalogo_marcas m join catalogo_tipos_veiculo t on t.id = m.tipo_veiculo_id
                where (? = 0 or m.tipo_veiculo_id = ?)
                  and (? = '%%' or lower(m.nome) like ?)
                order by m.nome, m.id limit ? offset ?
                """, (rs, row) -> new BackofficeCatalogoLinha(rs.getLong("id"), rs.getString("nome"),
                rs.getString("codigo_fonte"), rs.getString("situacao"), rs.getString("revisao"),
                rs.getString("agrupador"), rs.getLong("relacionados")),
                filtroTipo, filtroTipo, termo, termo, tamanho, (long) pagina * tamanho);
        return pagina(itens, pagina, tamanho, total);
    }

    @GetMapping("/modelos")
    @Operation(summary = "Pesquisar modelos globais com paginação")
    public BackofficePageResponse<BackofficeCatalogoLinha> modelos(
            @RequestParam(required = false) Long marcaId,
            @RequestParam(defaultValue = "") String busca,
            @RequestParam(defaultValue = "0") int pagina,
            @RequestParam(defaultValue = "25") int tamanho) {
        validarPagina(pagina, tamanho);
        String termo = termo(busca);
        long filtroMarca = marcaId == null ? 0L : marcaId;
        Long total = banco.queryForObject("""
                select count(*) from catalogo_modelos m
                where (? = 0 or m.marca_id = ?)
                  and (? = '%%' or lower(m.nome) like ?)
                """, Long.class, filtroMarca, filtroMarca, termo, termo);
        List<BackofficeCatalogoLinha> itens = banco.query("""
                select m.id, m.nome, m.codigo_fonte, m.situacao, m.revisao,
                       ma.nome as agrupador,
                       (select count(*) from catalogo_anos_modelo a where a.modelo_id = m.id) as relacionados
                from catalogo_modelos m join catalogo_marcas ma on ma.id = m.marca_id
                where (? = 0 or m.marca_id = ?)
                  and (? = '%%' or lower(m.nome) like ?)
                order by ma.nome, m.nome, m.id limit ? offset ?
                """, (rs, row) -> new BackofficeCatalogoLinha(rs.getLong("id"), rs.getString("nome"),
                rs.getString("codigo_fonte"), rs.getString("situacao"), rs.getString("revisao"),
                rs.getString("agrupador"), rs.getLong("relacionados")),
                filtroMarca, filtroMarca, termo, termo, tamanho, (long) pagina * tamanho);
        return pagina(itens, pagina, tamanho, total);
    }

    private void validarPagina(int pagina, int tamanho) {
        if (pagina < 0 || tamanho < 1 || tamanho > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe uma página válida e tamanho entre 1 e 100.");
        }
    }

    private String termo(String busca) {
        String valor = busca == null ? "" : busca.trim().toLowerCase();
        if (valor.length() > 120) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A pesquisa deve ter no máximo 120 caracteres.");
        }
        return valor.isEmpty() ? "%%" : "%" + valor + "%";
    }

    private BackofficePageResponse<BackofficeCatalogoLinha> pagina(
            List<BackofficeCatalogoLinha> itens, int pagina, int tamanho, Long total) {
        long quantidade = total == null ? 0 : total;
        return new BackofficePageResponse<>(itens, pagina, tamanho, quantidade,
                (int) Math.ceil(quantidade / (double) tamanho));
    }
}
