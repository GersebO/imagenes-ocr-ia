import { cleanText } from "../../../src/utils/cleanText";

const LINE_SEPARATOR = String.fromCharCode(0x2028);

describe("cleanText", () => {
  it("trims the text and the end of every line", () => {
    expect(cleanText("  \n\n Hola   \nmundo  \n\n")).toBe("Hola\nmundo");
  });

  it("collapses repeated spaces and tabs inside a line", () => {
    expect(cleanText("uno    dos\t\ttres")).toBe("uno dos tres");
  });

  it("collapses several empty lines into one", () => {
    expect(cleanText("a\n\n\n \n\nb")).toBe("a\n\nb");
  });

  it("unifies line breaks and removes control characters", () => {
    expect(cleanText(`a\r\nb\rc\x00\x07d\fe${LINE_SEPARATOR}f`)).toBe("a\nb\ncd\ne\nf");
  });

  it("does not alter words, accents or punctuation", () => {
    const text = "¿Qué año? ¡Mañana! pingüino-azul, 3,5 %";
    expect(cleanText(text)).toBe(text);
  });

  it("returns an empty string when there is only whitespace", () => {
    expect(cleanText(" \n\t\n ")).toBe("");
  });
});
