import { describe, expect, it } from "vitest";
import { stripTextFences } from "../../../src/utils/aiText";

describe("stripTextFences", () => {
  it("removes a ```text wrapper and keeps the content", () => {
    expect(stripTextFences("```text\n## Título\n\nUno\n```")).toBe("## Título\n\nUno");
  });

  it("removes several text and markdown blocks mixed with prose", () => {
    const raw = "Intro\n\n```markdown\n- uno\n```\n\n~~~TXT\ndos\n~~~";
    expect(stripTextFences(raw)).toBe("Intro\n\n- uno\n\ndos");
  });

  it("removes a bare fence only when it wraps the whole answer", () => {
    expect(stripTextFences("```\nhola\n```")).toBe("hola");
    expect(stripTextFences("Comando:\n```\nls -la\n```")).toBe("Comando:\n```\nls -la\n```");
  });

  it("keeps real code blocks, also inside a text wrapper", () => {
    expect(stripTextFences("```python\nprint(1)\n```")).toBe("```python\nprint(1)\n```");
    expect(stripTextFences("```markdown\nCódigo:\n```js\nlet a\n```\n```")).toBe("Código:\n```js\nlet a\n```");
  });

  it("removes the opening fence of a truncated answer", () => {
    expect(stripTextFences("```text\nrespuesta cortada")).toBe("respuesta cortada");
  });

  it("leaves text without fences untouched and returns empty for empty fences", () => {
    expect(stripTextFences("Usa ``` en línea")).toBe("Usa ``` en línea");
    expect(stripTextFences("```text\n```")).toBe("");
  });

  it("keeps a code block without language nested in a markdown wrapper", () => {
    expect(stripTextFences("```markdown\nCódigo:\n```\nls -la\n```\nfin\n```")).toBe("Código:\n```\nls -la\n```\nfin");
  });

  it("does not collapse blank lines inside the content", () => {
    const code = "```python\na = 1\n\n\n\nb = 2\n```";
    expect(stripTextFences(code)).toBe(code);
  });
});
