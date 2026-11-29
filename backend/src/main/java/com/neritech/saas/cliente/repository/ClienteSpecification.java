package com.neritech.saas.cliente.repository;

import com.neritech.saas.cliente.domain.Cliente;
import com.neritech.saas.cliente.domain.enums.StatusCliente;
import com.neritech.saas.cliente.domain.enums.TipoCliente;
import org.springframework.data.jpa.domain.Specification;

import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.time.LocalDate;
import com.neritech.saas.common.tenancy.TenantContext;

public class ClienteSpecification {

    public static Specification<Cliente> buildSpecification(String busca, String nomeCompleto, String razaoSocial, String cpf, String cnpj, TipoCliente tipoCliente, StatusCliente status, LocalDate dataInicio, LocalDate dataFim,
            String nomeFantasia, String contato, com.neritech.saas.rh.domain.enums.Sexo sexo, String placa) {
        return (root, query, criteriaBuilder) -> {
            List<Predicate> predicates = new ArrayList<>();

            // Enforce Multi-tenant isolation
            predicates.add(criteriaBuilder.equal(root.get("empresaId"), TenantContext.getCurrentTenant()));

            if (busca != null && !busca.isBlank()) {
                String term = "%" + busca.trim().toLowerCase(Locale.ROOT) + "%";
                String termDoc = normalizarDocumento(busca);

                List<Predicate> searchPredicates = new ArrayList<>();
                searchPredicates.add(criteriaBuilder.like(criteriaBuilder.lower(root.get("nomeCompleto")), term));
                searchPredicates.add(criteriaBuilder.like(criteriaBuilder.lower(root.get("razaoSocial")), term));
                searchPredicates.add(criteriaBuilder.like(criteriaBuilder.lower(root.get("nomeFantasia")), term));
                searchPredicates.add(criteriaBuilder.like(criteriaBuilder.lower(root.get("email")), term));

                if (!termDoc.isBlank()) {
                    searchPredicates.add(criteriaBuilder.equal(documentoSemMascara(criteriaBuilder, root.get("cpf")), termDoc));
                    searchPredicates.add(criteriaBuilder.equal(documentoSemMascara(criteriaBuilder, root.get("cnpj")), termDoc));
                }

                predicates.add(criteriaBuilder.or(searchPredicates.toArray(new Predicate[0])));
            }
            if (nomeCompleto != null && !nomeCompleto.isBlank()) {
                String term = "%" + nomeCompleto.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(criteriaBuilder.or(
                        criteriaBuilder.like(criteriaBuilder.lower(root.get("nomeCompleto")), term),
                        criteriaBuilder.like(criteriaBuilder.lower(root.get("razaoSocial")), term),
                        criteriaBuilder.like(criteriaBuilder.lower(root.get("nomeFantasia")), term)
                ));
            }
            if (razaoSocial != null && !razaoSocial.isBlank()) {
                predicates.add(criteriaBuilder.like(criteriaBuilder.lower(root.get("razaoSocial")),
                        "%" + razaoSocial.trim().toLowerCase(Locale.ROOT) + "%"));
            }
            if (cpf != null && !cpf.isBlank()) {
                String documento = normalizarDocumento(cpf);
                predicates.add(criteriaBuilder.or(
                        criteriaBuilder.equal(documentoSemMascara(criteriaBuilder, root.get("cpf")), documento),
                        criteriaBuilder.equal(documentoSemMascara(criteriaBuilder, root.get("cnpj")), documento)
                ));
            }
            if (cnpj != null && !cnpj.isBlank()) {
                predicates.add(criteriaBuilder.equal(documentoSemMascara(criteriaBuilder, root.get("cnpj")),
                        normalizarDocumento(cnpj)));
            }

            // Filtros avançados independentes com isolamento da empresa em subconsultas.
            if (nomeFantasia != null && !nomeFantasia.isBlank()) {
                predicates.add(criteriaBuilder.like(criteriaBuilder.lower(root.get("nomeFantasia")),
                    "%" + nomeFantasia.trim().toLowerCase(java.util.Locale.ROOT) + "%"));
            }
            if (sexo != null) {
                predicates.add(criteriaBuilder.equal(root.get("sexo"), sexo));
            }
            if (contato != null && !contato.isBlank()) {
                var contactQuery = query.subquery(Long.class);
                var contact = contactQuery.from(com.neritech.saas.cliente.domain.ContatoCliente.class);
                String term = "%" + contato.trim().toLowerCase(java.util.Locale.ROOT) + "%";
                contactQuery.select(contact.get("cliente").get("id")).where(
                    criteriaBuilder.equal(contact.get("empresaId"), TenantContext.getCurrentTenant()),
                    criteriaBuilder.equal(contact.get("cliente").get("id"), root.get("id")),
                    criteriaBuilder.or(
                        criteriaBuilder.like(criteriaBuilder.lower(contact.get("contato")), term),
                        criteriaBuilder.like(criteriaBuilder.lower(contact.get("nome")), term)));
                predicates.add(criteriaBuilder.exists(contactQuery));
            }
            if (placa != null && !placa.isBlank()) {
                var plateQuery = query.subquery(Long.class);
                var vehicle = plateQuery.from(com.neritech.saas.veiculo.domain.Veiculo.class);
                String plate = "%" + placa.trim().toLowerCase(java.util.Locale.ROOT) + "%";
                plateQuery.select(vehicle.get("cliente").get("id")).where(
                    criteriaBuilder.equal(vehicle.get("empresaId"), TenantContext.getCurrentTenant()),
                    criteriaBuilder.equal(vehicle.get("cliente").get("id"), root.get("id")),
                    criteriaBuilder.like(criteriaBuilder.lower(vehicle.get("placa")), plate));
                predicates.add(criteriaBuilder.exists(plateQuery));
            }

            if (tipoCliente != null) {
                predicates.add(criteriaBuilder.equal(root.get("tipoCliente"), tipoCliente));
            }

            if (status != null) {
                predicates.add(criteriaBuilder.equal(root.get("status"), status));
            }

            if (dataInicio != null) {
                predicates.add(criteriaBuilder.greaterThanOrEqualTo(root.get("dataCadastro"), dataInicio.atStartOfDay()));
            }
            if (dataFim != null) {
                predicates.add(criteriaBuilder.lessThan(root.get("dataCadastro"), dataFim.plusDays(1).atStartOfDay()));
            }

            return criteriaBuilder.and(predicates.toArray(new Predicate[0]));
        };
    }

    public static String normalizarDocumento(String documento) {
        return documento.replaceAll("[^a-zA-Z0-9]", "").toUpperCase(Locale.ROOT);
    }

    public static Specification<Cliente> documentoDeOutroCliente(String documento, boolean juridica, Long id) {
        return (cliente, consulta, criterios) -> {
            Predicate mesmoDocumento = criterios.and(
                    criterios.equal(cliente.get("empresaId"), TenantContext.getCurrentTenant()),
                    criterios.equal(documentoSemMascara(criterios, cliente.get(juridica ? "cnpj" : "cpf")), documento));
            return id == null ? mesmoDocumento : criterios.and(mesmoDocumento, criterios.notEqual(cliente.get("id"), id));
        };
    }

    private static Expression<String> documentoSemMascara(CriteriaBuilder criterios, Expression<String> coluna) {
        return criterios.upper(criterios.function("regexp_replace", String.class, coluna,
                criterios.literal("[^a-zA-Z0-9]"), criterios.literal(""), criterios.literal("g")));
    }

    /** API de filtros anterior, mantida para compatibilidade. */
    public static Specification<Cliente> buildSpecification(String busca, String nomeCompleto, String razaoSocial,
        String cpf, String cnpj, TipoCliente tipoCliente, StatusCliente status, LocalDate dataInicio, LocalDate dataFim) {
        return buildSpecification(busca, nomeCompleto, razaoSocial, cpf, cnpj, tipoCliente, status, dataInicio, dataFim,
                null, null, null, null);
    }
}
