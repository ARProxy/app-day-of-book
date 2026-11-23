package com.fold8.reading.quote;

import java.util.List;
import java.util.Optional;

/**
 * 정해진 질문 풀 (r3-ai.md 5.1절 "AI 없이"). 외부 호출이 없고 항상 성공하므로 다른 생성기의 폴백으로도 쓴다.
 * 단계마다 질문 5개. (글귀 id, 단계)로 결정적으로 고르므로 같은 글귀·단계는 항상 같은 질문이다.
 * <p>
 * 질문 문안은 서버 개발자가 임시로 쓴 것이다. 출시 전 디자이너·대표가 다듬는다 (문안만 바꾸면 되고 모델 이름을 올려 캐시와 구분한다).
 */
public class FixedPoolPromptGenerator implements PromptGenerator {

	public static final String MODEL = "fixed-pool-v1";

	/** 단계 0(하루 뒤) ~ 4(60일 반복). 마지막 단계 번호가 설정으로 늘어나면 마지막 묶음을 그대로 쓴다. */
	private static final List<List<String>> POOL = List.of(
			List.of("이 문장이 왜 눈에 들어왔나요?", "이 문장을 처음 읽었을 때 어떤 장면이 떠올랐나요?",
					"이 문장에서 가장 마음에 남는 단어는 무엇인가요?", "이 문장을 읽고 바로 하고 싶어진 일이 있었나요?",
					"이 문장은 지금의 나에게 어떤 말을 건네나요?"),
			List.of("지금 내 상황에 이 문장을 대입하면 어떤 뜻이 되나요?", "이 문장과 반대되는 생각을 해 본 적이 있나요?",
					"오늘 하루 중 이 문장이 떠오른 순간이 있었나요?", "이 문장이 맞다고 느끼나요, 아직 모르겠나요?",
					"이 문장을 쓴 사람은 어떤 마음이었을까요?"),
			List.of("며칠 전에 남긴 생각을 다시 읽으면 어떤가요?", "그때와 지금, 이 문장이 다르게 읽히는 부분이 있나요?",
					"이번 주에 이 문장을 떠올리게 한 일이 있었나요?", "이 문장이 나에게 묻는 질문은 무엇인가요?",
					"이 문장을 한 단어로 줄이면 무엇인가요?"),
			List.of("이 문장을 누구에게 보내고 싶나요? 왜 그 사람인가요?", "처음 저장했을 때의 나와 지금의 나는 무엇이 다른가요?",
					"이 문장대로 살아 본 날이 있었나요?", "이 문장을 내 말로 다시 쓰면 어떻게 되나요?",
					"이 문장이 틀렸다고 느껴진 순간도 있었나요?"),
			List.of("이 문장은 나를 조금이라도 바꿨나요?", "이 문장을 아직 간직할 이유가 있나요?",
					"이 문장을 읽고 지금 떠오르는 사람은 누구인가요?", "두 달 뒤의 나에게 이 문장과 함께 한 줄을 남긴다면?",
					"이 문장을 처음 만났던 책을 다시 펼치고 싶나요?"));

	@Override
	public Optional<GeneratedPrompt> generate(PromptRequest request) {
		int stage = request.reviewStage();
		if (stage < 0) {
			throw new IllegalArgumentException("review_stage는 0 이상이어야 합니다: " + stage);
		}
		List<String> pool = POOL.get(Math.min(stage, POOL.size() - 1));
		int index = Math.floorMod(Long.hashCode(request.quoteId() * 31 + stage), pool.size());
		return Optional.of(new GeneratedPrompt(pool.get(index), MODEL));
	}

}
