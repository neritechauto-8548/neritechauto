package com.neritech.saas.empresa.service;

import com.neritech.saas.empresa.domain.PlanoAssinatura;
import com.neritech.saas.empresa.dto.PlanoAssinaturaResponse;
import com.neritech.saas.empresa.mapper.PlanoAssinaturaMapper;
import com.neritech.saas.empresa.repository.PlanoAssinaturaRepository;
import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class PlanoAssinaturaPublicTest {
    @Test
    void ofertaPublicaListaSomenteValoresMensaisDosDoisPlanosComerciais() {
        PlanoAssinaturaRepository repository = mock(PlanoAssinaturaRepository.class);
        PlanoAssinaturaMapper mapper = Mappers.getMapper(PlanoAssinaturaMapper.class);
        PlanoAssinaturaService service = new PlanoAssinaturaService(repository, mapper);
        PlanoAssinatura pro = plano("NeriTech Pro", 1, "79.90", "799.00");
        PlanoAssinatura ultra = plano("NeriTech Ultra", 2, "230.00", "2300.00");
        PlanoAssinatura admin = plano("NeriTech Admin", 3, "0.00", "0.00");
        when(repository.findByAtivoTrue()).thenReturn(List.of(admin, ultra, pro));

        var ofertas = service.findPublicPlans();

        assertThat(ofertas).extracting(PlanoAssinaturaResponse::nome).containsExactly("NeriTech Pro", "NeriTech Ultra");
        assertThat(ofertas).extracting(PlanoAssinaturaResponse::precoMensal).containsExactly(pro.getPrecoMensal(), ultra.getPrecoMensal());
        assertThat(ofertas).allMatch(oferta -> oferta.precoAnual() == null);
    }

    private PlanoAssinatura plano(String nome, int nivel, String mensal, String anual) {
        PlanoAssinatura plano = new PlanoAssinatura();
        plano.setNome(nome);
        plano.setNivel(nivel);
        plano.setPrecoMensal(new BigDecimal(mensal));
        plano.setPrecoAnual(new BigDecimal(anual));
        return plano;
    }
}
