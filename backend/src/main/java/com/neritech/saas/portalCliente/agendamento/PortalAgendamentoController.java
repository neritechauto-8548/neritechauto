package com.neritech.saas.portalCliente.agendamento;

import com.neritech.saas.portalCliente.auth.PortalEscopoService;
import com.neritech.saas.portalCliente.auth.PortalPrincipal;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/v1/portal/agendamentos/solicitacoes")
public class PortalAgendamentoController {
    private static final Pattern CHAVE_IDEMPOTENCIA = Pattern.compile(
            "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$");

    private final PortalEscopoService escopoService;
    private final PortalAgendamentoService agendamentoService;

    public PortalAgendamentoController(PortalEscopoService escopoService, PortalAgendamentoService agendamentoService) {
        this.escopoService = escopoService;
        this.agendamentoService = agendamentoService;
    }

    @GetMapping
    public ResponseEntity<List<PortalSolicitacaoAgendamentoResposta>> listar(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(agendamentoService.listar(escopo));
    }

    @PostMapping
    public ResponseEntity<PortalSolicitacaoAgendamentoResposta> solicitar(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId,
            @RequestHeader(value = "Idempotency-Key", required = false) String chaveIdempotencia,
            @Valid @RequestBody PortalSolicitacaoAgendamentoRequest request) {
        if (chaveIdempotencia == null || !CHAVE_IDEMPOTENCIA.matcher(chaveIdempotencia).matches()) {
            throw new org.springframework.web.server.ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Informe uma chave de idempotência válida.");
        }
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        var resposta = agendamentoService.solicitar(escopo, principal, chaveIdempotencia, request);
        HttpStatus status = resposta.repetida() ? HttpStatus.OK : HttpStatus.CREATED;
        return ResponseEntity.status(status).cacheControl(CacheControl.noStore()).body(resposta);
    }

    @PostMapping("/{id}/aceitar-contraproposta")
    public ResponseEntity<PortalSolicitacaoAgendamentoResposta> aceitarContraproposta(
            @AuthenticationPrincipal PortalPrincipal principal,
            @RequestHeader(value = "X-Portal-Vinculo", required = false) String vinculoId,
            @PathVariable long id,
            @Valid @RequestBody PortalAgendamentoAceitarContrapropostaRequest request) {
        var escopo = escopoService.exigirVinculoAtivo(principal, vinculoId);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(agendamentoService.aceitarContraproposta(escopo, id, request));
    }
}
