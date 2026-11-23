package com.fold8.reading.user;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

	Optional<User> findByAnonKey(String anonKey);

	/** 알림 스케줄러용: 이 시:분에 알림을 켜 둔 사용자. */
	List<User> findAllByNotifyTimeAndNotifyAgreedAtIsNotNull(LocalTime notifyTime);

}
