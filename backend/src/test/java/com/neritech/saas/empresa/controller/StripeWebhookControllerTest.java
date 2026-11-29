package com.neritech.saas.empresa.controller;

import com.neritech.saas.common.config.StandardResponseAdvice;
import com.neritech.saas.empresa.service.StripeWebhookService;
import com.stripe.model.Event;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.HexFormat;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class StripeWebhookControllerTest {
    private static final String SECRET = "whsec_local_test_fixture";

    @Mock StripeWebhookService webhookService;
    @InjectMocks StripeWebhookController controller;

    @BeforeEach
    void configureEndpointSecret() {
        ReflectionTestUtils.setField(controller, "endpointSecret", SECRET);
    }

    @Test
    void acceptsOnlyAValidSignatureOverTheRawBody() throws Exception {
        String payload = fixture();

        var mvc = MockMvcBuilders.standaloneSetup(controller)
                .setControllerAdvice(new StandardResponseAdvice()).build();

        mvc.perform(post("/v1/assinatura/webhook")
                        .contentType(MediaType.APPLICATION_JSON).content(payload.getBytes(StandardCharsets.UTF_8))
                        .header("Stripe-Signature", assinaturaValida(payload)))
                .andExpect(status().isOk())
                .andExpect(content().string(""));
        verify(webhookService).processar(any(Event.class));
    }

    @Test
    void rejectsInvalidSignatureWithoutDispatchingTheEvent() throws Exception {
        String payload = fixture();
        String timestamp = Long.toString(Instant.now().getEpochSecond());

        var response = controller.receber(payload.getBytes(StandardCharsets.UTF_8), "t=" + timestamp + ",v1=00");

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        verifyNoInteractions(webhookService);
    }

    @Test
    void refusesEventsWhenEndpointSecretIsNotConfigured() throws Exception {
        ReflectionTestUtils.setField(controller, "endpointSecret", " ");

        var response = controller.receber(fixture().getBytes(StandardCharsets.UTF_8), "t=1,v1=00");

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
        verifyNoInteractions(webhookService);
    }

    private String assinaturaValida(String payload) throws Exception {
        String timestamp = Long.toString(Instant.now().getEpochSecond());
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        byte[] digest = mac.doFinal((timestamp + "." + payload).getBytes(StandardCharsets.UTF_8));
        return "t=" + timestamp + ",v1=" + HexFormat.of().formatHex(digest);
    }

    private String fixture() {
        return """
                {"id":"evt_fixture","object":"event","created":%d,"livemode":false,
                 "pending_webhooks":1,"type":"customer.created","data":{"object":{"id":"cus_fixture","object":"customer"}}}
                """.formatted(Instant.now().getEpochSecond());
    }
}
