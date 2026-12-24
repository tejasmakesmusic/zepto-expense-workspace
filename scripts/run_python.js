// Runs a Python command with whichever name this computer uses: PYTHON, the project's .venv, python3 or python.

const { existsSync } = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const ROOT = path.resolve(__dirname, "..");

function findPython() {
  const venv = process.platform === "win32"
    ? path.join(ROOT, ".venv", "Scripts", "python.exe")
    : path.join(ROOT, ".venv", "bin", "python");
  const candidates = [process.env.PYTHON, existsSync(venv) && venv, "python3", "python"].filter(Boolean);
  return candidates.find((name) => spawnSync(name, ["--version"]).status === 0);
}

if (require.main === module) {
  const python = findPython();
  if (!python) {
    console.error("Python 3.12 or newer was not found. Install it, or set PYTHON to its path.");
    process.exit(1);
  }
  const result = spawnSync(python, process.argv.slice(2), { cwd: ROOT, stdio: "inherit" });
  process.exit(result.status ?? 1);
}

module.exports = { findPython };
