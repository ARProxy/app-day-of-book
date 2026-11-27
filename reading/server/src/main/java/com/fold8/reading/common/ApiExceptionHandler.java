package com.fold8.reading.common;

import com.fold8.reading.toss.TossAuthException;
import com.fold8.reading.toss.TossUnavailableException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;

/**
 * 오류 응답은 모두 {@code {code, message}}.
 * <p>
 * 규칙 (backend-design.md 7.1절 구현 메모): <b>클라이언트가 고칠 수 있는 입력 문제는 전부 400</b>,
 * 서버 데이터·설정이 깨진 문제({@code IllegalArgumentException} 등)는 핸들러를 두지 않아 500으로 나가고 로그로 발견한다.
 * 400 가운데 형식 오류(본문 검증, 읽을 수 없는 JSON, 쿼리 파라미터 누락·검증 실패, 경로·파라미터 타입 불일치)는 {@code BAD_REQUEST} 한 코드로 묶고,
 * 뜻이 안 맞는 입력(예: 없는 책 id)은 {@link ApiException}이 세부 코드를 든다.
 */
@RestControllerAdvice
public class ApiExceptionHandler {

	private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

	@ExceptionHandler(TossAuthException.class)
	ResponseEntity<ApiError> tossAuth(TossAuthException e) {
		log.info("anonKey 교환 실패: errorCode={}", e.getErrorCode());
		return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
				.body(new ApiError("INVALID_AUTH_CODE", "인증 코드가 올바르지 않거나 만료됐습니다. 다시 시도해 주세요."));
	}

	/** 토스 연결 실패·한도 초과(4095): 사용자 잘못이 아니라 503. 토스가 알려 준 대기 초가 있으면 {@code Retry-After}로 넘긴다. */
	@ExceptionHandler(TossUnavailableException.class)
	ResponseEntity<ApiError> tossUnavailable(TossUnavailableException e) {
		log.warn("토스 일시 사용 불가: {} (retryAfterSeconds={})", e.getMessage(), e.getRetryAfterSeconds());
		ResponseEntity.BodyBuilder response = ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE);
		if (e.getRetryAfterSeconds() != null) {
			response.header(HttpHeaders.RETRY_AFTER, String.valueOf(e.getRetryAfterSeconds()));
		}
		return response.body(new ApiError("TOSS_UNAVAILABLE", "토스 연결이 잠시 원활하지 않습니다. 잠시 후 다시 시도해 주세요."));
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

	/** 서블릿 멀티파트 상한({@code spring.servlet.multipart.max-file-size}) 초과. 서비스 안의 바이트 검사와 같은 코드로 답한다 (D-I8). */
	@ExceptionHandler(MaxUploadSizeExceededException.class)
	ResponseEntity<ApiError> uploadTooLarge(MaxUploadSizeExceededException e) {
		return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE)
				.body(new ApiError("IMAGE_TOO_LARGE", "이미지가 너무 큽니다. 10MB까지 올릴 수 있습니다."));
	}

	@ExceptionHandler(HttpMediaTypeNotSupportedException.class)
	ResponseEntity<ApiError> unsupportedMediaType(HttpMediaTypeNotSupportedException e) {
		return ResponseEntity.status(HttpStatus.UNSUPPORTED_MEDIA_TYPE)
				.body(new ApiError("UNSUPPORTED_MEDIA_TYPE", "요청 형식이 올바르지 않습니다."));
	}

	@ExceptionHandler({ MethodArgumentNotValidException.class, HttpMessageNotReadableException.class,
			HandlerMethodValidationException.class, MissingServletRequestParameterException.class,
			MethodArgumentTypeMismatchException.class, MissingServletRequestPartException.class, MultipartException.class })
	ResponseEntity<ApiError> badRequest(Exception e) {
		return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(new ApiError("BAD_REQUEST", "요청 형식이 올바르지 않습니다."));
	}

}
