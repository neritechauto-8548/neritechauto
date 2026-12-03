package com.neritech.saas.produtoServico.service;

import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;

@Service
public class ProdutoFotoStorageService {
    private static final long TAMANHO_MAXIMO_BYTES = 2L * 1024 * 1024;
    private final Path baseDir;

    public ProdutoFotoStorageService() {
        this.baseDir = Paths.get("uploads", "produtos", "fotos").toAbsolutePath().normalize();
        try {
            Files.createDirectories(this.baseDir);
        } catch (IOException e) {
            throw new RuntimeException("Erro ao criar diretorio para fotos de produtos", e);
        }
    }

    public String store(Long produtoId, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Arquivo vazio");
        }
        String extension = getFileExtension(file.getOriginalFilename());
        validarImagem(file, extension);
        String filename = "produto_" + produtoId + "_" + java.util.UUID.randomUUID() + "." + extension;
        Path target = baseDir.resolve(filename);
        try {
            Files.copy(file.getInputStream(), target, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            throw new RuntimeException("Erro ao salvar foto do produto", e);
        }
        return target.toAbsolutePath().toString();
    }

    public void delete(String storedPath) {
        if (storedPath == null || storedPath.isBlank()) return;
        Path target = Paths.get(storedPath).toAbsolutePath().normalize();
        if (!target.startsWith(baseDir)) return;
        try {
            Files.deleteIfExists(target);
        } catch (IOException e) {
            throw new IllegalStateException("Erro ao remover foto do produto", e);
        }
    }

    public Resource load(String absolutePath) {
        Path p = Paths.get(absolutePath);
        if (!Files.exists(p)) {
            throw new IllegalArgumentException("Arquivo nao encontrado");
        }
        return new FileSystemResource(p.toFile());
    }

    private String getFileExtension(String filename) {
        if (filename == null) return "";
        int lastIndex = filename.lastIndexOf('.');
        return lastIndex == -1 ? "" : filename.substring(lastIndex + 1).toLowerCase(java.util.Locale.ROOT);
    }

    private void validarImagem(MultipartFile file, String extension) {
        if (file.getSize() > TAMANHO_MAXIMO_BYTES) {
            throw new IllegalArgumentException("A imagem deve ter no máximo 2 MB.");
        }
        String contentType = file.getContentType();
        if (contentType == null) throw new IllegalArgumentException("Formato de imagem inválido.");
        contentType = contentType.split(";", 2)[0].trim().toLowerCase(java.util.Locale.ROOT);
        boolean tipoCompativel = switch (extension) {
            case "png" -> contentType.equals("image/png");
            case "jpg", "jpeg" -> contentType.equals("image/jpeg") || contentType.equals("image/jpg");
            case "webp" -> contentType.equals("image/webp");
            default -> false;
        };
        if (!tipoCompativel) throw new IllegalArgumentException("Somente PNG, JPG ou WebP são aceitos.");

        try {
            byte[] bytes = file.getBytes();
            boolean conteudoCompativel = switch (extension) {
                case "png" -> bytes.length >= 8
                        && bytes[0] == (byte) 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4e && bytes[3] == 0x47
                        && bytes[4] == 0x0d && bytes[5] == 0x0a && bytes[6] == 0x1a && bytes[7] == 0x0a;
                case "jpg", "jpeg" -> bytes.length >= 3
                        && bytes[0] == (byte) 0xff && bytes[1] == (byte) 0xd8 && bytes[2] == (byte) 0xff;
                case "webp" -> bytes.length >= 12
                        && bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F' && bytes[3] == 'F'
                        && bytes[8] == 'W' && bytes[9] == 'E' && bytes[10] == 'B' && bytes[11] == 'P';
                default -> false;
            };
            if (!conteudoCompativel) throw new IllegalArgumentException("O conteúdo do arquivo não corresponde à imagem informada.");
        } catch (IOException e) {
            throw new IllegalArgumentException("Não foi possível ler a imagem enviada.", e);
        }
    }
}
