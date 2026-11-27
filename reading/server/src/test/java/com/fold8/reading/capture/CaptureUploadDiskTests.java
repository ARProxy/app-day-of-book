package com.fold8.reading.capture;

import com.fold8.reading.TestcontainersConfiguration;
import com.fold8.reading.capture.detect.SyntheticPage;
import com.fold8.reading.toss.FakeTossUserClient;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.context.annotation.Import;
import tools.jackson.databind.json.JsonMapper;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * 업로드한 이미지가 디스크를 거치지 않는지 실제 Tomcat으로 본다 (MockMvc는 멀티파트 파싱을 흉내만 내서 못 본다).
 *
 * <p>검사 방법: 멀티파트 임시 폴더({@code spring.servlet.multipart.location})를 비어 있는 폴더로 두고, <b>요청을 처리하는 도중</b>
 * (OCR 가짜가 호출되는 순간) 그 폴더를 들여다본다. Tomcat은 요청이 끝나면 임시 파일을 지우므로 요청 뒤에 보는 사후 검사는 늘 통과하는 가짜 검사다
 * (D-I7c 리뷰 반려와 같은 이유). 그래서 두 컨텍스트를 돈다:
 * <ul>
 * <li>{@link InMemory}: 운영 설정({@code file-size-threshold=11MB})에서 폴더가 비어 있어야 한다.</li>
 * <li>{@link ThresholdZeroWritesDisk}: Boot 기본값({@code 0B})으로 돌리면 같은 검사가 임시 파일을 <b>실제로 잡는다</b> — 검사가 결함을 볼 수 있다는 증명.</li>
 * </ul>
 */
class CaptureUploadDiskTests {

	static final Path UPLOAD_DIR = Path.of(System.getProperty("java.io.tmpdir"), "fold8-capture-upload-" + UUID.randomUUID());

	/** Tomcat은 임시 폴더가 실제로 있어야 멀티파트를 파싱한다. 경로는 아래 두 컨텍스트가 {@code ${fold8.test.upload-dir}}로 읽는다. */
	@BeforeAll
	static void createUploadDir() throws IOException {
		Files.createDirectories(UPLOAD_DIR);
		System.setProperty("fold8.test.upload-dir", UPLOAD_DIR.toString());
	}

	static List<Path> listUploadDir() {
		try (Stream<Path> files = Files.list(UPLOAD_DIR)) {
			return files.toList();
		}
		catch (IOException e) {
			throw new IllegalStateException(e);
		}
	}

	/** 요청 처리 중(OCR 호출 시점)에 임시 폴더에 있던 파일 목록을 돌려준다. */
	static List<Path> uploadAndSnapshotTempDir(int port, JsonMapper json, ScriptedOcrClient ocr) throws Exception {
		HttpClient client = HttpClient.newHttpClient();
		String anonKey = "anon-" + UUID.randomUUID();
		HttpResponse<String> session = client.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/session"))
				.header("Content-Type", "application/json")
				.POST(HttpRequest.BodyPublishers.ofString("{\"authCode\":\"" + FakeTossUserClient.authCodeFor(anonKey) + "\"}"))
				.build(), HttpResponse.BodyHandlers.ofString());
		assertThat(session.statusCode()).isEqualTo(201);
		String token = json.readTree(session.body()).get("token").asString();

		List<Path> duringRequest = new ArrayList<>();
		ocr.reset();
		ocr.onCall(image -> duringRequest.addAll(listUploadDir()));

		byte[] png = SyntheticPage.builder(800, 600).highlight(1, 60, 400, SyntheticPage.YELLOW).png();
		String boundary = "----fold8" + UUID.randomUUID();
		HttpResponse<String> response = client.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/captures"))
				.header("Authorization", "Bearer " + token)
				.header("Content-Type", "multipart/form-data; boundary=" + boundary)
				.POST(HttpRequest.BodyPublishers.ofByteArray(multipartBody(boundary, "image", "page.png", png)))
				.build(), HttpResponse.BodyHandlers.ofString());
		assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
		assertThat(ocr.received()).hasSize(1);
		assertThat(ocr.received().get(0).bytes()).isEqualTo(png);
		return duringRequest;
	}

	static byte[] multipartBody(String boundary, String name, String filename, byte[] content) throws IOException {
		ByteArrayOutputStream out = new ByteArrayOutputStream();
		out.write(("--" + boundary + "\r\n" + "Content-Disposition: form-data; name=\"" + name + "\"; filename=\"" + filename + "\"\r\n"
				+ "Content-Type: image/png\r\n\r\n").getBytes(StandardCharsets.UTF_8));
		out.write(content);
		out.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
		return out.toByteArray();
	}

	@Nested
	@Import({ TestcontainersConfiguration.class, CaptureTestConfiguration.class })
	@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT, properties = { "app.capture.ocr-client=scripted",
			"spring.servlet.multipart.location=${fold8.test.upload-dir}" })
	class InMemory {

		@Value("${local.server.port}")
		int port;

		@Autowired
		JsonMapper json;

		@Autowired
		ScriptedOcrClient ocr;

		@Test
		void 운영_설정에서는_요청_처리_중에도_멀티파트_임시_폴더에_파일이_생기지_않는다() throws Exception {
			List<Path> duringRequest = uploadAndSnapshotTempDir(port, json, ocr);

			assertThat(duringRequest).as("업로드 이미지가 임시 파일로 디스크에 쓰이면 안 된다").isEmpty();
			assertThat(listUploadDir()).isEmpty();
		}

	}

	@Nested
	@Import({ TestcontainersConfiguration.class, CaptureTestConfiguration.class })
	@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT, properties = { "app.capture.ocr-client=scripted",
			"spring.servlet.multipart.location=${fold8.test.upload-dir}", "spring.servlet.multipart.file-size-threshold=0B" })
	class ThresholdZeroWritesDisk {

		@Value("${local.server.port}")
		int port;

		@Autowired
		JsonMapper json;

		@Autowired
		ScriptedOcrClient ocr;

		@Test
		void 검사의_유효성_Boot_기본값_0B로_돌리면_같은_검사가_임시_파일을_잡는다() throws Exception {
			List<Path> duringRequest = uploadAndSnapshotTempDir(port, json, ocr);

			assertThat(duringRequest).as("기본 설정은 업로드를 임시 파일로 쓴다 — 이것이 보이지 않으면 위 검사는 무의미하다").isNotEmpty();
			assertThat(listUploadDir()).as("요청이 끝나면 Tomcat이 지우므로 사후 검사로는 못 잡는다").isEmpty();
		}

	}

}
