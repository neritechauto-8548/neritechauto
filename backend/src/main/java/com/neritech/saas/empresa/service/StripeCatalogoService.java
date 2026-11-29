package com.neritech.saas.empresa.service;

import com.neritech.saas.empresa.domain.PlanoAssinatura;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class StripeCatalogoService {
    @Value("${stripe.trial.price.id:}") private String plusMensal;
    @Value("${stripe.trial.product-id:}") private String plusProduto;
    @Value("${stripe.segundo-plano.price-id:}") private String segundoMensal;
    @Value("${stripe.segundo-plano.product-id:}") private String segundoProduto;
    @Value("${stripe.default.plan-id:}") private String planoPadraoId;
    @Value("${stripe.price.monthly-id:}") private String mensalPadrao;
    @Value("${stripe.price.yearly-id:}") private String anualPadrao;

    String preco(PlanoAssinatura plano, boolean anual) {
        String persistido = anual ? plano.getStripePrecoAnualId() : plano.getStripePrecoMensalId();
        if (persistido != null && !persistido.isBlank()) return persistido.trim();
        String configurado = "";
        if (!anual && Integer.valueOf(2).equals(plano.getNivel())) configurado = plusMensal;
        if (!anual && Integer.valueOf(1).equals(plano.getNivel())) configurado = segundoMensal;
        if (configurado.isBlank() && plano.getId() != null && plano.getId().toString().equals(planoPadraoId)) {
            configurado = anual ? anualPadrao : mensalPadrao;
        }
        return configurado.trim();
    }

    String produto(PlanoAssinatura plano) {
        if (Integer.valueOf(2).equals(plano.getNivel())) return plusProduto.trim();
        if (Integer.valueOf(1).equals(plano.getNivel())) return segundoProduto.trim();
        return "";
    }
}
