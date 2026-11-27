package com.fold8.reading.capture;

import com.fold8.reading.capture.OcrClient.OcrImage;
import com.fold8.reading.capture.OcrClient.OcrLine;
import com.fold8.reading.capture.OcrClient.OcrResult;
import com.fold8.reading.capture.detect.MarkType;
import com.fold8.reading.capture.detect.MarkedWord;
import com.fold8.reading.capture.detect.PixelRect;
import com.fold8.reading.capture.detect.WordBox;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** 구간 묶기와 가짜 OCR 배치. Spring 없이 돈다. */
class CaptureTextTests {

	private static WordBox w(String text, int x, int y) {
		return new WordBox(text, new PixelRect(x, y, text.length() * 10, 20));
	}

	private static MarkedWord m(int index, WordBox word, MarkType... marks) {
		return new MarkedWord(index, word, Set.of(marks));
	}

	private final List<OcrLine> lines = List.of(
			new OcrLine(List.of(w("내를", 0, 0), w("건너서", 50, 0), w("숲으로", 120, 0))),
			new OcrLine(List.of(w("고개를", 0, 40), w("넘어서", 70, 40), w("마을로", 140, 40))));

	@Test
	void 전체_글은_줄은_개행_단어는_공백으로_잇고_표시가_없으면_구간이_없다() {
		CaptureText.Built built = CaptureText.build(lines, List.of());

		assertThat(built.text()).isEqualTo("내를 건너서 숲으로\n고개를 넘어서 마을로");
		assertThat(built.spans()).isEmpty();
	}

	@Test
	void 이어진_표시_단어는_줄을_넘어도_한_구간_떨어진_단어는_다른_구간_표시는_합집합() {
		List<WordBox> words = new OcrResult(lines).words();
		List<MarkedWord> marked = List.of(
				m(0, words.get(0), MarkType.UNDERLINE),
				m(2, words.get(2), MarkType.HIGHLIGHT),
				m(3, words.get(3), MarkType.HIGHLIGHT, MarkType.UNDERLINE),
				m(5, words.get(5), MarkType.HIGHLIGHT));

		CaptureText.Built built = CaptureText.build(lines, marked);
		String text = built.text();

		assertThat(built.spans()).hasSize(3);
		CaptureResponse.Span a = built.spans().get(0);
		assertThat(a.text()).isEqualTo("내를");
		assertThat(a.firstWordIndex()).isZero();
		assertThat(a.lastWordIndex()).isZero();
		assertThat(a.marks()).containsExactly(MarkType.UNDERLINE);

		CaptureResponse.Span b = built.spans().get(1);
		assertThat(b.text()).isEqualTo("숲으로\n고개를");
		assertThat(text.substring(b.start(), b.end())).isEqualTo(b.text());
		assertThat(b.firstWordIndex()).isEqualTo(2);
		assertThat(b.lastWordIndex()).isEqualTo(3);
		assertThat(b.marks()).containsExactlyInAnyOrder(MarkType.HIGHLIGHT, MarkType.UNDERLINE);

		CaptureResponse.Span c = built.spans().get(2);
		assertThat(c.text()).isEqualTo("마을로");
		assertThat(c.end()).isEqualTo(text.length());
	}

	@Test
	void 빈_OCR_결과는_빈_글() {
		CaptureText.Built built = CaptureText.build(List.of(), List.of());

		assertThat(built.text()).isEmpty();
		assertThat(built.spans()).isEmpty();
		assertThatThrownBy(() -> new OcrLine(List.of())).isInstanceOf(IllegalArgumentException.class);
	}

	@Test
	void 가짜_OCR은_이미지_안에_읽는_순서로_단어_상자를_놓는다() {
		FakeOcrClient fake = new FakeOcrClient();

		OcrResult result = fake.recognize(new OcrImage(new byte[] { 1 }, "image/png", 1200, 1600));
		List<WordBox> words = result.words();

		assertThat(fake.provider()).isEqualTo("fake");
		assertThat(result.lines()).hasSize(FakeOcrClient.LINES.size());
		assertThat(CaptureText.build(result.lines(), List.of()).text()).isEqualTo(String.join("\n", FakeOcrClient.LINES));
		for (WordBox word : words) {
			assertThat(word.rect().x()).isGreaterThanOrEqualTo(0);
			assertThat(word.rect().right()).isLessThanOrEqualTo(1200);
			assertThat(word.rect().bottom()).isLessThanOrEqualTo(1600);
		}
		for (int i = 1; i < words.size(); i++) {
			PixelRect prev = words.get(i - 1).rect();
			PixelRect cur = words.get(i).rect();
			assertThat(cur.y() > prev.y() || cur.x() > prev.x()).as("읽는 순서: %d", i).isTrue();
		}
		// 아주 작은 이미지에서도 상자 크기가 0이 되지 않는다
		assertThat(fake.recognize(new OcrImage(new byte[] { 1 }, "image/png", 20, 20)).words()).allSatisfy(
				wb -> assertThat(wb.rect().area()).isPositive());
	}

}
