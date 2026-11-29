package com.neritech.saas.backoffice.security;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.util.Base64;
import java.util.Date;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class BackofficeTokenServiceTest {
    private final byte[] segredo = new byte[32];

    @Test
    void tokenAdministrativoUsaFinalidadeEIdentidadeProprias() {
        String base64 = Base64.getEncoder().encodeToString(segredo);
        BackofficeTokenService service = new BackofficeTokenService(base64, Duration.ofMinutes(30));
        UUID sessao = UUID.randomUUID();

        var claims = service.validar(service.emitir(42L, "admin@neritech.test", sessao));

        assertEquals("BACKOFFICE", claims.get("tipo", String.class));
        assertEquals(42, ((Number) claims.get("administradorId")).longValue());
        assertEquals(sessao.toString(), claims.get("sessaoId", String.class));
    }

    @Test
    void tokenSaaSNaoEValidoNaSessaoAdministrativa() {
        String base64 = Base64.getEncoder().encodeToString(segredo);
        BackofficeTokenService service = new BackofficeTokenService(base64, Duration.ofMinutes(30));
        String tokenSaaS = Jwts.builder().setSubject("oficina@neritech.test")
                .claim("empresaId", 7L).setIssuedAt(new Date()).setExpiration(new Date(System.currentTimeMillis() + 30_000))
                .signWith(Keys.hmacShaKeyFor(segredo), SignatureAlgorithm.HS256).compact();

        assertThrows(RuntimeException.class, () -> service.validar(tokenSaaS));
    }
}
