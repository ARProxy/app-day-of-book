package com.fold8.reading.book;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;

/** 책. 책 검색 API 결과를 캐시하거나 사용자가 직접 입력한다. 사용자 사이에 공유된다. */
@Entity
@Table(name = "books")
public class Book {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "isbn13", length = 13, columnDefinition = "CHAR(13)")
	private String isbn13;

	@Column(name = "title", nullable = false, length = 500)
	private String title;

	@Column(name = "author", length = 300)
	private String author;

	@Column(name = "publisher", length = 200)
	private String publisher;

	@Column(name = "cover_url", length = 1000)
	private String coverUrl;

	@Enumerated(EnumType.STRING)
	@JdbcTypeCode(SqlTypes.VARCHAR)
	@Column(name = "source", nullable = false, length = 20)
	private BookSource source;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	protected Book() {
	}

	public Book(String isbn13, String title, String author, String publisher, String coverUrl, BookSource source) {
		this.isbn13 = isbn13;
		this.title = title;
		this.author = author;
		this.publisher = publisher;
		this.coverUrl = coverUrl;
		this.source = source;
	}

	@PrePersist
	void onCreate() {
		if (createdAt == null) {
			createdAt = Instant.now();
		}
	}

	public Long getId() {
		return id;
	}

	public String getIsbn13() {
		return isbn13;
	}

	public String getTitle() {
		return title;
	}

	public String getAuthor() {
		return author;
	}

	public String getPublisher() {
		return publisher;
	}

	public String getCoverUrl() {
		return coverUrl;
	}

	public BookSource getSource() {
		return source;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

}
