package com.fold8.reading.quote;

import com.fold8.reading.quote.PromptGenerator.GeneratedPrompt;
import com.fold8.reading.quote.PromptGenerator.PromptRequest;
import org.junit.jupiter.api.Test;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class FixedPoolPromptGeneratorTests {

	private final FixedPoolPromptGenerator generator = new FixedPoolPromptGenerator();

	private static PromptRequest request(long quoteId, int stage) {
		return new PromptRequest(quoteId, "문장", null, null, stage, List.of());
	}

	@Test
	void 항상_물음표로_끝나는_질문을_준다() {
		for (int stage = 0; stage <= 4; stage++) {
			GeneratedPrompt prompt = generator.generate(request(7, stage)).orElseThrow();
			assertThat(prompt.question()).endsWith("?");
			assertThat(prompt.model()).isEqualTo(FixedPoolPromptGenerator.MODEL);
		}
	}

	@Test
	void 같은_글귀_같은_단계는_같은_질문이고_글귀가_다르면_질문도_바뀐다() {
		assertThat(generator.generate(request(1, 0))).isEqualTo(generator.generate(request(1, 0)));

		Set<String> questions = new HashSet<>();
		for (long id = 1; id <= 20; id++) {
			questions.add(generator.generate(request(id, 0)).orElseThrow().question());
		}
		assertThat(questions).hasSizeGreaterThan(1);
	}

	@Test
	void 단계가_설정으로_늘어나도_마지막_묶음을_쓴다() {
		assertThat(generator.generate(request(3, 9))).isPresent();
	}

	@Test
	void 음수_단계는_거부한다() {
		assertThatThrownBy(() -> generator.generate(request(3, -1))).isInstanceOf(IllegalArgumentException.class);
	}

}
