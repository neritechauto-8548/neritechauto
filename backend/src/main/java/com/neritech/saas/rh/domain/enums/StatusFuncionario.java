package com.neritech.saas.rh.domain.enums;


public enum StatusFuncionario {
    ATIVO, INATIVO, AFASTADO, DEMITIDO, APOSENTADO;

    public boolean bloqueiaAcessoSistema() {
        return this == INATIVO || this == DEMITIDO || this == APOSENTADO;
    }
}
