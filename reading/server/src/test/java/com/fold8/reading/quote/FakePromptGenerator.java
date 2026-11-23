package com.fold8.reading.quote;

import java.util.List;
import java.util.Optional;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * 테스트용 가짜. 외부를 부르지 않고 "가짜 질문 #글귀id-단계?"를 돌려준다.
 * 호출 기록으로 캐시가 동작하는지, 요청에 이전 생각이 들어오는지 확인한다. {@code empty}로 바꾸면 폴백 경로를 시험할 수 있다.
 */
public class FakePromptGenerator implements PromptGenerator {

	public static final String MODEL = "fake";

	private final List<PromptRequest> requests = new CopyOnWriteArrayList<>();

	private volatile boolean empty;

	public static String questionFor(long quoteId, int stage) {
		return "가짜 질문 #" + quoteId + "-" + stage + "?";
	}

	@Override
	public Optional<GeneratedPrompt> generate(PromptRequest request) {
		requests.add(request);
		if (empty) {
			return Optional.empty();
		}
		return Optional.of(new GeneratedPrompt(questionFor(request.quoteId(), request.reviewStage()), MODEL));
	}

	public List<PromptRequest> requests() {
		return List.copyOf(requests);
	}

	public long callsFor(long quoteId) {
		return requests.stream().filter(r -> r.quoteId() == quoteId).count();
	}

	public void setEmpty(boolean empty) {
		this.empty = empty;
	}

}
