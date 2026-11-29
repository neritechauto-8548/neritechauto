package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.dto.BackofficePlanoResumo;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doReturn;

@ExtendWith(MockitoExtension.class)
class BackofficePlanosControllerTest {
    @InjectMocks BackofficePlanosController controller;
    @Mock JdbcTemplate banco;

    @Test
    void listaSomenteOsDadosPersistidosDePrecoLimitesEReferenciaStripe() {
        var plano = new BackofficePlanoResumo(2, "TOPADA_PLUS", "Topada Plus", "Plano de teste", true,
                new BigDecimal("189.90"), new BigDecimal("1899.00"), "BRL", "price_month", "price_year",
                2, 10, 5000, 10000, 1000, 20, 42);
        doReturn(List.of(plano)).when(banco).query(anyString(), any(RowMapper.class));

        var planos = controller.listar();

        assertThat(planos).containsExactly(plano);
        assertThat(planos.getFirst().stripePrecoAnualId()).isEqualTo("price_year");
        assertThat(planos.getFirst().oficinasAtivas()).isEqualTo(42);
    }
}
