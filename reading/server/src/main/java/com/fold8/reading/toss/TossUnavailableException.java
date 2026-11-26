package com.fold8.reading.toss;

import org.jspecify.annotations.Nullable;

/**
 * 토스 서버에 지금 닿을 수 없거나(연결 실패·시간 초과) 요청 한도(errorCode 4095, 분당 3,000회)에 걸렸을 때.
 * 사용자의 잘못이 아니라 잠시 뒤 다시 시도하면 되는 상황이므로 {@link TossAuthException}(401)과 구분해 503으로 응답한다.
 */
public class TossUnavailableException extends RuntimeException {

	private final @Nullable Integer retryAfterSeconds;

	public TossUnavailableException(String message, @Nullable Integer retryAfterSeconds) {
		super(message);
		this.retryAfterSeconds = retryAfterSeconds;
	}

	public TossUnavailableException(String message, Throwable cause) {
		super(message, cause);
		this.retryAfterSeconds = null;
	}

	/** 토스가 알려 준 재시도 대기 초({@code error.data.retryAfterSeconds}). 없으면 null. */
	public @Nullable Integer getRetryAfterSeconds() {
		return retryAfterSeconds;
	}

}
