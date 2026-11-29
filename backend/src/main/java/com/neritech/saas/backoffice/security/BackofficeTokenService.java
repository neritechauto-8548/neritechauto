package com.neritech.saas.backoffice.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.UUID;

@Service
public class BackofficeTokenService {
    private final String segredoBase64;
    private final Duration duracao;

    public BackofficeTokenService(
            @Value("${neritech.backoffice.jwt-secret:}") String segredoBase64,
            @Value("${neritech.backoffice.sessao-duracao:PT30M}") Duration duracao) {
        this.segredoBase64 = segredoBase64;
        this.duracao = duracao;
    }

    public Duration duracao() { return duracao; }

    public String emitir(long administradorId, String email, UUID sessaoId) {
        Instant agora = Instant.now();
        return Jwts.builder()
                .setSubject(email)
                .claim("tipo", "BACKOFFICE")
                .claim("administradorId", administradorId)
                .claim("sessaoId", sessaoId.toString())
                .setIssuedAt(Date.from(agora))
                .setExpiration(Date.from(agora.plus(duracao)))
                .signWith(chave(), SignatureAlgorithm.HS256)
                .compact();
    }

    public Claims validar(String token) {
        Claims claims = Jwts.parserBuilder().setSigningKey(chave()).build().parseClaimsJws(token).getBody();
        if (!"BACKOFFICE".equals(claims.get("tipo", String.class))) {
            throw new IllegalArgumentException("Token não pertence ao Backoffice");
        }
        return claims;
    }

    public String hashToken(String token) {
        try {
            return java.util.HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 indisponível", e);
        }
    }

    private SecretKey chave() {
        try {
            byte[] bytes = Base64.getDecoder().decode(segredoBase64 == null ? "" : segredoBase64.trim());
            if (bytes.length < 32) throw new IllegalArgumentException();
            return Keys.hmacShaKeyFor(bytes);
        } catch (RuntimeException e) {
            throw new IllegalStateException("BACKOFFICE_JWT_SECRET deve conter ao menos 32 bytes em Base64");
        }
    }
}
