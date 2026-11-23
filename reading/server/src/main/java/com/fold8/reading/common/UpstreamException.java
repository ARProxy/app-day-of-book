package com.fold8.reading.common;

/** 외부 서비스(토스, OCR, LLM 등)가 성공은 했지만 우리가 처리할 수 없는 값을 돌려줬을 때. 502로 응답한다. */
public class UpstreamException extends RuntimeException {

	public UpstreamException(String message) {
		super(message);
	}

}
