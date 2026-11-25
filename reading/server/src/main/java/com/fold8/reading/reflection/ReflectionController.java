package com.fold8.reading.reflection;

import com.fold8.reading.user.AuthenticatedUser;
import com.fold8.reading.user.CurrentUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/**
 * C2·C3: 생각 남기기 또는 건너뛰기. 건너뛰기도 만들어지는 행이 없을 뿐 "오늘 곱씹기를 마쳤다"는 뜻이라 둘 다 200.
 * B5: 저장 당일 첫 생각은 곱씹기를 마친 것이 아니라 생각 행만 생긴 것이라 201 (D-I14).
 */
@RestController
public class ReflectionController {

	private final ReflectionService reflectionService;

	public ReflectionController(ReflectionService reflectionService) {
		this.reflectionService = reflectionService;
	}

	@PostMapping("/api/quotes/{id}/reflections")
	ResponseEntity<ReflectionResult> reflect(@CurrentUser AuthenticatedUser current, @PathVariable Long id,
			@Valid @RequestBody ReflectionRequest request) {
		ReflectionService.ReflectionOutcome outcome = reflectionService.reflect(current.id(), id, request.body());
		return ResponseEntity.status(outcome.firstThought() ? HttpStatus.CREATED : HttpStatus.OK).body(outcome.result());
	}

}
