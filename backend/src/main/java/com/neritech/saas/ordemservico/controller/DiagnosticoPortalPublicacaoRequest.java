package com.neritech.saas.ordemservico.controller;

import jakarta.validation.constraints.NotNull;

public record DiagnosticoPortalPublicacaoRequest(@NotNull Boolean publicado) {}
