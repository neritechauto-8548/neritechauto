package com.neritech.saas.rh.service;

import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.DirectoryStream;
import java.util.Locale;
import java.util.UUID;
import javax.imageio.ImageIO;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@Service
public class FuncionarioFotoStorageService {
    private final Path baseDir;

    public FuncionarioFotoStorageService() {
        this.baseDir = Paths.get("uploads", "funcionarios", "fotos").toAbsolutePath().normalize();
        try { Files.createDirectories(this.baseDir); } catch (IOException e) { throw new RuntimeException(e); }
    }

    public String store(Long funcionarioId, MultipartFile file) {
        if (file == null || file.isEmpty() || file.getSize() > 3 * 1024 * 1024) {
            throw new IllegalArgumentException("Envie uma imagem PNG ou JPG de até 3 MB.");
        }
        Path target = null;
        try (var stream = file.getInputStream(); var imagem = ImageIO.createImageInputStream(stream)) {
            var leitores = ImageIO.getImageReaders(imagem);
            if (!leitores.hasNext()) throw new IllegalArgumentException("A foto deve ser PNG ou JPG.");
            var leitor = leitores.next();
            try {
                leitor.setInput(imagem, true, true);
                String formato = leitor.getFormatName().toLowerCase(Locale.ROOT);
                if (!formato.equals("png") && !formato.equals("jpeg")) {
                    throw new IllegalArgumentException("A foto deve ser PNG ou JPG.");
                }
                if ((long) leitor.getWidth(0) * leitor.getHeight(0) > 16_000_000) {
                    throw new IllegalArgumentException("A foto não pode exceder 16 milhões de pixels.");
                }
                var pixels = leitor.read(0);
                target = baseDir.resolve("foto_" + funcionarioId + "-" + UUID.randomUUID() + "." + formato);
                if (!ImageIO.write(pixels, formato, target.toFile())) throw new IOException("Formato não gravado");
                return target.toString();
            } finally {
                leitor.dispose();
            }
        } catch (IOException e) {
            if (target == null) throw new IllegalArgumentException("A foto está corrompida ou tem formato inválido.");
            descartar(target.toString());
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Não foi possível armazenar a foto.");
        }
    }

    public Resource load(String absolutePath) {
        Path p = Paths.get(absolutePath).toAbsolutePath().normalize();
        if (!p.startsWith(baseDir) || !Files.isRegularFile(p, java.nio.file.LinkOption.NOFOLLOW_LINKS)
                || !p.getFileName().toString().toLowerCase(Locale.ROOT).matches(".*\\.(png|jpe?g)")) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Foto não encontrada.");
        }
        return new FileSystemResource(p.toFile());
    }

    public void descartar(String caminho) {
        if (caminho == null || caminho.isBlank()) return;
        Path foto = Paths.get(caminho).toAbsolutePath().normalize();
        if (!baseDir.equals(foto.getParent())) return;
        try {
            Files.deleteIfExists(foto);
        } catch (IOException falha) {
            org.slf4j.LoggerFactory.getLogger(getClass()).warn("Não foi possível limpar o arquivo da foto.");
        }
    }

    public void excluir(Long funcionarioId) {
        String nomeBase = "foto_" + funcionarioId;
        try (DirectoryStream<Path> arquivos = Files.newDirectoryStream(baseDir)) {
            for (Path arquivo : arquivos) {
                Path normalizado = arquivo.toAbsolutePath().normalize();
                String nomeArquivo = normalizado.getFileName().toString();
                if (normalizado.startsWith(baseDir) && (nomeArquivo.equals(nomeBase)
                        || nomeArquivo.startsWith(nomeBase + ".") || nomeArquivo.startsWith(nomeBase + "-"))) {
                    Files.deleteIfExists(normalizado);
                }
            }
        } catch (IOException falha) {
            org.slf4j.LoggerFactory.getLogger(getClass()).warn(
                    "Não foi possível remover a foto do funcionário {} após sua exclusão", funcionarioId, falha);
        }
    }
}
