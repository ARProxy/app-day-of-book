package com.fold8.reading.user;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

/** {@code app.session.*}. ttl 기본 30일 (backend-design.md 3절). */
@ConfigurationProperties(prefix = "app.session")
public record SessionProperties(Duration ttl) {

	public SessionProperties {
		if (ttl == null) {
			ttl = Duration.ofDays(30);
		}
	}

}
