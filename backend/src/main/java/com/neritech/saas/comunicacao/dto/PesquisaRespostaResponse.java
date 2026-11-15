package com.neritech.saas.comunicacao.dto;

import com.neritech.saas.comunicacao.domain.PesquisaResposta;
import java.time.LocalDateTime;
import java.util.List;

public record PesquisaRespostaResponse(
    Long id, Long questionarioId, Long clienteId, String nomeCliente, String emailCliente,
    String documentoCliente, LocalDateTime dataCadastro, List<Item> respostas
) {
    public record Item(Long perguntaId, String perguntaTexto, String tipo, String valor, List<String> valores) {}

    public static PesquisaRespostaResponse from(PesquisaResposta item) {
        var cliente = item.getCliente();
        String nome = cliente.getNomeCompleto() != null ? cliente.getNomeCompleto()
            : (cliente.getNomeFantasia() != null ? cliente.getNomeFantasia() : cliente.getRazaoSocial());
        String documento = cliente.getCpf() != null ? cliente.getCpf() : cliente.getCnpj();
        return new PesquisaRespostaResponse(item.getId(), item.getQuestionario().getId(),
            cliente.getId(), nome, cliente.getEmail(), documento, item.getDataCadastro(),
            item.getItens().stream().map(i -> {
                String raw = i.getRespostaTexto();
                List<String> values = i.getPerguntaTipo() == com.neritech.saas.comunicacao.domain.enums.TipoItemQuestionario.ME
                    ? java.util.Arrays.asList(raw.split(java.util.regex.Pattern.quote(String.valueOf((char) 31)), -1))
                    : List.of(raw);
                return new Item(i.getPergunta().getId(), i.getPerguntaTexto(), i.getPerguntaTipo().name(), raw, values);
            }).toList());
    }
}
