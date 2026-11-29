package com.neritech.saas.veiculo.service;

import java.io.IOException;
import java.io.ByteArrayInputStream;
import java.awt.image.BufferedImage;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import javax.imageio.ImageIO;
import javax.imageio.stream.ImageInputStream;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@Service
public class ArmazenamentoFotoVeiculo {
    private static final Logger registro = LoggerFactory.getLogger(ArmazenamentoFotoVeiculo.class);
    private static final long MAX_PIXELS = 32_000_000L;
    private static final int MAX_DIMENSAO_FOTO = 2048;
    private final Path diretorio = Paths.get("uploads", "veiculos", "fotos").toAbsolutePath().normalize();

    public void salvar(Long empresaId, Long veiculoId, MultipartFile arquivo) {
        if (arquivo == null || arquivo.isEmpty() || arquivo.getSize() > 5 * 1024 * 1024L
                || !("image/png".equals(arquivo.getContentType()) || "image/jpeg".equals(arquivo.getContentType()))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Envie uma imagem PNG ou JPG de até 5 MB");
        }
        Path destino = caminho(empresaId, veiculoId);
        String formato = "image/png".equals(arquivo.getContentType()) ? "PNG" : "JPEG";
        BufferedImage imagem = decodificar(arquivo, formato);
        Path temporario = null;
        try {
            Files.createDirectories(destino.getParent());
            temporario = Files.createTempFile(destino.getParent(), "foto-", ".tmp");
            if (!ImageIO.write(imagem, formato, temporario.toFile())) throw new IOException("Formato sem encoder.");
            try {
                Files.move(temporario, destino, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
            } catch (AtomicMoveNotSupportedException ignorado) {
                Files.move(temporario, destino, StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException erro) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Não foi possível salvar a foto", erro);
        } finally {
            imagem.flush();
            if (temporario != null) {
                try { Files.deleteIfExists(temporario); }
                catch (IOException erro) { registro.warn("Falha ao limpar arquivo temporário de foto de veículo.", erro); }
            }
        }
    }

    private BufferedImage decodificar(MultipartFile arquivo, String formato) {
        try (ImageInputStream entrada = ImageIO.createImageInputStream(new ByteArrayInputStream(arquivo.getBytes()))) {
            var leitores = ImageIO.getImageReaders(entrada);
            if (!leitores.hasNext()) throw imagemInvalida();
            var leitor = leitores.next();
            try {
                if (!formato.equalsIgnoreCase(leitor.getFormatName())) throw imagemInvalida();
                leitor.setInput(entrada, true, true);
                int largura = leitor.getWidth(0);
                int altura = leitor.getHeight(0);
                if ((long) largura * altura > MAX_PIXELS) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A foto excede 32 megapixels.");
                }
                int passo = Math.ceilDiv(Math.max(largura, altura), MAX_DIMENSAO_FOTO);
                var parametros = leitor.getDefaultReadParam();
                parametros.setSourceSubsampling(passo, passo, 0, 0);
                return leitor.read(0, parametros);
            } finally {
                leitor.dispose();
            }
        } catch (IOException | IllegalArgumentException erro) {
            throw imagemInvalida();
        }
    }

    private static ResponseStatusException imagemInvalida() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "Arquivo de imagem inválido ou incompatível com o tipo informado.");
    }

    public Resource carregar(Long empresaId, Long veiculoId) {
        Path arquivo = caminho(empresaId, veiculoId);
        if (!Files.isRegularFile(arquivo)) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Foto não encontrada");
        return new FileSystemResource(arquivo);
    }

    public boolean existe(Long empresaId, Long veiculoId) {
        return Files.isRegularFile(caminho(empresaId, veiculoId));
    }

    public void excluir(Long empresaId, Long veiculoId) {
        try { Files.deleteIfExists(caminho(empresaId, veiculoId)); }
        catch (IOException erro) { registro.warn("Falha ao excluir foto do veículo {} da empresa {}", veiculoId, empresaId, erro); }
    }

    private Path caminho(Long empresaId, Long veiculoId) {
        return diretorio.resolve(empresaId.toString()).resolve(veiculoId.toString()).normalize();
    }
}
