package com.fold8.reading;

import org.springframework.boot.SpringApplication;

public class TestReadingServerApplication {

	public static void main(String[] args) {
		SpringApplication.from(ReadingServerApplication::main).with(TestcontainersConfiguration.class).run(args);
	}

}
