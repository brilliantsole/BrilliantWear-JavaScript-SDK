// After tsdown (npm run build): the finishing touches to the type declarations
// - build/node/brilliantwear.d.cts, for require(): the same as the ES module's
// - build/umd/brilliantwear.d.ts: the <script> build's global BW (the browser build's types)
// - a reference to Web Bluetooth's types (@types/web-bluetooth, a dependency), which TypeScript doesn't have built in:
//   without it, a project that type-checks its libraries (skipLibCheck: false) would fail on BluetoothDevice...

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const build = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "build");
fs.copyFileSync(path.join(build, "node", "brilliantwear.d.ts"), path.join(build, "node", "brilliantwear.d.cts"));

fs.writeFileSync(
  path.join(build, "umd", "brilliantwear.d.ts"),
  `// The global BW that build/umd/brilliantwear(.min).js sets: the browser build's types.
// In a page's script, for editor types: /// <reference types="brilliantwear/umd" />
export * from "../browser/brilliantwear.js";
export as namespace BW;
`,
);

const reference = '/// <reference types="web-bluetooth" />\n';
for (const file of ["browser/brilliantwear.d.ts", "node/brilliantwear.d.ts", "node/brilliantwear.d.cts"]) {
  const filePath = path.join(build, file);
  const text = fs.readFileSync(filePath, "utf8");
  if (!text.startsWith(reference)) {
    fs.writeFileSync(filePath, reference + text);
  }
}
console.log("type declarations finished");
