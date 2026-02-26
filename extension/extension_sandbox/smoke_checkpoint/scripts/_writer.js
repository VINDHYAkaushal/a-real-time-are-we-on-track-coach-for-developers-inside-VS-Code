const fs = require("fs");
const path = require("path");

function writeUtf8(relPathFromProjectRoot, content) {
  const p = path.join(__dirname, "..", relPathFromProjectRoot);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content, "utf8");
  return p;
}

module.exports = { writeUtf8 };

