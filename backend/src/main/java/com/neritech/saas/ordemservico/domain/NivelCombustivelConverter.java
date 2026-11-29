package com.neritech.saas.ordemservico.domain;

import com.neritech.saas.ordemservico.domain.enums.NivelCombustivel;
import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

@Converter
public class NivelCombustivelConverter implements AttributeConverter<NivelCombustivel, String> {
    @Override
    public String convertToDatabaseColumn(NivelCombustivel nivel) {
        if (nivel == null) return null;
        return switch (nivel) {
            case UM_QUARTO -> "1/4";
            case MEIO -> "1/2";
            case TRES_QUARTOS -> "3/4";
            default -> nivel.name();
        };
    }

    @Override
    public NivelCombustivel convertToEntityAttribute(String nivel) {
        if (nivel == null) return null;
        return switch (nivel) {
            case "1/4" -> NivelCombustivel.UM_QUARTO;
            case "1/2" -> NivelCombustivel.MEIO;
            case "3/4" -> NivelCombustivel.TRES_QUARTOS;
            default -> NivelCombustivel.valueOf(nivel);
        };
    }
}
