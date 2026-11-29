package com.neritech.saas.trial.service;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;

class DocumentoSegurancaServiceTest {
    @Test
    void createsStableTypeSeparatedHmacAndAuthenticatedEncryption() {
        DocumentoSegurancaService service = new DocumentoSegurancaService();
        ReflectionTestUtils.setField(service, "hmacSecret", "chave-hmac-de-teste-com-mais-de-32-caracteres");
        ReflectionTestUtils.setField(service, "aesSecret", Base64.getEncoder().encodeToString(new byte[32]));

        String cpfHmac = service.hmac("CPF_RESPONSAVEL", "52998224725");
        String cifrado = service.cifrar("52998224725");

        assertThat(service.isConfigured()).isTrue();
        assertThat(cpfHmac).hasSize(64).isEqualTo(service.hmac("CPF_RESPONSAVEL", "52998224725"));
        assertThat(cpfHmac).isNotEqualTo(service.hmac("CNPJ_OFICINA", "52998224725"));
        assertThat(cifrado).doesNotContain("52998224725");
        assertThat(service.decifrar(cifrado)).isEqualTo("52998224725");
    }
}
