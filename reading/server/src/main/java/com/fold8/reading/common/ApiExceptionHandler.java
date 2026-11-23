package com.fold8.reading.common;

import com.fold8.reading.toss.TossAuthException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class ApiExceptionHandler {

	private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

	@ExceptionHandler(TossAuthException.class)
	ResponseEntity<ApiError> tossAuth(TossAuthException e) {
		log.info("anonKey 교환 실패: errorCode={}", e.getErrorCode());
		return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
				.body(new ApiError("INVALID_AUTH_CODE", "인증 코드가 올바르지 않거나 만료됐습니다. 다시 시도해 주세요."));
	}

	@ExceptionHandler(ApiException.class)
	ResponseEntity<ApiError> api(ApiException e) {
		return ResponseEntity.status(e.getStatus()).body(new ApiError(e.getCode(), e.getMessage()));
	}

	@ExceptionHandler(UpstreamException.class)
	ResponseEntity<ApiError> upstream(UpstreamException e) {
		log.warn("외부 서비스 응답 오류: {}", e.getMessage());
		return ResponseEntity.status(HttpStatus.BAD_GATEWAY).body(new ApiError("UPSTREAM_ERROR", e.getMessage()));
	}

	@ExceptionHandler({ MethodArgumentNotValidException.class, HttpMessageNotReadableException.class })
	ResponseEntity<ApiError> badRequest(Exception e) {
		return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(new ApiError("BAD_REQUEST", "요청 형식이 올바르지 않습니다."));
	}

}
