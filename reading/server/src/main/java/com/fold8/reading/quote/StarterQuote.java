package com.fold8.reading.quote;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** 첫 체험용 고전 문장 (저작권 만료). 사용자 소유가 아니다. */
@Entity
@Table(name = "starter_quotes")
public class StarterQuote {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "text", nullable = false, columnDefinition = "TEXT")
	private String text;

	@Column(name = "author", nullable = false, length = 200)
	private String author;

	@Column(name = "work", length = 300)
	private String work;

	@Column(name = "source_note", length = 500)
	private String sourceNote;

	protected StarterQuote() {
	}

	public StarterQuote(String text, String author, String work, String sourceNote) {
		this.text = text;
		this.author = author;
		this.work = work;
		this.sourceNote = sourceNote;
	}

	public Long getId() {
		return id;
	}

	public String getText() {
		return text;
	}

	public String getAuthor() {
		return author;
	}

	public String getWork() {
		return work;
	}

	public String getSourceNote() {
		return sourceNote;
	}

}
