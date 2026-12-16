package com.glazid;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class GlazidBackendApplication {

	public static void main(String[] args) {
		SpringApplication.run(GlazidBackendApplication.class, args);
	}

}
