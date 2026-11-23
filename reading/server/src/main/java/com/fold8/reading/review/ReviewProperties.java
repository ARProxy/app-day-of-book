package com.fold8.reading.review;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

/**
 * {@code app.review.*} 간격 반복 설정 (backend-design.md 7.1절).
 * <ul>
 * <li>{@code interval-days}: 단계 0, 1, 2, 3의 글귀가 다음에 돌아오는 간격. 기본 1,3,7,21 (기획 v0.2)</li>
 * <li>{@code repeat-interval-days}: 마지막 단계(기본 4)에서 반복 간격. 기본 60 (가설, 대표 미확정이라 설정값으로 둔다)</li>
 * </ul>
 * 마지막 단계 번호 = {@code interval-days.size()} (기본 4). 글귀는 단계 0(막 저장)에서 시작해 곱씹기마다 1씩 올라가고 마지막 단계에서 멈춘다.
 */
@ConfigurationProperties(prefix = "app.review")
public record ReviewProperties(List<Integer> intervalDays, int repeatIntervalDays) {

	public ReviewProperties {
		if (intervalDays == null || intervalDays.isEmpty()) {
			intervalDays = List.of(1, 3, 7, 21);
		}
		if (repeatIntervalDays <= 0) {
			repeatIntervalDays = 60;
		}
		for (Integer days : intervalDays) {
			if (days == null || days <= 0) {
				throw new IllegalArgumentException("app.review.interval-days는 1 이상의 날 수여야 합니다: " + intervalDays);
			}
		}
		intervalDays = List.copyOf(intervalDays);
	}

}
