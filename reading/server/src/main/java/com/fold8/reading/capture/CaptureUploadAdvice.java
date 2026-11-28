package com.fold8.reading.capture;

import com.fold8.reading.common.ApiError;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

/**
 * 서블릿 멀티파트 상한({@code spring.servlet.multipart.max-file-size}) 초과 → {@code 413 IMAGE_TOO_LARGE}.
 * 컨트롤러에 닿기 전에 서블릿이 거르므로 {@link CaptureService}의 바이트 검사와 따로 잡아야 하지만, 코드와 안내 문구는 같게 한다 —
 * 문구는 {@link CaptureProperties#imageTooLargeMessage()}에서 나오므로 설정을 바꾸면 따라간다 (D-I30, 이전에는 "10MB"를 손으로 적었다).
 *
 * <p>{@code common.ApiExceptionHandler}가 아니라 여기 둔 이유: 공통 핸들러가 {@code capture} 설정에 기대지 않게. 멀티파트 업로드는
 * 지금 이 API 하나뿐이다.
 */
@RestControllerAdvice
public class CaptureUploadAdvice {

	private final CaptureProperties properties;

	public CaptureUploadAdvice(CaptureProperties properties) {
		this.properties = properties;
	}

	@ExceptionHandler(MaxUploadSizeExceededException.class)
	ResponseEntity<ApiError> uploadTooLarge(MaxUploadSizeExceededException e) {
		return ResponseEntity.status(HttpStatus.CONTENT_TOO_LARGE)
				.body(new ApiError(CaptureService.IMAGE_TOO_LARGE, properties.imageTooLargeMessage()));
	}

}
