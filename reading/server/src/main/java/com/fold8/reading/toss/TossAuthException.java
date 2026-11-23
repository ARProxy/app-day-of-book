package com.fold8.reading.toss;

/** 토스 anonKey 교환 실패. 토스 API의 errorCode(예: 4011 코드 무효, 4095 요청 한도 초과)를 함께 담는다. */
public class TossAuthException extends RuntimeException {

	private final String errorCode;

	public TossAuthException(String errorCode, String message) {
		super(message);
		this.errorCode = errorCode;
	}

	public String getErrorCode() {
		return errorCode;
	}

}
