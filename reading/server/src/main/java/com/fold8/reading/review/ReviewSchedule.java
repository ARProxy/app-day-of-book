package com.fold8.reading.review;

import com.fold8.reading.common.KoreaTime;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;

/**
 * 간격 반복 계산 (backend-design.md 7.1절). 외부 상태가 없어 단위 테스트가 쉽다.
 * <p>
 * 단계 s의 글귀는 {@code intervalDays(s)} 뒤에 돌아온다: 0 → 1일(저장 때), 1 → 3일, 2 → 7일, 3 → 21일, 4 → 60일(반복).
 * 곱씹기를 마치면 {@code nextStage}로 올라가고 그 단계의 간격만큼 뒤에 다시 돌아온다.
 */
@Component
public class ReviewSchedule {

	private final ReviewProperties properties;

	private final Clock clock;

	public ReviewSchedule(ReviewProperties properties, Clock clock) {
		this.properties = properties;
		this.clock = clock;
	}

	/** 마지막 단계 번호. 기본 설정에서 4. */
	public int maxStage() {
		return properties.intervalDays().size();
	}

	public Instant now() {
		return clock.instant();
	}

	/** 한국 기준 오늘. 자정(KST 0시 = UTC 15시) 경계는 이 값으로만 판정한다. */
	public LocalDate today() {
		return KoreaTime.today(clock);
	}

	/** 단계 {@code stage}의 글귀가 다음에 돌아오는 간격(일). 범위 밖 단계는 데이터 오류라 바로 거부한다. */
	public int intervalDays(int stage) {
		requireValidStage(stage);
		if (stage < maxStage()) {
			return properties.intervalDays().get(stage);
		}
		return properties.repeatIntervalDays();
	}

	/** 곱씹기를 마친 뒤의 단계. 마지막 단계에서는 더 올라가지 않는다. */
	public int nextStage(int stage) {
		requireValidStage(stage);
		return Math.min(stage + 1, maxStage());
	}

	/** 단계 {@code stage}가 된 글귀가 {@code today} 기준으로 다음에 돌아오는 날. */
	public LocalDate nextReviewDate(int stage, LocalDate today) {
		return today.plusDays(intervalDays(stage));
	}

	/** review_stage는 DB가 아니라 여기서 0~{@link #maxStage()} 범위를 검사한다 (D-I1 후속 메모). */
	public void requireValidStage(int stage) {
		if (stage < 0 || stage > maxStage()) {
			throw new IllegalArgumentException("review_stage는 0~" + maxStage() + " 사이여야 합니다: " + stage);
		}
	}

}
