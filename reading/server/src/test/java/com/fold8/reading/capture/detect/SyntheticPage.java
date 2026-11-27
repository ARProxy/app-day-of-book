package com.fold8.reading.capture.detect;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.MemoryCacheImageOutputStream;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.ArrayList;
import java.util.List;

/**
 * 테스트용 합성 책 페이지. 바탕색 위에 "글자 줄" 모양의 검은 단어 상자를 그리고, 그 아래(글자보다 먼저) 형광 사각형과 밑줄을 얹는다.
 * 실제 하이라이트처럼 글자가 형광 위에 올라가므로 형광 띠는 글자 상자에 가려 끊긴다.
 *
 * <p>글자는 두 가지로 그린다. 기본은 단어마다 꽉 찬 검은 상자(형광 감지의 최악 조건). {@link Builder#strokeText()}를 켜면
 * 단어를 글자 칸으로 나눠 세로 획 1개 + 가로 획 2개(가운데·바닥)로 그린다 — 밑줄 감지가 글자의 가로 획을 밑줄로 잡지 않는지,
 * 글자 꼬리(세로 획)에 닿은 밑줄을 그래도 찾는지 보는 데 쓴다.
 *
 * <p>모든 결과는 메모리의 바이트 배열이다. 디스크에 쓰지 않는다 ({@link MemoryCacheImageOutputStream}).
 *
 * <pre>
 * byte[] png = SyntheticPage.builder(800, 600).highlight(1, 60, 420, SyntheticPage.YELLOW).underline(3, 60, 420).png();
 * </pre>
 */
public final class SyntheticPage {

	/** 전자책 앱의 노란 하이라이트에 가까운 색 (HSV S≈0.77). */
	public static final Color YELLOW = new Color(255, 235, 59);
	/** 연분홍 하이라이트 (S≈0.50). */
	public static final Color PINK = new Color(255, 128, 171);
	/** 연한 갈색 종이색 (wheat, S≈0.27). 형광으로 잡히면 안 된다. */
	public static final Color PAPER = new Color(245, 222, 179);
	/** 전자책 앱의 빨간 밑줄 색 (밝기 ≈0.37). */
	public static final Color RED_INK = new Color(229, 57, 53);

	public static final int MARGIN = 40;
	public static final int LINE_HEIGHT = 40;
	/** 글자 상자는 줄 안에서 위 11px부터 18px 높이. */
	public static final int TEXT_TOP_OFFSET = 11;
	public static final int TEXT_HEIGHT = 18;
	/** 형광은 줄 위아래 4px를 남기고 32px 높이. */
	public static final int HIGHLIGHT_INSET = 4;
	/** 기본 밑줄: 글자 바닥에서 3px 아래, 3px 두께. 다음 줄 글자 위까지 11px가 남는다. */
	public static final int UNDERLINE_GAP = 3;
	public static final int UNDERLINE_THICKNESS = 3;
	/** 획 글자 모드: 글자 칸 폭 13px + 칸 사이 5px, 획 두께 2px. 칸 사이 5px는 UnderlineDetector 기본 closeGap(3)보다 커야 한다. */
	static final int GLYPH_WIDTH = 13;
	static final int GLYPH_GAP = 5;
	static final int STROKE = 2;
	private static final int[] WORD_WIDTHS = {70, 45, 90, 60, 55, 80, 40};
	private static final int WORD_GAP = 10;

	record Highlight(int line, int fromX, int toX, Color color) {
		PixelRect rect() {
			int top = lineTop(line) + HIGHLIGHT_INSET;
			return new PixelRect(fromX, top, toX - fromX, LINE_HEIGHT - 2 * HIGHLIGHT_INSET);
		}
	}

	/**
	 * @param gap       글자 바닥과 선 윗변 사이 픽셀. 0이면 글자에 닿는다
	 * @param thickness 선 두께(픽셀)
	 * @param drop      왼쪽 끝에서 오른쪽 끝까지 내려가는 픽셀 수(기울어진 손 밑줄). 0이면 수평
	 */
	public record Underline(int line, int fromX, int toX, Color color, int gap, int thickness, int drop) {
		int top() {
			return textBottom(line) + gap;
		}

		/** 선 전체를 둘러싸는 사각형. 기울어진 선은 마지막 열의 내려간 양까지 포함한다. */
		PixelRect rect() {
			int span = toX - fromX;
			int maxDrop = drop == 0 ? 0 : (drop * (span - 1)) / span;
			return new PixelRect(fromX, top(), span, thickness + maxDrop);
		}
	}

	static int lineTop(int line) {
		return MARGIN + line * LINE_HEIGHT;
	}

	static int textBottom(int line) {
		return lineTop(line) + TEXT_TOP_OFFSET + TEXT_HEIGHT;
	}

	public static Builder builder(int width, int height) {
		return new Builder(width, height);
	}

	public static final class Builder {
		private final int width;
		private final int height;
		private Color background = Color.WHITE;
		private boolean drawText = true;
		private boolean solidLines = false;
		private boolean strokeText = false;
		private final List<Highlight> highlights = new ArrayList<>();
		private final List<Underline> underlines = new ArrayList<>();

		private Builder(int width, int height) {
			this.width = width;
			this.height = height;
		}

		public Builder background(Color color) {
			this.background = color;
			return this;
		}

		Builder withoutText() {
			this.drawText = false;
			return this;
		}

		/** 단어 사이 틈 없이 줄 전체를 한 상자로 칠한다 (형광 띠가 위아래로 완전히 갈리는 최악 조건). */
		Builder solidLines() {
			this.solidLines = true;
			return this;
		}

		/** 단어를 꽉 찬 상자 대신 글자 칸마다 세로 획 1개·가로 획 2개로 그린다. */
		public Builder strokeText() {
			this.strokeText = true;
			return this;
		}

		/** line번째 줄(0부터)의 x 구간 [fromX, toX)에 형광을 얹는다. */
		public Builder highlight(int line, int fromX, int toX, Color color) {
			highlights.add(new Highlight(line, fromX, toX, color));
			return this;
		}

		/** line번째 줄 글자 아래에 기본 검은 밑줄(3px 아래, 3px 두께, 수평)을 그린다. */
		public Builder underline(int line, int fromX, int toX) {
			return underline(new Underline(line, fromX, toX, Color.BLACK, UNDERLINE_GAP, UNDERLINE_THICKNESS, 0));
		}

		public Builder underline(Underline underline) {
			underlines.add(underline);
			return this;
		}

		/** 바탕 → 형광 → 밑줄 → 글자 순으로 그린다. */
		BufferedImage render() {
			BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
			Graphics2D g = image.createGraphics();
			try {
				g.setColor(background);
				g.fillRect(0, 0, width, height);
				for (Highlight h : highlights) {
					PixelRect r = h.rect();
					g.setColor(h.color());
					g.fillRect(r.x(), r.y(), r.width(), r.height());
				}
				for (Underline u : underlines) {
					drawUnderline(g, u);
				}
				if (drawText) {
					drawText(g);
				}
			}
			finally {
				g.dispose();
			}
			return image;
		}

		/** 기울어진 선은 열마다 1px 폭 사각형을 내려 그린다(계단 모양, 안티에일리어싱 없음). */
		private static void drawUnderline(Graphics2D g, Underline u) {
			g.setColor(u.color());
			int span = u.toX() - u.fromX();
			if (u.drop() == 0) {
				g.fillRect(u.fromX(), u.top(), span, u.thickness());
				return;
			}
			for (int x = u.fromX(); x < u.toX(); x++) {
				int dy = (u.drop() * (x - u.fromX())) / span;
				g.fillRect(x, u.top() + dy, 1, u.thickness());
			}
		}

		private void drawText(Graphics2D g) {
			g.setColor(Color.BLACK);
			for (WordBox word : wordBoxes()) {
				PixelRect r = word.rect();
				if (strokeText && !solidLines) {
					drawStrokeWord(g, r.x(), r.y(), r.width());
				}
				else {
					g.fillRect(r.x(), r.y(), r.width(), r.height());
				}
			}
		}

		/**
		 * 그려지는 단어 상자 목록, 읽는 순서(위 줄부터, 왼쪽부터). OCR이 돌려줄 단어 좌표의 대역이다.
		 * 글자 텍스트는 {@code "w<줄>-<줄 안 순서>"}. {@link #solidLines()}면 줄마다 상자 하나.
		 */
		public List<WordBox> wordBoxes() {
			List<WordBox> words = new ArrayList<>();
			int line = 0;
			for (int top = lineTop(0); top + LINE_HEIGHT <= height - MARGIN; top += LINE_HEIGHT, line++) {
				int textTop = top + TEXT_TOP_OFFSET;
				if (solidLines) {
					words.add(new WordBox("w" + line + "-0", new PixelRect(MARGIN, textTop, width - 2 * MARGIN, TEXT_HEIGHT)));
					continue;
				}
				int x = MARGIN;
				int wordIndex = line; // 줄마다 단어 폭 패턴을 어긋나게
				int i = 0;
				while (true) {
					int w = WORD_WIDTHS[wordIndex % WORD_WIDTHS.length];
					if (x + w > width - MARGIN) {
						break;
					}
					words.add(new WordBox("w" + line + "-" + i, new PixelRect(x, textTop, w, TEXT_HEIGHT)));
					x += w + WORD_GAP;
					wordIndex++;
					i++;
				}
			}
			return words;
		}

		/** line번째 줄의 단어 상자만. */
		public List<WordBox> wordsOnLine(int line) {
			String prefix = "w" + line + "-";
			return wordBoxes().stream().filter(w -> w.text().startsWith(prefix)).toList();
		}

		/** 단어 폭 안에 글자 칸을 늘어놓고, 칸마다 왼쪽 세로 획·가운데 가로 획·바닥 가로 획을 그린다. */
		private static void drawStrokeWord(Graphics2D g, int x, int textTop, int wordWidth) {
			for (int cx = x; cx + GLYPH_WIDTH <= x + wordWidth; cx += GLYPH_WIDTH + GLYPH_GAP) {
				g.fillRect(cx, textTop, STROKE, TEXT_HEIGHT);
				g.fillRect(cx + STROKE, textTop + TEXT_HEIGHT / 2 - STROKE / 2, GLYPH_WIDTH - STROKE, STROKE);
				g.fillRect(cx + STROKE, textTop + TEXT_HEIGHT - STROKE, GLYPH_WIDTH - STROKE, STROKE);
			}
		}

		public List<PixelRect> highlightRects() {
			return highlights.stream().map(Highlight::rect).toList();
		}

		List<PixelRect> underlineRects() {
			return underlines.stream().map(Underline::rect).toList();
		}

		public byte[] png() {
			return encode(render(), "png", null);
		}

		public byte[] jpeg(float quality) {
			return encode(render(), "jpeg", quality);
		}
	}

	/** ImageIO.write는 기본으로 임시 파일 캐시를 쓰므로 메모리 스트림으로 직접 인코딩한다. */
	public static byte[] encode(BufferedImage image, String format, Float jpegQuality) {
		ImageWriter writer = ImageIO.getImageWritersByFormatName(format).next();
		ByteArrayOutputStream bytes = new ByteArrayOutputStream();
		try (MemoryCacheImageOutputStream out = new MemoryCacheImageOutputStream(bytes)) {
			writer.setOutput(out);
			ImageWriteParam param = writer.getDefaultWriteParam();
			if (jpegQuality != null) {
				param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
				param.setCompressionQuality(jpegQuality);
			}
			writer.write(null, new IIOImage(image, null, null), param);
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
		finally {
			writer.dispose();
		}
		return bytes.toByteArray();
	}

}
