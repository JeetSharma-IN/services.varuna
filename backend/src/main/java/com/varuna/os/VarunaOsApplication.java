package com.varuna.os;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class VarunaOsApplication {
    public static void main(String[] args) {
        SpringApplication.run(VarunaOsApplication.class, args);
    }
}
