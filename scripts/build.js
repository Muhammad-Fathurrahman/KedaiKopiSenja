const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const output = path.join(root, "dist");
fs.mkdirSync(output, { recursive: true });
for (const entry of ["index.html", "css", "js", "img", "fonts"]) {
  fs.cpSync(path.join(root, entry), path.join(output, entry), { recursive: true });
}
console.log("Pratinjau statis siap di dist.");
