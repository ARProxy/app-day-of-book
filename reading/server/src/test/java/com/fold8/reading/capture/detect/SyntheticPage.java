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
 * 테스트용 합성 책 페이지. 바탕색 위에 "글자 줄" 모양의 검은 단어 상자를 그리고, 그 아래(글자보다 먼저) 형광 사각형을 얹는다.
 * 실제 하이라이트처럼 글자가 형광 위에 올라가므로 형광 띠는 글자 상자에 가려 끊긴다.
 *
 * <p>모든 결과는 메모리의 바이트 배열이다. 디스크에 쓰지 않는다 ({@link MemoryCacheImageOutputStream}).
 *
 * <pre>
 * byte[] png = SyntheticPage.builder(800, 600).highlight(1, 60, 420, SyntheticPage.YELLOW).png();
 * </pre>
 */
final class SyntheticPage {

	/** 전자책 앱의 노란 하이라이트에 가까운 색 (HSV S≈0.77). */
	static final Color YELLOW = new Color(255, 235, 59);
	/** 연분홍 하이라이트 (S≈0.50). */
	static final Color PINK = new Color(255, 128, 171);
	/** 연한 갈색 종이색 (wheat, S≈0.27). 형광으로 잡히면 안 된다. */
	static final Color PAPER = new Color(245, 222, 179);

	static final int MARGIN = 40;
	static final int LINE_HEIGHT = 40;
	/** 글자 상자는 줄 안에서 위 11px부터 18px 높이. */
	static final int TEXT_TOP_OFFSET = 11;
	static final int TEXT_HEIGHT = 18;
	/** 형광은 줄 위아래 4px를 남기고 32px 높이. */
	static final int HIGHLIGHT_INSET = 4;
	private static final int[] WORD_WIDTHS = {70, 45, 90, 60, 55, 80, 40};
	private static final int WORD_GAP = 10;

	record Highlight(int line, int fromX, int toX, Color color) {
		PixelRect rect() {
			int top = lineTop(line) + HIGHLIGHT_INSET;
			return new PixelRect(fromX, top, toX - fromX, LINE_HEIGHT - 2 * HIGHLIGHT_INSET);
		}
	}

	static int lineTop(int line) {
		return MARGIN + line * LINE_HEIGHT;
	}

	static Builder builder(int width, int height) {
		return new Builder(width, height);
	}

	static final class Builder {
		private final int width;
		private final int height;
		private Color background = Color.WHITE;
		private Color textColor = Color.BLACK;
		private boolean drawText = true;
		private boolean solidLines = false;
		private final List<Highlight> highlights = new ArrayList<>();

		private Builder(int width, int height) {
			this.width = width;
			this.height = height;
		}

		Builder background(Color color) {
			this.background = color;
			return this;
		}

		Builder textColor(Color color) {
			this.textColor = color;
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

		/** line번째 줄(0부터)의 x 구간 [fromX, toX)에 형광을 얹는다. */
		Builder highlight(int line, int fromX, int toX, Color color) {
			highlights.add(new Highlight(line, fromX, toX, color));
			return this;
		}

		/** 바탕 → 형광 → 글자 순으로 그린다. */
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
				if (drawText) {
					g.setColor(textColor);
					int line = 0;
					for (int top = lineTop(0); top + LINE_HEIGHT <= height - MARGIN; top += LINE_HEIGHT, line++) {
						if (solidLines) {
							g.fillRect(MARGIN, top + TEXT_TOP_OFFSET, width - 2 * MARGIN, TEXT_HEIGHT);
							continue;
						}
						int x = MARGIN;
						int wordIndex = line; // 줄마다 단어 폭 패턴을 어긋나게
						while (true) {
							int w = WORD_WIDTHS[wordIndex % WORD_WIDTHS.length];
							if (x + w > width - MARGIN) {
								break;
							}
							g.fillRect(x, top + TEXT_TOP_OFFSET, w, TEXT_HEIGHT);
							x += w + WORD_GAP;
							wordIndex++;
						}
					}
				}
			}
			finally {
				g.dispose();
			}
			return image;
		}

		List<PixelRect> highlightRects() {
			return highlights.stream().map(Highlight::rect).toList();
		}

		byte[] png() {
			return encode(render(), "png", null);
		}

		byte[] jpeg(float quality) {
			return encode(render(), "jpeg", quality);
		}
	}

	/** ImageIO.write는 기본으로 임시 파일 캐시를 쓰므로 메모리 스트림으로 직접 인코딩한다. */
	static byte[] encode(BufferedImage image, String format, Float jpegQuality) {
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
