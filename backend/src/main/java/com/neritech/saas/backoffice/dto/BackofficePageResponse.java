package com.neritech.saas.backoffice.dto;

import java.util.List;

public record BackofficePageResponse<T>(List<T> itens, int pagina, int tamanho, long totalItens, int totalPaginas) {}
