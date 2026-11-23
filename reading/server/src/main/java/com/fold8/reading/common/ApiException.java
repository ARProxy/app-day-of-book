package com.fold8.reading.common;

import org.springframework.http.HttpStatus;

/** 클라이언트에게 {@code {code, message}}로 돌려줄 오류. 상태 코드와 분기용 코드를 함께 든다. */
public class ApiException extends RuntimeException {

	private final HttpStatus status;

	private final String code;

	public ApiException(HttpStatus status, String code, String message) {
		super(message);
		this.status = status;
		this.code = code;
	}

	/** 없거나 남의 것: 둘을 구분하지 않고 404로 답해 존재 여부를 흘리지 않는다. */
	public static ApiException notFound(String code, String message) {
		return new ApiException(HttpStatus.NOT_FOUND, code, message);
	}

	public static ApiException conflict(String code, String message) {
		return new ApiException(HttpStatus.CONFLICT, code, message);
	}

	public HttpStatus getStatus() {
		return status;
	}

	public String getCode() {
		return code;
	}

}
