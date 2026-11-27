package com.fold8.reading.capture;

import com.fold8.reading.user.AuthenticatedUser;
import com.fold8.reading.user.CurrentUser;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

/**
 * B1~B3 글귀 사진: {@code multipart/form-data}의 {@code image} 파트 1장 → 전체 글 + 표시 구간 후보 (backend-design.md 5절·6절).
 * 응답은 200 — 서버에 조회 가능한 자원이 생기지 않으므로(이미지·글은 저장 안 함) 201을 쓰지 않았다.
 */
@RestController
@RequestMapping("/api/captures")
public class CaptureController {

	private final CaptureService captureService;

	public CaptureController(CaptureService captureService) {
		this.captureService = captureService;
	}

	@PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	CaptureResponse create(@CurrentUser AuthenticatedUser current, @RequestPart("image") MultipartFile image) throws IOException {
		return captureService.capture(current.id(), image.getBytes());
	}

}
