package com.neritech.saas.financeiro.service;

import com.neritech.saas.financeiro.domain.BoletoArquivo;
import com.neritech.saas.financeiro.domain.BoletoBancario;
import com.neritech.saas.financeiro.domain.ContasReceber;
import com.neritech.saas.financeiro.domain.ContaBancaria;
import com.neritech.saas.financeiro.domain.enums.StatusTitulo;
import com.neritech.saas.financeiro.dto.BoletoArquivoResponse;
import com.neritech.saas.financeiro.dto.BoletoBancarioResponse;
import com.neritech.saas.financeiro.dto.BoletoTituloDisponivelResponse;
import com.neritech.saas.financeiro.dto.GerarRemessaBoletosRequest;
import com.neritech.saas.financeiro.repository.BoletoArquivoRepository;
import com.neritech.saas.financeiro.repository.BoletoBancarioRepository;
import com.neritech.saas.financeiro.repository.ContaBancariaRepository;
import com.neritech.saas.financeiro.repository.ContasReceberRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class BoletoBancarioService {
    private final BoletoBancarioRepository boletoRepository;
    private final BoletoArquivoRepository arquivoRepository;
    private final ContasReceberRepository receberRepository;
    private final ContaBancariaRepository contaRepository;

    @Transactional(readOnly = true)
    public Page<BoletoBancarioResponse> listar(Long empresaId, String termo, String numeroOs, Pageable pageable) {
        Specification<BoletoBancario> spec = (root, query, cb) -> {
            if (query.getResultType() != Long.class && query.getResultType() != long.class) {
                root.fetch("contaBancaria", jakarta.persistence.criteria.JoinType.LEFT);
                root.fetch("contaReceber", jakarta.persistence.criteria.JoinType.LEFT);
            }
            return cb.equal(root.get("empresaId"), empresaId);
        };
        if (termo != null && !termo.isBlank()) {
            String filtro = "%" + termo.trim().toLowerCase(Locale.ROOT) + "%";
            spec = spec.and((root, query, cb) -> cb.or(
                    cb.like(cb.lower(root.get("nossoNumero")), filtro),
                    cb.like(cb.lower(root.get("numeroDocumento")), filtro),
                    cb.like(cb.lower(root.join("contaReceber").get("descricao")), filtro),
                    cb.like(cb.lower(root.join("contaReceber").get("numeroTitulo")), filtro)));
        }
        if (numeroOs != null && !numeroOs.isBlank()) {
            String filtroOs = "%" + numeroOs.trim().toLowerCase(Locale.ROOT) + "%";
            spec = spec.and((root, query, cb) -> cb.or(
                    cb.like(cb.lower(root.join("contaReceber").get("numeroDocumento")), filtroOs),
                    cb.like(cb.lower(root.join("contaReceber").get("descricao")), filtroOs)));
        }
        return boletoRepository.findAll(spec, pageable).map(this::resposta);
    }

    @Transactional(readOnly = true)
    public Page<BoletoTituloDisponivelResponse> titulosDisponiveis(Long empresaId, String termo, Pageable pageable) {
        Page<ContasReceber> titulos = receberRepository.findByEmpresaId(empresaId, pageable);
        String filtro = termo == null ? "" : termo.trim().toLowerCase(Locale.ROOT);
        List<BoletoTituloDisponivelResponse> disponiveis = titulos.getContent().stream()
                .filter(t -> t.getStatus() != StatusTitulo.PAGO && t.getStatus() != StatusTitulo.CANCELADO)
                .filter(t -> !boletoRepository.existsByContaReceber_IdAndEmpresaId(t.getId(), empresaId))
                .filter(t -> filtro.isEmpty() || textoTitulo(t).toLowerCase(Locale.ROOT).contains(filtro))
                .map(t -> new BoletoTituloDisponivelResponse(t.getId(), devedor(t), t.getDescricao(),
                        t.getNumeroTitulo(), t.getNumeroDocumento(), t.getDataEmissao(), t.getDataVencimento(),
                        t.getValorPendente() == null ? t.getValorNominal() : t.getValorPendente()))
                .toList();
        return new PageImpl<>(disponiveis, pageable, disponiveis.size());
    }

    @Transactional
    public byte[] gerarRemessa(Long empresaId, Long usuarioId, GerarRemessaBoletosRequest request) {
        if (request.titulosIds().size() > 500) throw new IllegalArgumentException("Selecione no máximo 500 títulos por remessa.");
        ContaBancaria conta = contaRepository.findByIdAndEmpresaId(request.contaBancariaId(), empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Conta bancária não encontrada nesta empresa."));
        List<BoletoBancario> boletos = new ArrayList<>();
        for (Long tituloId : request.titulosIds().stream().distinct().toList()) {
            ContasReceber titulo = receberRepository.findByIdAndEmpresaId(tituloId, empresaId)
                    .orElseThrow(() -> new EntityNotFoundException("Título não encontrado nesta empresa: " + tituloId));
            if (titulo.getStatus() == StatusTitulo.PAGO || titulo.getStatus() == StatusTitulo.CANCELADO) {
                throw new IllegalArgumentException("O título " + tituloId + " não está aberto para emissão de boleto.");
            }
            if (boletoRepository.existsByContaReceber_IdAndEmpresaId(tituloId, empresaId)) {
                throw new IllegalArgumentException("O título " + tituloId + " já possui boleto emitido.");
            }
            BoletoBancario boleto = new BoletoBancario();
            boleto.setEmpresaId(empresaId); boleto.setCriadoPor(usuarioId);
            boleto.setContaReceber(titulo); boleto.setContaBancaria(conta);
            boleto.setCodigoParcela(titulo.getNumeroTitulo()); boleto.setNumeroDocumento(titulo.getNumeroDocumento());
            boleto.setDataEmissao(titulo.getDataEmissao() == null ? LocalDate.now() : titulo.getDataEmissao());
            boleto.setDataVencimento(titulo.getDataVencimento());
            boleto.setValor(titulo.getValorPendente() == null ? titulo.getValorNominal() : titulo.getValorPendente());
            boleto.setSituacao("EMITIDO");
            boletoRepository.save(boleto);
            boleto.setNossoNumero("NT" + String.format("%010d", boleto.getId()));
            boleto.setRemessaGerada(true); boleto.setDataRemessa(LocalDateTime.now()); boleto.setSituacao("REMESSA_GERADA");
            boletos.add(boletoRepository.save(boleto));
        }
        String nome = "remessa-boletos-" + LocalDateTime.now().toLocalDate() + ".csv";
        StringBuilder csv = new StringBuilder("NossoNumero;Documento;Vencimento;Valor;Situacao\r\n");
        boletos.forEach(b -> csv.append(b.getNossoNumero()).append(';').append(valorCsv(b.getNumeroDocumento())).append(';')
                .append(b.getDataVencimento()).append(';').append(b.getValor().toPlainString()).append(';')
                .append(b.getSituacao()).append("\r\n"));
        BoletoArquivo arquivo = new BoletoArquivo(); arquivo.setEmpresaId(empresaId); arquivo.setCriadoPor(usuarioId);
        arquivo.setTipo("REMESSA"); arquivo.setNomeArquivo(nome); arquivo.setQuantidadeRegistros(boletos.size());
        arquivo.setResumo("Arquivo interno CSV de conferência. Não representa transmissão nem confirmação bancária.");
        arquivoRepository.save(arquivo);
        return csv.toString().getBytes(StandardCharsets.UTF_8);
    }

    @Transactional
    public BoletoArquivoResponse lerRetorno(Long empresaId, Long usuarioId, MultipartFile arquivo) {
        if (arquivo == null || arquivo.isEmpty()) throw new IllegalArgumentException("Selecione um arquivo de retorno.");
        if (arquivo.getSize() > 10_000_000) throw new IllegalArgumentException("O arquivo deve ter até 10 MB.");
        String nome = arquivo.getOriginalFilename() == null ? "retorno.csv" : arquivo.getOriginalFilename().replaceAll(".*[\\\\/]", "");
        if (!nome.toLowerCase(Locale.ROOT).endsWith(".csv")) throw new IllegalArgumentException("O retorno precisa estar no formato CSV de conferência.");
        final String conteudo;
        try { conteudo = new String(arquivo.getBytes(), StandardCharsets.UTF_8); }
        catch (Exception e) { throw new IllegalArgumentException("Não foi possível ler o arquivo enviado."); }
        int atualizados = 0;
        for (String linha : conteudo.split("\\R")) {
            String[] campos = linha.split("[;,]", -1);
            if (campos.length < 2 || campos[0].isBlank() || campos[0].equalsIgnoreCase("NossoNumero")) continue;
            boletoRepository.findByNossoNumeroAndEmpresaId(campos[0].trim(), empresaId).ifPresent(boleto -> {
                String retorno = campos[1].trim().toUpperCase(Locale.ROOT);
                if (List.of("PAGO", "LIQUIDADO", "LIQUIDADA", "06").contains(retorno)) boleto.setSituacao("RETORNO_LIQUIDADO");
                else if (List.of("BAIXADO", "BAIXADA", "02").contains(retorno)) boleto.setSituacao("BAIXADO");
                else if (List.of("REJEITADO", "REJEITADA", "ERRO").contains(retorno)) boleto.setSituacao("REJEITADO");
                else boleto.setSituacao("RETORNO_PROCESSADO");
                boleto.setDataRetorno(LocalDateTime.now()); boleto.setUltimaOcorrencia(retorno);
                boletoRepository.save(boleto);
            });
            if (boletoRepository.findByNossoNumeroAndEmpresaId(campos[0].trim(), empresaId).isPresent()) atualizados++;
        }
        if (atualizados == 0) throw new IllegalArgumentException("O arquivo não contém nosso número de boleto desta empresa.");
        BoletoArquivo registro = new BoletoArquivo(); registro.setEmpresaId(empresaId); registro.setCriadoPor(usuarioId);
        registro.setTipo("RETORNO"); registro.setNomeArquivo(nome); registro.setQuantidadeRegistros(atualizados);
        registro.setResumo(atualizados + " boleto(s) atualizado(s) pelo arquivo CSV de retorno.");
        arquivoRepository.save(registro);
        return arquivoResposta(registro);
    }

    @Transactional
    public BoletoBancarioResponse solicitarBaixa(Long id, Long empresaId) {
        BoletoBancario boleto = boletoRepository.findByIdAndEmpresaId(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Boleto não encontrado nesta empresa."));
        if (List.of("RETORNO_LIQUIDADO", "BAIXADO").contains(boleto.getSituacao()))
            throw new IllegalArgumentException("Este boleto já está liquidado ou baixado.");
        boleto.setSituacao("BAIXA_SOLICITADA"); boleto.setDataSolicitacaoBaixa(LocalDateTime.now());
        boleto.setUltimaOcorrencia("Solicitação de baixa registrada internamente; não enviada ao banco.");
        return resposta(boletoRepository.save(boleto));
    }

    @Transactional(readOnly = true)
    public BoletoBancarioResponse consultarBaixa(Long id, Long empresaId) {
        return boletoRepository.findByIdAndEmpresaId(id, empresaId).map(this::resposta)
                .orElseThrow(() -> new EntityNotFoundException("Boleto não encontrado nesta empresa."));
    }

    @Transactional(readOnly = true)
    public List<BoletoArquivoResponse> consultarRetornos(Long empresaId) {
        return arquivoRepository.findTop100ByEmpresaIdAndTipoOrderByDataCadastroDesc(empresaId, "RETORNO")
                .stream().map(BoletoBancarioService::arquivoResposta).toList();
    }

    private BoletoBancarioResponse resposta(BoletoBancario b) {
        ContasReceber titulo = b.getContaReceber();
        return new BoletoBancarioResponse(b.getId(), b.getEmpresaId(), "", titulo.getId(), b.getContaBancaria().getId(),
                b.getContaBancaria().getBancoNome(), devedor(titulo), b.getSituacao(), b.getCodigoParcela(),
                b.getNossoNumero(), b.getNumeroDocumento(), b.getDataEmissao(), b.getDataVencimento(), b.getValor(),
                b.getRemessaGerada(), b.getDataRemessa(), b.getDataRetorno(), b.getDataSolicitacaoBaixa(), b.getUltimaOcorrencia());
    }

    private static String devedor(ContasReceber titulo) {
        if (titulo.getCliente() != null) return titulo.getCliente().getNomeFantasia() == null || titulo.getCliente().getNomeFantasia().isBlank()
                ? titulo.getCliente().getNomeCompleto() : titulo.getCliente().getNomeFantasia();
        if (titulo.getSeguradora() != null) return titulo.getSeguradora().getNomeFantasia() == null
                ? titulo.getSeguradora().getRazaoSocial() : titulo.getSeguradora().getNomeFantasia();
        return titulo.getDescricao();
    }

    private static String textoTitulo(ContasReceber t) {
        return String.join(" ", t.getNumeroTitulo() == null ? "" : t.getNumeroTitulo(),
                t.getNumeroDocumento() == null ? "" : t.getNumeroDocumento(), t.getDescricao() == null ? "" : t.getDescricao(), devedor(t));
    }

    private static String valorCsv(String valor) { return valor == null ? "" : valor.replace(";", " ").replace("\r", " ").replace("\n", " "); }
    private static BoletoArquivoResponse arquivoResposta(BoletoArquivo a) {
        return new BoletoArquivoResponse(a.getId(), a.getTipo(), a.getNomeArquivo(), a.getQuantidadeRegistros(), a.getResumo(), a.getDataCadastro());
    }
}
