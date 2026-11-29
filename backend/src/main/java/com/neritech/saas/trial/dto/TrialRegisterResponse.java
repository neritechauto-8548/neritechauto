package com.neritech.saas.trial.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TrialRegisterResponse {
    private boolean success;
    private String message;
    private String email;
    private java.util.UUID pendingId;
    private boolean emailVerificado;
    private boolean celularVerificado;
}
