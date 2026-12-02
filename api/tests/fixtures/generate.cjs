// Regenerates the sample images used by the integration tests: node tests/fixtures/generate.cjs
const path = require("node:path");
const sharp = require("sharp");

function page(lines) {
  const rows = lines.map((line, i) => `<text x="30" y="${70 + i * 60}">${line}</text>`).join("");
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="260"><rect width="100%" height="100%" fill="white"/>` +
      `<g font-family="Arial" font-size="34" fill="black">${rows}</g></svg>`,
  );
}

const spanish = page(["El niño pequeño comió piñata", "¿Cuántos años tiene la señora?", "La canción terminó mañana"]);
const english = page(["The quick brown fox jumps", "over the lazy dog every day", "Optical character recognition"]);

async function main() {
  await sharp(spanish).png().toFile(path.join(__dirname, "spanish.png"));
  await sharp(english).png().toFile(path.join(__dirname, "english.png"));
  // Stored rotated 90° counterclockwise, with EXIF orientation 6 to display it upright
  const rotated = await sharp(english).rotate(270).png().toBuffer();
  await sharp(rotated).jpeg({ quality: 95 }).withMetadata({ orientation: 6 }).toFile(path.join(__dirname, "rotated.jpg"));
}

main();
