package com.neritech.saas.portalCliente.auth;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
public class PortalPasswordConfiguration {

    @Bean("portalPasswordEncoder")
    PasswordEncoder portalPasswordEncoder() {
        return new Argon2PasswordEncoder(16, 32, 1, 65_536, 3);
    }
}
