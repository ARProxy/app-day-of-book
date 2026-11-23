package com.fold8.reading.user;

import com.fold8.reading.common.ApiError;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Optional;

/**
 * {@code Authorization: Bearer <토큰>} 인증. 제외: {@code POST /api/session}, {@code /actuator/health}(하위 포함).
 * 그 밖의 모든 경로는 토큰이 없거나 틀리거나 만료면 401 JSON으로 끝낸다.
 * <p>
 * Spring Security를 쓰지 않은 이유: 역할·OAuth·CSRF가 없고 토큰 한 종류만 확인하므로 필터 하나가 더 단순하고 의존성도 늘지 않는다.
 */
@Component
public class BearerAuthFilter extends OncePerRequestFilter {

	private static final String BEARER = "Bearer ";

	private final SessionService sessionService;

	private final JsonMapper jsonMapper;

	public BearerAuthFilter(SessionService sessionService, JsonMapper jsonMapper) {
		this.sessionService = sessionService;
		this.jsonMapper = jsonMapper;
	}

	@Override
	protected boolean shouldNotFilter(HttpServletRequest request) {
		String path = request.getRequestURI();
		if (path.equals("/api/session")) {
			return HttpMethod.POST.matches(request.getMethod()) || HttpMethod.OPTIONS.matches(request.getMethod());
		}
		return path.equals("/actuator/health") || path.startsWith("/actuator/health/");
	}

	@Override
	protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
			throws ServletException, IOException {
		Optional<AuthenticatedUser> user = extractToken(request).flatMap(sessionService::authenticate);
		if (user.isEmpty()) {
			reject(response);
			return;
		}
		request.setAttribute(AuthenticatedUser.REQUEST_ATTRIBUTE, user.get());
		chain.doFilter(request, response);
	}

	private Optional<String> extractToken(HttpServletRequest request) {
		String header = request.getHeader(HttpHeaders.AUTHORIZATION);
		if (header == null || header.length() <= BEARER.length() || !header.regionMatches(true, 0, BEARER, 0, BEARER.length())) {
			return Optional.empty();
		}
		return Optional.of(header.substring(BEARER.length()).trim());
	}

	private void reject(HttpServletResponse response) throws IOException {
		response.setStatus(HttpStatus.UNAUTHORIZED.value());
		response.setHeader(HttpHeaders.WWW_AUTHENTICATE, "Bearer");
		response.setContentType(MediaType.APPLICATION_JSON_VALUE);
		response.setCharacterEncoding(StandardCharsets.UTF_8.name());
		jsonMapper.writeValue(response.getWriter(), new ApiError("UNAUTHORIZED", "세션이 없거나 만료됐습니다. 다시 들어와 주세요."));
	}

}
