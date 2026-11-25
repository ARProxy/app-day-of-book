package com.fold8.reading.reflection;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ReflectionRepository extends JpaRepository<Reflection, Long> {

	List<Reflection> findAllByQuoteIdOrderByCreatedAtAsc(Long quoteId);

	boolean existsByQuoteId(Long quoteId);

}
