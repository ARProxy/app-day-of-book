package com.fold8.reading.book;

import com.fold8.reading.user.AuthenticatedUser;
import com.fold8.reading.user.CurrentUser;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * B4 책 붙이기({@code GET /api/books?query=}, {@code /api/books/recent})와 D3 책별 모아 보기({@code /api/books/mine}).
 * {@code query}가 없거나 공백이거나 {@value #QUERY_MAX_LENGTH}자를 넘으면 400 {@code BAD_REQUEST}.
 */
@RestController
@RequestMapping("/api/books")
public class BookController {

	public static final int QUERY_MAX_LENGTH = 100;

	private final BookService bookService;

	public BookController(BookService bookService) {
		this.bookService = bookService;
	}

	@GetMapping
	BookListResponse search(@CurrentUser AuthenticatedUser current,
			@RequestParam @NotBlank @Size(max = QUERY_MAX_LENGTH) String query) {
		return new BookListResponse(bookService.search(query));
	}

	@GetMapping("/recent")
	RecentBooksResponse recent(@CurrentUser AuthenticatedUser current) {
		return new RecentBooksResponse(bookService.recent(current.id()));
	}

	@GetMapping("/mine")
	BookService.MyBooksResponse mine(@CurrentUser AuthenticatedUser current) {
		return bookService.mine(current.id());
	}

	record BookListResponse(List<BookResponse> books) {
	}

	record RecentBooksResponse(List<BookUsage> books) {
	}

}
