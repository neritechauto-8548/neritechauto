package com.neritech.saas.financeiro.service;

import com.neritech.saas.financeiro.domain.AnexoTitulo;
import com.neritech.saas.financeiro.dto.AnexoTituloDTO;
import com.neritech.saas.financeiro.repository.AnexoTituloRepository;
import com.neritech.saas.financeiro.repository.ContasReceberRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AnexoContaReceberService {
    private final AnexoTituloRepository anexos;
    private final ContasReceberRepository contas;

    @Value("${neritech.storage.financeiro:${user.home}/.neritechauto/financeiro}")
    private String diretorioBase;

    @Transactional
    public AnexoTituloDTO armazenar(Long empresaId, Long contaId, MultipartFile arquivo) {
        var conta = contas.findByIdAndEmpresaId(contaId, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Conta a receber não encontrada"));
        if (arquivo == null || arquivo.isEmpty() || arquivo.getSize() > 5L * 1024 * 1024) {
            throw new IllegalArgumentException("O anexo deve ter conteúdo e no máximo 5 MB.");
        }
        String nome = Path.of(arquivo.getOriginalFilename() == null ? "arquivo" : arquivo.getOriginalFilename()).getFileName().toString();
        String extensao = nome.contains(".") ? nome.substring(nome.lastIndexOf('.')).toLowerCase(Locale.ROOT) : "";
        if (!java.util.Set.of(".pdf", ".jpg", ".jpeg", ".png").contains(extensao)) {
            throw new IllegalArgumentException("Formato de anexo não permitido.");
        }
        Path pasta = Path.of(diretorioBase).toAbsolutePath().normalize().resolve(String.valueOf(empresaId)).resolve(String.valueOf(contaId)).normalize();
        try {
            Files.createDirectories(pasta);
            Path destino = pasta.resolve(UUID.randomUUID() + extensao).normalize();
            if (!destino.startsWith(pasta)) throw new IllegalArgumentException("Caminho de arquivo inválido.");
            arquivo.transferTo(destino);
            AnexoTitulo anexo = new AnexoTitulo();
            anexo.setEmpresaId(empresaId);
            anexo.setContaReceber(conta);
            anexo.setNomeArquivo(nome);
            anexo.setTipoArquivo(arquivo.getContentType() == null ? "application/octet-stream" : arquivo.getContentType());
            anexo.setTamanhoBytes(arquivo.getSize());
            anexo.setCaminhoLocal(destino.toString());
            return dto(anexos.save(anexo));
        } catch (IOException e) {
            throw new IllegalStateException("Não foi possível armazenar o anexo.", e);
        }
    }

    @Transactional(readOnly = true)
    public Resource obter(Long empresaId, Long contaId, Long anexoId) {
        AnexoTitulo anexo = anexos.findByIdAndEmpresaIdAndContaReceber_Id(anexoId, empresaId, contaId)
                .orElseThrow(() -> new EntityNotFoundException("Anexo não encontrado"));
        Path caminho = Path.of(anexo.getCaminhoLocal()).toAbsolutePath().normalize();
        if (!Files.isRegularFile(caminho)) throw new EntityNotFoundException("Arquivo do anexo não encontrado");
        return new FileSystemResource(caminho);
    }

    public AnexoTituloDTO dto(AnexoTitulo anexo) {
        AnexoTituloDTO dto = new AnexoTituloDTO();
        dto.setId(anexo.getId()); dto.setNomeArquivo(anexo.getNomeArquivo()); dto.setTipoArquivo(anexo.getTipoArquivo());
        dto.setTamanhoBytes(anexo.getTamanhoBytes()); dto.setDataCadastro(anexo.getDataCadastro());
        return dto;
    }
}
