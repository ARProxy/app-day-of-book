package com.fold8.reading.notification;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.Optional;

public interface NotificationRepository extends JpaRepository<Notification, Long> {

	Optional<Notification> findByUserIdAndSendDate(Long userId, LocalDate sendDate);

	boolean existsByUserIdAndSendDate(Long userId, LocalDate sendDate);

}
