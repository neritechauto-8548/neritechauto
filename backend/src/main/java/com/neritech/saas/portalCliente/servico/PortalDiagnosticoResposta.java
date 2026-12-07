package com.neritech.saas.portalCliente.servico;

import java.time.LocalDateTime;

public record PortalDiagnosticoResposta(
        String id,
        String ordemServico,
        String placa,
        String veiculo,
        String sistema,
        String componente,
        String problema,
        String orientacao,
        String urgencia,
        Boolean impactoSeguranca,
        Boolean impactoDirigibilidade,
        LocalDateTime diagnosticadoEm,
        LocalDateTime publicadoEm) {}
