package com.fold8.reading.user;

/** 인증 필터가 요청에 붙여 주는 "지금 요청한 사용자". 컨트롤러는 {@link CurrentUser}로 받는다. */
public record AuthenticatedUser(Long id, String anonKey) {

	public static final String REQUEST_ATTRIBUTE = AuthenticatedUser.class.getName();

}
