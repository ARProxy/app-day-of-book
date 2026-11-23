package com.fold8.reading.review;

import com.fold8.reading.common.KoreaTime;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** 간격 반복 계산 단위 테스트. Spring 없이 돈다. */
class ReviewScheduleTests {

	private static ReviewSchedule schedule(Instant now) {
		return new ReviewSchedule(new ReviewProperties(null, 0), Clock.fixed(now, ZoneOffset.UTC));
	}

	@Test
	void 기본_간격은_1_3_7_21일이고_마지막_단계_4는_60일마다() {
		ReviewSchedule s = schedule(Instant.parse("2026-11-24T03:00:00Z"));

		assertThat(s.maxStage()).isEqualTo(4);
		assertThat(s.intervalDays(0)).isEqualTo(1);
		assertThat(s.intervalDays(1)).isEqualTo(3);
		assertThat(s.intervalDays(2)).isEqualTo(7);
		assertThat(s.intervalDays(3)).isEqualTo(21);
		assertThat(s.intervalDays(4)).isEqualTo(60);
	}

	@Test
	void 곱씹기를_마치면_단계가_하나_오르고_그_단계의_간격_뒤에_돌아온다() {
		ReviewSchedule s = schedule(Instant.parse("2026-11-24T03:00:00Z"));
		LocalDate today = LocalDate.of(2026, 11, 24);

		// 막 저장(0) → 하루 뒤 돌아옴 → 곱씹기 → 1단계, 3일 뒤
		assertThat(s.nextStage(0)).isEqualTo(1);
		assertThat(s.nextReviewDate(s.nextStage(0), today)).isEqualTo(LocalDate.of(2026, 11, 27));
		assertThat(s.nextReviewDate(s.nextStage(1), today)).isEqualTo(LocalDate.of(2026, 12, 1));
		assertThat(s.nextReviewDate(s.nextStage(2), today)).isEqualTo(LocalDate.of(2026, 12, 15));
		// 3단계에서 마치면 4단계, 60일 뒤
		assertThat(s.nextStage(3)).isEqualTo(4);
		assertThat(s.nextReviewDate(4, today)).isEqualTo(LocalDate.of(2027, 1, 23));
	}

	@Test
	void 마지막_단계에서는_더_올라가지_않고_반복한다() {
		ReviewSchedule s = schedule(Instant.parse("2026-11-24T03:00:00Z"));

		assertThat(s.nextStage(4)).isEqualTo(4);
		assertThat(s.nextReviewDate(s.nextStage(4), LocalDate.of(2026, 11, 24))).isEqualTo(LocalDate.of(2027, 1, 23));
	}

	@Test
	void review_stage_0_4_범위_밖은_거부한다() {
		ReviewSchedule s = schedule(Instant.parse("2026-11-24T03:00:00Z"));

		assertThatThrownBy(() -> s.intervalDays(-1)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> s.intervalDays(5)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> s.nextStage(-1)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> s.nextStage(5)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> s.requireValidStage(5)).isInstanceOf(IllegalArgumentException.class);
	}

	@Test
	void 오늘은_한국_날짜다_UTC_15시가_자정_경계() {
		// 2026-11-23 23:59:59 KST = 14:59:59Z → 아직 23일
		assertThat(schedule(Instant.parse("2026-11-23T14:59:59Z")).today()).isEqualTo(LocalDate.of(2026, 11, 23));
		// 2026-11-24 00:00:00 KST = 15:00:00Z → 24일 (UTC 날짜는 아직 23일)
		assertThat(schedule(Instant.parse("2026-11-23T15:00:00Z")).today()).isEqualTo(LocalDate.of(2026, 11, 24));
		// 한국 아침 8시 = 전날 23:00Z
		assertThat(schedule(Instant.parse("2026-11-23T23:00:00Z")).today()).isEqualTo(LocalDate.of(2026, 11, 24));
	}

	@Test
	void 자정_경계에서_다음_돌아올_날도_한국_날짜_기준이다() {
		// 한국 11월 24일 0시 0분(= 23일 15:00Z)에 0단계 글귀를 곱씹으면 1단계, 11월 27일에 돌아온다 (UTC 기준이면 26일이 됐을 것)
		ReviewSchedule s = schedule(Instant.parse("2026-11-23T15:00:00Z"));

		assertThat(s.nextReviewDate(s.nextStage(0), s.today())).isEqualTo(LocalDate.of(2026, 11, 27));
		assertThat(KoreaTime.startOfDay(s.today())).isEqualTo(Instant.parse("2026-11-23T15:00:00Z"));
	}

	@Test
	void 설정으로_간격과_단계_수를_바꿀_수_있다() {
		ReviewSchedule s = new ReviewSchedule(new ReviewProperties(List.of(2, 5), 30),
				Clock.fixed(Instant.parse("2026-11-24T03:00:00Z"), ZoneOffset.UTC));

		assertThat(s.maxStage()).isEqualTo(2);
		assertThat(s.intervalDays(0)).isEqualTo(2);
		assertThat(s.intervalDays(1)).isEqualTo(5);
		assertThat(s.intervalDays(2)).isEqualTo(30);
		assertThat(s.nextStage(2)).isEqualTo(2);
		assertThatThrownBy(() -> s.intervalDays(3)).isInstanceOf(IllegalArgumentException.class);
	}

	@Test
	void 간격_설정에_0이나_음수는_거부한다() {
		assertThatThrownBy(() -> new ReviewProperties(List.of(1, 0, 7), 60)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new ReviewProperties(List.of(-1), 60)).isInstanceOf(IllegalArgumentException.class);
	}

}
