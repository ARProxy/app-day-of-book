package com.fold8.reading.capture;

import com.fold8.reading.TestcontainersConfiguration;
import com.fold8.reading.capture.CaptureTestConfiguration.RecordingMarkFinder;
import com.fold8.reading.capture.detect.SyntheticPage;
import com.fold8.reading.capture.detect.WordBox;
import com.fold8.reading.common.UpstreamException;
import com.fold8.reading.toss.FakeTossUserClient;
import com.fold8.reading.user.User;
import com.fold8.reading.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.zip.CRC32;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * D-I8: POST /api/captures. 가짜(스크립트) OCR + 합성 이미지로 구간 후보, 장축 축소 필수, 크기·횟수 제한, DB에는 통계만.
 * 디스크 미접촉(멀티파트 임시 파일)은 MockMvc가 서블릿 컨테이너를 거치지 않아 {@link CaptureUploadDiskTests}에서 실제 Tomcat으로 본다.
 */
@Import({ TestcontainersConfiguration.class, CaptureTestConfiguration.class })
@SpringBootTest(properties = "app.capture.ocr-client=scripted")
@AutoConfigureMockMvc
class CaptureApiTests {

	@Autowired
	MockMvc mvc;

	@Autowired
	JsonMapper json;

	@Autowired
	UserRepository users;

	@Autowired
	CaptureRepository captures;

	@Autowired
	ScriptedOcrClient ocr;

	@Autowired
	RecordingMarkFinder markFinder;

	@Autowired
	CaptureProperties properties;

	@Autowired
	JdbcTemplate jdbc;

	private record Account(String token, User user) {
	}

	@BeforeEach
	void reset() {
		ocr.reset();
		markFinder.reset();
	}

	private Account signUp() throws Exception {
		String anonKey = "anon-" + UUID.randomUUID();
		MvcResult result = mvc.perform(post("/api/session").contentType(MediaType.APPLICATION_JSON)
				.content("{\"authCode\":\"" + FakeTossUserClient.authCodeFor(anonKey) + "\"}"))
				.andExpect(status().isCreated())
				.andReturn();
		String token = json.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8)).get("token").asString();
		return new Account(token, users.findByAnonKey(anonKey).orElseThrow());
	}

	private MockMultipartHttpServletRequestBuilder upload(Account account, byte[] image) {
		return (MockMultipartHttpServletRequestBuilder) multipart("/api/captures")
				.file(new MockMultipartFile("image", "page.png", MediaType.IMAGE_PNG_VALUE, image))
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + account.token());
	}

	private JsonNode read(MvcResult result) throws Exception {
		return json.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
	}

	/** 합성 페이지의 줄들을 OCR 결과 모양(줄 → 단어)으로. 좌표는 비율대로 줄인다. */
	private static List<List<WordBox>> linesOf(SyntheticPage.Builder page, int lineCount, double ratio) {
		List<List<WordBox>> lines = new ArrayList<>();
		for (int i = 0; i < lineCount; i++) {
			lines.add(ScriptedOcrClient.scaled(page.wordsOnLine(i), ratio));
		}
		return lines;
	}

	// ---- 1) 가짜 OCR + 합성 이미지 → 구간 후보 ----

	@Test
	void 형광과_밑줄이_있는_합성_페이지에서_구간_후보가_나온다_줄을_넘는_형광은_한_구간() throws Exception {
		Account me = signUp();
		SyntheticPage.Builder page = SyntheticPage.builder(800, 600);
		List<WordBox> line1 = page.wordsOnLine(1);
		List<WordBox> line2 = page.wordsOnLine(2);
		List<WordBox> line4 = page.wordsOnLine(4);
		// 1번 줄 끝 세 단어 + 2번 줄 앞 두 단어에 노란 형광 (줄을 넘는 한 구간), 4번 줄 단어 1~3에 밑줄 (다른 구간)
		page.highlight(1, line1.get(line1.size() - 3).rect().x(), line1.get(line1.size() - 1).rect().right(), SyntheticPage.YELLOW)
				.highlight(2, line2.get(0).rect().x(), line2.get(1).rect().right(), SyntheticPage.YELLOW)
				.underline(4, line4.get(1).rect().x(), line4.get(3).rect().right());
		// 합성 페이지는 줄 0~12까지 있다 (600 - 80) / 40 = 13
		ocr.willReturnLines(linesOf(page, 13, 1.0));

		MvcResult result = mvc.perform(upload(me, page.png()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.captureId").exists())
				.andExpect(jsonPath("$.spans.length()").value(2))
				.andReturn();
		JsonNode body = read(result);

		// 전체 글: 줄은 \n, 단어는 공백
		String text = body.get("text").asString();
		String[] lines = text.split("\n");
		assertThat(lines).hasSize(13);
		assertThat(lines[1]).isEqualTo(String.join(" ", line1.stream().map(WordBox::text).toList()));

		JsonNode first = body.get("spans").get(0);
		String expectedFirst = String.join(" ", line1.get(line1.size() - 3).text(), line1.get(line1.size() - 2).text(),
				line1.get(line1.size() - 1).text()) + "\n" + line2.get(0).text() + " " + line2.get(1).text();
		assertThat(first.get("text").asString()).isEqualTo(expectedFirst);
		assertThat(text.substring(first.get("start").asInt(), first.get("end").asInt())).isEqualTo(expectedFirst);
		assertThat(first.get("marks")).extracting(JsonNode::asString).containsExactly("HIGHLIGHT");

		JsonNode second = body.get("spans").get(1);
		assertThat(second.get("text").asString()).isEqualTo(line4.get(1).text() + " " + line4.get(2).text() + " " + line4.get(3).text());
		assertThat(second.get("marks")).extracting(JsonNode::asString).containsExactly("UNDERLINE");
		assertThat(second.get("firstWordIndex").asInt()).isLessThan(second.get("lastWordIndex").asInt());

		// 통계 행
		Capture saved = captures.findById(body.get("captureId").asLong()).orElseThrow();
		assertThat(saved.getStatus()).isEqualTo(CaptureStatus.SUCCEEDED);
		assertThat(saved.getProvider()).isEqualTo(ScriptedOcrClient.PROVIDER);
		assertThat(saved.getMarkedSpansCount()).isEqualTo(2);
		assertThat(saved.getOcrMs()).isNotNull().isGreaterThanOrEqualTo(0);
		assertThat(saved.getUser().getId()).isEqualTo(me.user().getId());
	}

	@Test
	void 표시가_없거나_OCR이_글자를_못_읽으면_구간은_빈_목록이고_전체_글만_돌아온다() throws Exception {
		Account me = signUp();
		SyntheticPage.Builder page = SyntheticPage.builder(800, 600);
		ocr.willReturnLines(linesOf(page, 2, 1.0));

		mvc.perform(upload(me, page.png()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.spans.length()").value(0))
				.andExpect(jsonPath("$.text").value(org.hamcrest.Matchers.startsWith("w0-0 w0-1")));

		ocr.willReturn(OcrClient.OcrResult.EMPTY);
		mvc.perform(upload(me, page.png()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.text").value(""))
				.andExpect(jsonPath("$.spans.length()").value(0));
	}

	// ---- 3) 감지기 호출 전에 장축을 반드시 줄인다 ----

	@Test
	void 큰_사진은_감지기와_OCR에_들어가기_전에_장축이_설정값으로_줄어든다() throws Exception {
		Account me = signUp();
		int maxLongSide = properties.maxLongSide();
		int width = maxLongSide * 2; // 4000 × 3000
		int height = maxLongSide * 3 / 2;
		double ratio = 0.5;
		SyntheticPage.Builder page = SyntheticPage.builder(width, height);
		List<WordBox> line1 = page.wordsOnLine(1);
		page.highlight(1, line1.get(1).rect().x(), line1.get(4).rect().right(), SyntheticPage.YELLOW);
		byte[] original = page.png();
		// OCR은 줄인 이미지를 받으므로 좌표도 줄인 것으로 심는다
		ocr.willReturnLines(linesOf(page, 3, ratio));

		mvc.perform(upload(me, original))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.spans.length()").value(1))
				.andExpect(jsonPath("$.spans[0].text").value(String.join(" ", line1.get(1).text(), line1.get(2).text(),
						line1.get(3).text(), line1.get(4).text())));

		// 감지기가 본 이미지: 원본이 아니라 장축 maxLongSide
		assertThat(markFinder.seen()).hasSize(1);
		RecordingMarkFinder.Seen seen = markFinder.seen().get(0);
		assertThat(seen.width()).isEqualTo(maxLongSide);
		assertThat(seen.height()).isEqualTo(maxLongSide * 3 / 4);
		assertThat(Math.max(seen.width(), seen.height())).isLessThan(Math.max(width, height));
		// OCR도 같은 줄인 이미지(JPEG 재인코딩)를 받았다
		OcrClient.OcrImage sent = ocr.received().get(0);
		assertThat(sent.width()).isEqualTo(maxLongSide);
		assertThat(sent.height()).isEqualTo(maxLongSide * 3 / 4);
		assertThat(sent.mediaType()).isEqualTo("image/jpeg");
		assertThat(sent.bytes()).isNotEqualTo(original);
	}

	@Test
	void 장축이_설정값_이하인_이미지는_그대로_감지기에_들어가고_OCR에는_원본_바이트가_간다() throws Exception {
		Account me = signUp();
		SyntheticPage.Builder page = SyntheticPage.builder(800, 600);
		byte[] original = page.png();
		ocr.willReturnLines(linesOf(page, 1, 1.0));

		mvc.perform(upload(me, original)).andExpect(status().isOk());

		assertThat(markFinder.seen()).containsExactly(new RecordingMarkFinder.Seen(800, 600, page.wordsOnLine(0).size()));
		OcrClient.OcrImage sent = ocr.received().get(0);
		assertThat(sent.width()).isEqualTo(800);
		assertThat(sent.height()).isEqualTo(600);
		assertThat(sent.mediaType()).isEqualTo("image/png");
		assertThat(sent.bytes()).isEqualTo(original);
	}

	// ---- 크기·횟수 제한 ----

	@Test
	void 바이트_상한을_넘는_파일은_413_IMAGE_TOO_LARGE_이고_OCR을_부르지_않는다() throws Exception {
		Account me = signUp();
		byte[] tooBig = new byte[(int) properties.maxImageBytes().toBytes() + 1];

		mvc.perform(upload(me, tooBig))
				.andExpect(status().isContentTooLarge())
				.andExpect(jsonPath("$.code").value("IMAGE_TOO_LARGE"))
				// 문구는 설정값에서 만든다 (D-I30). 기본 10MB
				.andExpect(jsonPath("$.message").value(properties.imageTooLargeMessage()))
				.andExpect(jsonPath("$.message").value("이미지는 10MB까지 올릴 수 있습니다."));

		assertThat(ocr.received()).isEmpty();
		assertThat(markFinder.seen()).isEmpty();
		assertThat(captures.countByUserIdAndCreatedAtGreaterThanEqual(me.user().getId(), java.time.Instant.EPOCH)).isZero();
	}

	@Test
	void 픽셀_수_상한을_넘는다고_주장하는_PNG_헤더는_디코딩_전에_413으로_거른다() throws Exception {
		Account me = signUp();
		// 20,000 × 20,000 = 4억 픽셀을 주장하는 PNG 헤더만 (본문 없음). 디코딩하면 1.6GB를 요구하므로 헤더 단계에서 막혀야 한다
		byte[] bomb = pngHeaderOnly(20_000, 20_000);

		mvc.perform(upload(me, bomb))
				.andExpect(status().isContentTooLarge())
				.andExpect(jsonPath("$.code").value("IMAGE_TOO_LARGE"));

		assertThat(ocr.received()).isEmpty();
		assertThat(markFinder.seen()).isEmpty();
	}

	@Test
	void 하루_한도에_닿으면_429_CAPTURE_LIMIT_EXCEEDED_이고_OCR을_부르지_않는다() throws Exception {
		Account me = signUp();
		for (int i = 0; i < properties.dailyLimit(); i++) {
			// 실패한 호출도 한도에 센다
			captures.save(new Capture(me.user(), i % 5 == 0 ? CaptureStatus.FAILED : CaptureStatus.SUCCEEDED, "scripted", 10, 0));
		}
		SyntheticPage.Builder page = SyntheticPage.builder(800, 600);

		mvc.perform(upload(me, page.png()))
				.andExpect(status().isTooManyRequests())
				.andExpect(jsonPath("$.code").value("CAPTURE_LIMIT_EXCEEDED"));

		assertThat(ocr.received()).isEmpty();
		assertThat(captures.countByUserIdAndCreatedAtGreaterThanEqual(me.user().getId(), java.time.Instant.EPOCH))
				.isEqualTo(properties.dailyLimit());

		// 다른 사용자는 영향 없다
		Account other = signUp();
		ocr.willReturnLines(linesOf(page, 1, 1.0));
		mvc.perform(upload(other, page.png())).andExpect(status().isOk());
	}

	// ---- 입력 오류 ----

	@Test
	void 읽을_수_없는_파일_빈_파일_파트_없음은_400() throws Exception {
		Account me = signUp();

		mvc.perform(upload(me, new byte[] { 1, 2, 3, 4, 5, 6, 7, 8 }))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value(CaptureService.IMAGE_UNREADABLE));
		mvc.perform(upload(me, new byte[0]))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value(CaptureService.IMAGE_UNREADABLE));
		mvc.perform(multipart("/api/captures")
				.file(new MockMultipartFile("photo", "page.png", MediaType.IMAGE_PNG_VALUE, new byte[] { 1 }))
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + me.token()))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("BAD_REQUEST"));
		mvc.perform(post("/api/captures").contentType(MediaType.APPLICATION_JSON).content("{}")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + me.token()))
				.andExpect(status().isUnsupportedMediaType())
				.andExpect(jsonPath("$.code").value("UNSUPPORTED_MEDIA_TYPE"));

		assertThat(ocr.received()).isEmpty();
		assertThat(captures.countByUserIdAndCreatedAtGreaterThanEqual(me.user().getId(), java.time.Instant.EPOCH)).isZero();
	}

	@Test
	void 토큰_없이는_401() throws Exception {
		mvc.perform(multipart("/api/captures")
				.file(new MockMultipartFile("image", "page.png", MediaType.IMAGE_PNG_VALUE, SyntheticPage.builder(100, 100).png())))
				.andExpect(status().isUnauthorized());
	}

	// ---- OCR 실패 ----

	@Test
	void OCR이_실패하면_502이고_FAILED_통계_행이_남는다() throws Exception {
		Account me = signUp();
		ocr.willThrow(new UpstreamException("OCR 응답을 해석할 수 없다"));

		mvc.perform(upload(me, SyntheticPage.builder(800, 600).png()))
				.andExpect(status().isBadGateway())
				.andExpect(jsonPath("$.code").value("UPSTREAM_ERROR"));

		List<Capture> rows = captures.findAll().stream().filter(c -> c.getUser().getId().equals(me.user().getId())).toList();
		assertThat(rows).hasSize(1);
		assertThat(rows.get(0).getStatus()).isEqualTo(CaptureStatus.FAILED);
		assertThat(rows.get(0).getMarkedSpansCount()).isNull();
		assertThat(markFinder.seen()).isEmpty();
	}

	// ---- 2) DB에는 통계만 ----

	@Test
	void DB에는_이미지도_글도_남지_않는다_captures_행은_통계_칸만_있고_스키마에_이진_칸이_없다() throws Exception {
		Account me = signUp();
		SyntheticPage.Builder page = SyntheticPage.builder(800, 600).highlight(0, 60, 300, SyntheticPage.YELLOW);
		ocr.willReturnLines(linesOf(page, 1, 1.0));
		MvcResult result = mvc.perform(upload(me, page.png())).andExpect(status().isOk()).andReturn();
		long captureId = read(result).get("captureId").asLong();
		String text = read(result).get("text").asString();

		Map<String, Object> row = jdbc.queryForMap("select * from captures where id = ?", captureId);
		assertThat(row.keySet()).containsExactlyInAnyOrder("id", "user_id", "status", "provider", "ocr_ms", "marked_spans_count",
				"created_at");
		assertThat(row.values()).noneMatch(v -> v instanceof byte[]);
		assertThat(row.values().stream().map(String::valueOf)).noneMatch(v -> v.contains(text));

		// 스키마 어디에도 이진(BLOB/BINARY) 칸이 없다 → 이미지를 넣을 자리 자체가 없다
		Integer binaryColumns = jdbc.queryForObject("""
				select count(*) from information_schema.columns
				where table_schema = database()
				  and data_type in ('blob', 'tinyblob', 'mediumblob', 'longblob', 'binary', 'varbinary')
				""", Integer.class);
		assertThat(binaryColumns).isZero();
		// 글이 들어갈 수 있는 TEXT 칸(quotes.text 등)에도 OCR 글은 없다 (사용자가 고른 글귀만 저장)
		Integer quotesWithText = jdbc.queryForObject("select count(*) from quotes where text like ?", Integer.class,
				"%" + page.wordsOnLine(0).get(0).text() + "%");
		assertThat(quotesWithText).isZero();
	}

	/** 크기만 주장하는 PNG: 시그니처 + IHDR 청크. 본문(IDAT) 없음. */
	static byte[] pngHeaderOnly(int width, int height) {
		byte[] signature = { (byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n' };
		ByteBuffer ihdrBody = ByteBuffer.allocate(4 + 13);
		ihdrBody.put("IHDR".getBytes(StandardCharsets.US_ASCII));
		ihdrBody.putInt(width).putInt(height);
		ihdrBody.put((byte) 8); // bit depth
		ihdrBody.put((byte) 2); // RGB
		ihdrBody.put((byte) 0).put((byte) 0).put((byte) 0);
		CRC32 crc = new CRC32();
		crc.update(ihdrBody.array());
		ByteBuffer out = ByteBuffer.allocate(signature.length + 4 + ihdrBody.capacity() + 4);
		out.put(signature).putInt(13).put(ihdrBody.array()).putInt((int) crc.getValue());
		return out.array();
	}

}
