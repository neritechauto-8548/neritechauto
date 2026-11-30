package com.neritech.saas;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.ConfigurableApplicationContext;

@SpringBootApplication
public class SaasApplication {
 
	private static final Logger log = LoggerFactory.getLogger(SaasApplication.class);

	public static void main(String[] args) {
		log.info("Starting SaasApplication with component scanning from: com.neritech.saas");
		ConfigurableApplicationContext context = SpringApplication.run(SaasApplication.class, args);
		if (java.util.Arrays.asList(args).contains("--neritech.flyway.migrate-only=true")) {
			context.close();
		}
	}

}
