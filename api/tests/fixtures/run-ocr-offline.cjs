// Runs the real OCR engine in a separate process, used together with block-network.cjs.
const fs = require("node:fs");
const path = require("node:path");
require("ts-node").register({ transpileOnly: true });

async function main() {
  const engine = require("../../src/engines/ocrEngine.ts");
  let networkBlocked = false;
  try {
    await fetch("https://example.com");
  } catch (err) {
    networkBlocked = err.message === "NETWORK_BLOCKED";
  }
  const text = await engine.recognize(fs.readFileSync(path.join(__dirname, "spanish.png")));
  await engine.terminate();
  process.stdout.write(JSON.stringify({ text, networkBlocked }), () => process.exit(0));
}

main().catch((err) => {
  process.stderr.write(String(err), () => process.exit(1));
});
