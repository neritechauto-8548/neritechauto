package com.neritech.saas.portalCliente.custodia;

import com.neritech.saas.portalCliente.auth.PortalEscopo;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PortalPatioMidiaService {
    private static final Set<String> MIME_PERMITIDOS = Set.of("image/png", "image/jpeg", "image/webp", "video/mp4");
    private static final long TAMANHO_MAXIMO = 30L * 1024 * 1024;

    private final JdbcTemplate jdbc;
    private final Path raiz;

    public PortalPatioMidiaService(JdbcTemplate jdbc,
            @Value("${PATIO_MEDIA_DIR:uploads/patio/atividades}") String diretorio) {
        this.jdbc = jdbc;
        this.raiz = Paths.get(diretorio).toAbsolutePath().normalize();
    }

    @Transactional(readOnly = true)
    public List<PortalVeiculoMidiaResposta> listar(PortalEscopo escopo, long veiculoId) {
        exigirVeiculoDoEscopo(escopo, veiculoId);
        return jdbc.query("""
                select m.id::text, m.nome_arquivo, m.tipo_mime, m.data_cadastro
                from public.patio_atividade_midias m
                join public.patio_atividades a
                  on a.id=m.atividade_id and a.empresa_id=m.empresa_id
                join public.veiculos v
                  on v.id=a.veiculo_id and v.empresa_id=a.empresa_id and v.cliente_id=a.cliente_id
                where m.empresa_id=? and a.cliente_id=? and v.id=?
                  and m.visibilidade='TODOS' and a.estado in ('ATIVA','CONCLUIDA')
                order by m.data_cadastro desc,m.id desc
                limit 100
                """, (rs, row) -> new PortalVeiculoMidiaResposta(rs.getString("id"),
                rs.getString("nome_arquivo"), rs.getString("tipo_mime"),
                rs.getTimestamp("data_cadastro").toLocalDateTime()),
                escopo.empresaId(), escopo.clienteId(), veiculoId);
    }

    @Transactional(readOnly = true)
    public ArquivoPortalDownload baixar(PortalEscopo escopo, long veiculoId, long midiaId) {
        exigirVeiculoDoEscopo(escopo, veiculoId);
        List<ArquivoMidia> midias = jdbc.query("""
                select m.caminho_armazenamento,m.tipo_mime,m.nome_arquivo,m.tamanho_bytes
                from public.patio_atividade_midias m
                join public.patio_atividades a
                  on a.id=m.atividade_id and a.empresa_id=m.empresa_id
                join public.veiculos v
                  on v.id=a.veiculo_id and v.empresa_id=a.empresa_id and v.cliente_id=a.cliente_id
                where m.empresa_id=? and m.id=? and a.cliente_id=? and v.id=?
                  and m.visibilidade='TODOS' and a.estado in ('ATIVA','CONCLUIDA')
                """, (rs, row) -> new ArquivoMidia(rs.getString("caminho_armazenamento"),
                rs.getString("tipo_mime"), rs.getString("nome_arquivo"), rs.getLong("tamanho_bytes")),
                escopo.empresaId(), midiaId, escopo.clienteId(), veiculoId);
        ArquivoMidia midia = midias.stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Mídia não encontrada."));
        if (!MIME_PERMITIDOS.contains(midia.tipoMime()) || midia.tamanhoBytes() < 1
                || midia.tamanhoBytes() > TAMANHO_MAXIMO) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Mídia não encontrada.");
        }
        try {
            Path raizReal = raiz.toRealPath();
            Path arquivo = raiz.resolve(midia.caminho()).normalize();
            if (!arquivo.startsWith(raiz)) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Mídia não encontrada.");
            }
            Path arquivoReal = arquivo.toRealPath();
            if (!arquivoReal.startsWith(raizReal) || !Files.isRegularFile(arquivoReal)
                    || Files.size(arquivoReal) != midia.tamanhoBytes()) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Mídia não encontrada.");
            }
            Resource recurso = new FileSystemResource(arquivoReal);
            return new ArquivoPortalDownload(recurso, midia.tipoMime(), midia.nomeArquivo());
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Mídia não encontrada.");
        }
    }

    private void exigirVeiculoDoEscopo(PortalEscopo escopo, long veiculoId) {
        Integer encontrados = jdbc.queryForObject("""
                select count(*) from public.veiculos
                where empresa_id=? and cliente_id=? and id=?
                """, Integer.class, escopo.empresaId(), escopo.clienteId(), veiculoId);
        if (encontrados == null || encontrados == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Veículo não encontrado.");
        }
    }

    private record ArquivoMidia(String caminho, String tipoMime, String nomeArquivo, long tamanhoBytes) {}
    public record PortalVeiculoMidiaResposta(String id, String nomeArquivo, String tipoMime, LocalDateTime compartilhadaEm) {}
    public record ArquivoPortalDownload(Resource recurso, String tipoMime, String nomeArquivo) {}
}
