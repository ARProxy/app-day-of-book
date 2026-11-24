package com.fold8.reading.common;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/** {@code @Scheduled} 작업을 켠다 (만료 세션 정리, 알림 발송). 서버 1대 전제라 분산 잠금은 없다. */
@Configuration(proxyBeanMethods = false)
@EnableScheduling
public class SchedulingConfiguration {

}
