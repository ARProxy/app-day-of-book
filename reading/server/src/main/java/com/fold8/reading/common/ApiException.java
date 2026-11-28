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

	/** 형식은 맞지만 뜻이 안 맞는 입력 (예: 알림 켜기인데 시각이 없음). 형식 오류는 @Valid가 BAD_REQUEST로 처리한다. */
	public static ApiException badRequest(String code, String message) {
		return new ApiException(HttpStatus.BAD_REQUEST, code, message);
	}

	public static ApiException conflict(String code, String message) {
		return new ApiException(HttpStatus.CONFLICT, code, message);
	}

	/** 업로드가 크기 상한(바이트·픽셀)을 넘을 때 (D-I8). */
	public static ApiException payloadTooLarge(String code, String message) {
		// Spring 7은 PAYLOAD_TOO_LARGE를 CONTENT_TOO_LARGE(RFC 9110 이름)로 바꿨다. 둘 다 413
		return new ApiException(HttpStatus.CONTENT_TOO_LARGE, code, message);
	}

	/** 사용자별 하루 한도 같은 횟수 제한에 걸렸을 때 (D-I8). */
	public static ApiException tooManyRequests(String code, String message) {
		return new ApiException(HttpStatus.TOO_MANY_REQUESTS, code, message);
	}

	public HttpStatus getStatus() {
		return status;
	}

	public String getCode() {
		return code;
	}

}
