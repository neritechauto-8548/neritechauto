package com.neritech.saas.financeiro.service;

import com.neritech.saas.financeiro.domain.ConfiguracaoBoletoContaBancaria;
import com.neritech.saas.financeiro.domain.ConfiguracaoBoletoMensagem;
import com.neritech.saas.financeiro.domain.ContaBancaria;
import com.neritech.saas.financeiro.domain.ContaBancariaContato;
import com.neritech.saas.financeiro.dto.ConfiguracaoBoletoContaBancariaRequest;
import com.neritech.saas.financeiro.dto.ConfiguracaoBoletoContaBancariaResponse;
import com.neritech.saas.financeiro.dto.ContaBancariaContatoRequest;
import com.neritech.saas.financeiro.dto.ContaBancariaContatoResponse;
import com.neritech.saas.financeiro.repository.ConfiguracaoBoletoContaBancariaRepository;
import com.neritech.saas.financeiro.repository.ConfiguracaoBoletoMensagemRepository;
import com.neritech.saas.financeiro.repository.ContaBancariaContatoRepository;
import com.neritech.saas.financeiro.repository.ContaBancariaRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class ContaBancariaRelacionamentosService {
    private final ContaBancariaRepository contaRepository;
    private final ContaBancariaContatoRepository contatoRepository;
    private final ConfiguracaoBoletoContaBancariaRepository boletoRepository;
    private final ConfiguracaoBoletoMensagemRepository mensagemRepository;

    @Transactional(readOnly = true)
    public List<ContaBancariaContatoResponse> listarContatos(Long contaId, Long empresaId) {
        validarConta(contaId, empresaId);
        return contatoRepository.findByContaBancariaIdAndEmpresaIdOrderByNome(contaId, empresaId).stream()
                .map(this::paraResposta).toList();
    }

    @Transactional
    public ContaBancariaContatoResponse criarContato(Long contaId, Long empresaId, ContaBancariaContatoRequest request) {
        validarConta(contaId, empresaId);
        ContaBancariaContato contato = new ContaBancariaContato();
        contato.setEmpresaId(empresaId);
        contato.setContaBancariaId(contaId);
        preencher(contato, request);
        return paraResposta(contatoRepository.save(contato));
    }

    @Transactional
    public ContaBancariaContatoResponse atualizarContato(Long contaId, Long contatoId, Long empresaId, ContaBancariaContatoRequest request) {
        ContaBancariaContato contato = contatoRepository.findByIdAndContaBancariaIdAndEmpresaId(contatoId, contaId, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Contato da conta bancária não encontrado"));
        preencher(contato, request);
        return paraResposta(contatoRepository.save(contato));
    }

    @Transactional
    public void excluirContato(Long contaId, Long contatoId, Long empresaId) {
        ContaBancariaContato contato = contatoRepository.findByIdAndContaBancariaIdAndEmpresaId(contatoId, contaId, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Contato da conta bancária não encontrado"));
        contatoRepository.delete(contato);
    }

    @Transactional(readOnly = true)
    public ConfiguracaoBoletoContaBancariaResponse buscarBoleto(Long contaId, Long empresaId) {
        validarConta(contaId, empresaId);
        return boletoRepository.findByContaBancariaIdAndEmpresaId(contaId, empresaId)
                .map(this::paraResposta)
                .orElseGet(() -> respostaBoleto(contaId, null));
    }

    @Transactional
    public ConfiguracaoBoletoContaBancariaResponse salvarBoleto(Long contaId, Long empresaId, ConfiguracaoBoletoContaBancariaRequest request) {
        validarConta(contaId, empresaId);
        ConfiguracaoBoletoContaBancaria boleto = boletoRepository.findByContaBancariaIdAndEmpresaId(contaId, empresaId)
                .orElseGet(() -> {
                    ConfiguracaoBoletoContaBancaria novo = new ConfiguracaoBoletoContaBancaria();
                    novo.setContaBancariaId(contaId);
                    novo.setEmpresaId(empresaId);
                    return novo;
                });
        boleto.setNumeroConvenio(request.numeroConvenio());
        boleto.setDescricaoConvenio(request.descricaoConvenio());
        boleto.setCarteira(request.carteira());
        boleto.setVariacaoCarteira(request.variacaoCarteira());
        boleto.setPadraoCnab(request.padraoCnab());
        boleto.setReiniciarNumeroRemessa(request.reiniciarNumeroRemessa());
        boleto.setNumeroAtualRemessa(request.numeroAtualRemessa());
        boleto.setNumeroControladoBanco(request.numeroControladoBanco());
        boleto.setNumeracaoAtualBoleto(request.numeracaoAtualBoleto());
        boleto.setConvenioConsultaWs(request.convenioConsultaWs() == null || request.convenioConsultaWs());
        boleto.setDocumentoEspecies(request.documentoEspecies());
        boleto.setTituloAceite(request.tituloAceite());
        boleto.setRegistroInstantaneo(request.registroInstantaneo());
        boleto.setTaxaBancariaAtiva(Boolean.TRUE.equals(request.taxaBancariaAtiva()));
        boleto.setTaxaBancaria(request.taxaBancaria());
        boleto.setDataPagamentoLancamentos(request.dataPagamentoLancamentos());
        boleto.setCodigoDesconto1(request.codigoDesconto1());
        boleto.setDiasDesconto1(request.diasDesconto1());
        boleto.setPercentualTaxaDesconto1(request.percentualTaxaDesconto1());
        boleto.setValorDesconto1(request.valorDesconto1());
        boleto.setCodigoDesconto2(request.codigoDesconto2());
        boleto.setDiasDesconto2(request.diasDesconto2());
        boleto.setPercentualTaxaDesconto2(request.percentualTaxaDesconto2());
        boleto.setCodigoJuros(request.codigoJuros());
        boleto.setDiasJuros(request.diasJuros());
        boleto.setValorJuros(request.valorJuros());
        boleto.setCodigoMulta(request.codigoMulta());
        boleto.setDiasMulta(request.diasMulta());
        boleto.setPercentualTaxaMulta(request.percentualTaxaMulta());
        boleto.setCodigoProtesto(request.codigoProtesto());
        boleto.setCodigoBaixaDevolucao(request.codigoBaixaDevolucao());
        boleto.setPrazoProtesto(request.prazoProtesto());
        boleto.setDiasBaixaAutomatica(request.diasBaixaAutomatica());
        boleto = boletoRepository.save(boleto);
        if (request.mensagens() != null) {
            mensagemRepository.deleteByConfiguracaoBoletoId(boleto.getId());
            int sequencia = 1;
            for (String texto : request.mensagens()) {
                if (texto == null || texto.isBlank()) continue;
                ConfiguracaoBoletoMensagem mensagem = new ConfiguracaoBoletoMensagem();
                mensagem.setConfiguracaoBoletoId(boleto.getId());
                mensagem.setSequencia(sequencia++);
                mensagem.setMensagem(texto.trim());
                mensagemRepository.save(mensagem);
            }
        }
        return paraResposta(boleto);
    }

    private ContaBancaria validarConta(Long contaId, Long empresaId) {
        return contaRepository.findByIdAndEmpresaId(contaId, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Conta bancária não encontrada"));
    }

    private void preencher(ContaBancariaContato contato, ContaBancariaContatoRequest request) {
        contato.setNome(request.nome().trim());
        contato.setEmail(request.email() == null || request.email().isBlank() ? null : request.email().trim());
        contato.setTelefone(request.telefone() == null || request.telefone().isBlank() ? null : request.telefone().trim());
    }

    private ContaBancariaContatoResponse paraResposta(ContaBancariaContato contato) {
        return new ContaBancariaContatoResponse(contato.getId(), contato.getNome(), contato.getEmail(), contato.getTelefone());
    }

    private ConfiguracaoBoletoContaBancariaResponse paraResposta(ConfiguracaoBoletoContaBancaria boleto) {
        return respostaBoleto(boleto.getContaBancariaId(), boleto);
    }

    private ConfiguracaoBoletoContaBancariaResponse respostaBoleto(Long contaId, ConfiguracaoBoletoContaBancaria boleto) {
        return new ConfiguracaoBoletoContaBancariaResponse(
                contaId,
                boleto == null ? null : boleto.getNumeroConvenio(),
                boleto == null ? null : boleto.getDescricaoConvenio(),
                boleto == null ? null : boleto.getCarteira(),
                boleto == null ? null : boleto.getVariacaoCarteira(),
                boleto == null ? null : boleto.getPadraoCnab(),
                boleto == null ? null : boleto.getReiniciarNumeroRemessa(),
                boleto == null ? null : boleto.getNumeroAtualRemessa(),
                boleto == null ? null : boleto.getNumeroControladoBanco(),
                boleto == null ? null : boleto.getNumeracaoAtualBoleto(),
                boleto == null || boleto.getConvenioConsultaWs(),
                boleto == null ? null : boleto.getDocumentoEspecies(),
                boleto == null ? null : boleto.getTituloAceite(),
                boleto == null ? null : boleto.getRegistroInstantaneo(),
                boleto != null && Boolean.TRUE.equals(boleto.getTaxaBancariaAtiva()),
                boleto == null ? null : boleto.getTaxaBancaria(),
                boleto == null ? null : boleto.getDataPagamentoLancamentos(),
                boleto == null ? null : boleto.getCodigoDesconto1(),
                boleto == null ? null : boleto.getDiasDesconto1(),
                boleto == null ? null : boleto.getPercentualTaxaDesconto1(),
                boleto == null ? null : boleto.getValorDesconto1(),
                boleto == null ? null : boleto.getCodigoDesconto2(),
                boleto == null ? null : boleto.getDiasDesconto2(),
                boleto == null ? null : boleto.getPercentualTaxaDesconto2(),
                boleto == null ? null : boleto.getCodigoJuros(),
                boleto == null ? null : boleto.getDiasJuros(),
                boleto == null ? null : boleto.getValorJuros(),
                boleto == null ? null : boleto.getCodigoMulta(),
                boleto == null ? null : boleto.getDiasMulta(),
                boleto == null ? null : boleto.getPercentualTaxaMulta(),
                boleto == null ? null : boleto.getCodigoProtesto(),
                boleto == null ? null : boleto.getCodigoBaixaDevolucao(),
                boleto == null ? null : boleto.getPrazoProtesto(),
                boleto == null ? null : boleto.getDiasBaixaAutomatica(),
                boleto == null ? List.of() : mensagemRepository.findByConfiguracaoBoletoIdOrderBySequencia(boleto.getId()).stream()
                        .map(ConfiguracaoBoletoMensagem::getMensagem).toList());
    }
}
