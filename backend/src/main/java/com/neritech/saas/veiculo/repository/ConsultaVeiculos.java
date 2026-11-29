package com.neritech.saas.veiculo.repository;

import com.neritech.saas.veiculo.domain.Veiculo;
import com.neritech.saas.veiculo.dto.FiltroVeiculos;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.From;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.Locale;

public final class ConsultaVeiculos {
    private ConsultaVeiculos() {}

    public static Specification<Veiculo> porEmpresa(Long empresa, FiltroVeiculos filtro, String ordem) {
        return (veiculo, query, cb) -> {
            var restricoes = new ArrayList<Predicate>();
            restricoes.add(cb.equal(veiculo.get("empresaId"), empresa));
            if (filtro.clienteId() != null) restricoes.add(cb.equal(veiculo.get("cliente").get("id"), filtro.clienteId()));
            if (filtro.situacao() != null) restricoes.add(cb.equal(veiculo.get("status"), filtro.situacao()));

            var cliente = veiculo.join("cliente", JoinType.LEFT);
            var marca = cb.coalesce(veiculo.join("marca", JoinType.LEFT).<String>get("nome"), veiculo.<String>get("marcaInformada"));
            var modelo = cb.coalesce(veiculo.join("modelo", JoinType.LEFT).<String>get("nome"), veiculo.<String>get("modeloInformado"));
            if (query.getResultType() == Veiculo.class) {
                var porId = cb.desc(veiculo.get("id"));
                var porNome = cb.coalesce(cb.nullif(cliente.<String>get("nomeCompleto"), ""),
                        cb.coalesce(cb.nullif(cliente.<String>get("nomeFantasia"), ""), cliente.<String>get("razaoSocial")));
                switch (ordem) {
                    case "placa" -> query.orderBy(cb.asc(cb.lower(veiculo.get("placa"))), porId);
                    case "marca" -> query.orderBy(cb.asc(cb.lower(marca)), porId);
                    case "modelo" -> query.orderBy(cb.asc(cb.lower(modelo)), porId);
                    case "cliente" -> query.orderBy(cb.asc(cb.lower(porNome)), porId);
                    default -> query.orderBy(porId);
                }
            }
            if (preenchido(filtro.cliente())) restricoes.add(porNome(cb, cliente, filtro.cliente()));
            if (preenchido(filtro.marca())) restricoes.add(contem(cb, marca, filtro.marca()));
            if (preenchido(filtro.modelo())) restricoes.add(contem(cb, modelo, filtro.modelo()));
            if (preenchido(filtro.placa())) restricoes.add(contem(cb, veiculo.get("placa"), placa(filtro.placa())));
            if (preenchido(filtro.busca())) {
                String busca = filtro.busca();
                restricoes.add(cb.or(
                        contem(cb, veiculo.get("placa"), placa(busca)),
                        contem(cb, veiculo.get("chassi"), busca),
                        contem(cb, marca, busca),
                        contem(cb, modelo, busca),
                        porNome(cb, cliente, busca)
                ));
            }
            return cb.and(restricoes.toArray(Predicate[]::new));
        };
    }

    private static Predicate porNome(CriteriaBuilder cb, From<?, ?> cliente, String termo) {
        return cb.or(contem(cb, cliente.get("nomeCompleto"), termo),
                contem(cb, cliente.get("razaoSocial"), termo),
                contem(cb, cliente.get("nomeFantasia"), termo));
    }

    private static Predicate contem(CriteriaBuilder cb, Expression<String> campo, String termo) {
        String literal = termo.strip().toLowerCase(Locale.ROOT)
                .replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
        return literal.isEmpty() ? cb.disjunction() : cb.like(cb.lower(campo), "%" + literal + "%", '\\');
    }

    private static String placa(String termo) {
        return termo.replaceAll("[\\s-]", "");
    }

    private static boolean preenchido(String valor) {
        return valor != null && !valor.isBlank();
    }
}
