package com.fold8.reading.common;

/** 모든 오류 응답의 모양. {@code code}는 클라이언트가 분기하는 고정 문자열, {@code message}는 사람이 읽는 설명. */
public record ApiError(String code, String message) {
}
