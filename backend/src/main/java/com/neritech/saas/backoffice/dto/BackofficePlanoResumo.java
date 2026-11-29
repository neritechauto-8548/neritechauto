package com.neritech.saas.backoffice.dto;

import java.math.BigDecimal;

public record BackofficePlanoResumo(long id, String codigo, String nome, String descricao, boolean ativo,
                                    BigDecimal precoMensal, BigDecimal precoAnual, String moeda,
                                    String stripePrecoMensalId, String stripePrecoAnualId,
                                    Integer limiteUnidades, Integer maxUsuarios, Integer maxClientes,
                                    Integer maxVeiculos, Integer maxOsMes, Integer storageGb,
                                    long oficinasAtivas) {}
