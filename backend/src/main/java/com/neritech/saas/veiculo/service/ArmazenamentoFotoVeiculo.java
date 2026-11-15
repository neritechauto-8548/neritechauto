package com.neritech.saas.veiculo.service;

import java.io.IOException;
import java.io.ByteArrayInputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import javax.imageio.ImageIO;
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
    private final Path diretorio = Paths.get("uploads", "veiculos", "fotos").toAbsolutePath().normalize();

    public void salvar(Long empresaId, Long veiculoId, MultipartFile arquivo) {
        if (arquivo == null || arquivo.isEmpty() || arquivo.getSize() > 5 * 1024 * 1024L
                || !("image/png".equals(arquivo.getContentType()) || "image/jpeg".equals(arquivo.getContentType()))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Envie uma imagem PNG ou JPG de até 5 MB");
        }
        Path destino = caminho(empresaId, veiculoId);
        try {
            byte[] conteudo = arquivo.getBytes();
            if (ImageIO.read(new ByteArrayInputStream(conteudo)) == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Arquivo de imagem inválido");
            }
            Files.createDirectories(destino.getParent());
            Files.copy(new ByteArrayInputStream(conteudo), destino, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException erro) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Não foi possível salvar a foto", erro);
        }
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
