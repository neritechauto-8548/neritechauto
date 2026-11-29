package com.neritech.saas.empresa.service;

import com.neritech.saas.empresa.domain.Empresa;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.stripe.exception.StripeException;
import com.stripe.model.Customer;
import com.stripe.param.CustomerCreateParams;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class StripeClienteService {
    private final EmpresaRepository empresaRepository;
    private final StripeService stripe;

    @Transactional
    public Customer obterOuCriar(Long empresaId) throws StripeException {
        Empresa empresa = empresaRepository.bloquearCadastro(empresaId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Oficina não encontrada."));
        if (empresa.getStripeCustomerId() != null && !empresa.getStripeCustomerId().isBlank()) {
            return Customer.retrieve(empresa.getStripeCustomerId(), stripe.requestOptions(null));
        }
        if (!stripe.isConfigured()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Integração de cobrança indisponível.");
        }

        CustomerCreateParams.Builder params = CustomerCreateParams.builder()
                .putMetadata("empresa_ref", empresa.getChaveStripeRef().toString());
        if (empresa.getEmail() != null && !empresa.getEmail().isBlank()) params.setEmail(empresa.getEmail());
        String telefone = empresa.getTelefone();
        if (telefone != null && !telefone.isBlank()) {
            params.setPhone(telefone.matches("\\d{10,11}") ? "+55" + telefone : telefone);
        }
        String nome = empresa.getNomeFantasia() == null ? empresa.getRazaoSocial() : empresa.getNomeFantasia();
        if (nome != null && !nome.isBlank()) params.setName(nome);

        Customer customer = Customer.create(params.build(),
                stripe.requestOptions("neritech-customer-" + empresa.getChaveStripeRef()));
        empresa.setStripeCustomerId(customer.getId());
        empresaRepository.save(empresa);
        return customer;
    }
}
