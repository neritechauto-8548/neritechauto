package com.neritech.saas.config;

import org.flywaydb.core.Flyway;
import org.springframework.boot.autoconfigure.flyway.FlywayMigrationStrategy;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;

/** Keeps shared DEV migrations explicit while validating the history on every application start. */
@Configuration
@Profile("dev")
public class DevFlywayMigrationStrategy {
    @Bean
    FlywayMigrationStrategy devFlywayMigrationStrategy(Environment environment) {
        boolean migrationRequested = environment.getProperty(
                "neritech.flyway.migrate-enabled", Boolean.class, false);
        return flyway -> {
            flyway.validate();
            if (migrationRequested) {
                flyway.migrate();
                return;
            }
            int pending = flyway.info().pending().length;
            if (pending > 0) {
                throw new IllegalStateException(
                        "Há migrations Flyway pendentes no DEV compartilhado. Faça backup e execute scripts/dev/migrate.sh --confirm-dev.");
            }
        };
    }
}
