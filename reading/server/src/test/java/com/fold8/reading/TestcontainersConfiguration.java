package com.fold8.reading;

import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.testcontainers.mysql.MySQLContainer;
import org.testcontainers.utility.DockerImageName;

@TestConfiguration(proxyBeanMethods = false)
public class TestcontainersConfiguration {

	// 하네스는 harness/bin/server-gradle.sh가 MySQL 컨테이너를 따로 띄우고 SPRING_DATASOURCE_URL로 넘긴다.
	// 그 값이 없을 때(CI 등)만 Testcontainers로 MySQL을 띄운다.
	@Bean
	@ServiceConnection
	@ConditionalOnExpression("'${spring.datasource.url:}'.isEmpty()")
	MySQLContainer mysqlContainer() {
		return new MySQLContainer(DockerImageName.parse("mysql:9.7"));
	}

}
