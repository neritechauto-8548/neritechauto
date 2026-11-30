package com.neritech.saas.backoffice.security;

import com.neritech.saas.backoffice.service.BackofficeAuthService;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Lazy;
import org.springframework.jdbc.core.JdbcTemplate;

@Configuration
public class BackofficeSessionFilterConfiguration {
    @Bean
    BackofficeSessionFilter backofficeSessionFilter(BackofficeTokenService tokens,
            @Lazy BackofficeAuthService authService, JdbcTemplate jdbc) {
        return new BackofficeSessionFilter(tokens, authService, jdbc);
    }

    @Bean
    FilterRegistrationBean<BackofficeSessionFilter> backofficeSessionFilterServletRegistration(
            BackofficeSessionFilter filter) {
        FilterRegistrationBean<BackofficeSessionFilter> registration = new FilterRegistrationBean<>(filter);
        registration.setEnabled(false);
        return registration;
    }
}
