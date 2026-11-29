package com.neritech.saas.backoffice.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record BackofficeEmpresaResumo(
        long id,
        String nomeFantasia,
        String razaoSocial,
        String documento,
        String email,
        String telefone,
        String cidade,
        String estado,
        String plano,
        String statusOperacional,
        String statusAssinatura,
        boolean bloqueioAdministrativo,
        boolean acessoLiberado,
        LocalDate inicioAvaliacao,
        LocalDate fimAvaliacao,
        LocalDate proximaCobranca,
        long quantidadeUsuarios,
        LocalDateTime ultimoAcessoEm,
        LocalDateTime cadastradaEm
) {}
