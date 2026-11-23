package com.fold8.reading;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class ReadingServerApplication {

	public static void main(String[] args) {
		SpringApplication.run(ReadingServerApplication.class, args);
	}

}
