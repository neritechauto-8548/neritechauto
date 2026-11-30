package com.neritech.saas.backoffice.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@Slf4j
@ConditionalOnProperty(name = "neritech.backoffice.catalogo.importacoes.enabled", havingValue = "true", matchIfMissing = true)
public class BackofficeCatalogoArquivoWorker {
    private static final int MAXIMO_POR_CICLO = 25;
    private final BackofficeCatalogoArquivoService service;

    @Scheduled(fixedDelayString = "${neritech.backoffice.catalogo.importacoes.intervalo-ms:1000}",
            initialDelayString = "${neritech.backoffice.catalogo.importacoes.atraso-inicial-ms:5000}")
    public void processarLote() {
        for (int i = 0; i < MAXIMO_POR_CICLO; i++) {
            Long linha = service.reivindicarProximaLinha();
            if (linha == null) return;
            try {
                service.processarLinha(linha);
            } catch (RuntimeException falha) {
                String mensagem = falha.getMessage() == null ? "Falha ao aplicar o registro no catálogo." : falha.getMessage();
                try { service.registrarFalha(linha, mensagem); }
                catch (RuntimeException erroRegistro) { log.error("Falha ao registrar o resultado da linha de importação {}.", linha, erroRegistro); }
            }
        }
    }
}
