package com.neritech.saas.empresa.service;

import com.stripe.model.Event;
import com.stripe.net.ApiResource;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class StripeWebhookServiceTest {
    @Test
    void recuperaReferenciaDeAssinaturaMesmoComVersaoDiferenteDoSdk() {
        Event evento = ApiResource.GSON.fromJson("""
                {
                  "id": "evt_teste",
                  "type": "customer.subscription.updated",
                  "api_version": "2025-04-30.basil",
                  "data": {"object": {"id": "sub_teste123", "object": "subscription"}}
                }
                """, Event.class);

        assertThat(evento.getDataObjectDeserializer().getObject()).isEmpty();
        assertThat(StripeWebhookService.objetoId(evento)).isEqualTo("sub_teste123");
    }

    @Test
    void naoReconciliaObjetoDeOutroTipoPeloId() {
        Event evento = ApiResource.GSON.fromJson("""
                {
                  "type": "invoice.paid",
                  "data": {"object": {"id": "sub_teste123", "object": "subscription"}}
                }
                """, Event.class);

        assertThat(StripeWebhookService.objetoId(evento)).isNull();
    }
}
