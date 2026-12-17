import { cpSync, mkdirSync, existsSync, createWriteStream } from "node:fs";
import { spawn } from "node:child_process";
import { resolve } from "node:path";

const fe = resolve(import.meta.dirname, "..");
const ckpt = resolve(fe, "qa/v2.0-checkpoint");
const ckpt21 = resolve(fe, "qa/v2.1-checkpoint");

function saveCheckpoint(target, label) {
  if (!existsSync(target)) {
    mkdirSync(resolve(target, "src"), { recursive: true });
    mkdirSync(resolve(target, "tests"), { recursive: true });
    cpSync(resolve(fe, "src"), resolve(target, "src"), { recursive: true });
    cpSync(resolve(fe, "tests"), resolve(target, "tests"), { recursive: true });
    for (const f of ["index.html", "package.json", "vite.config.js", "README.md", "PROGRESS.md"]) {
      cpSync(resolve(fe, f), resolve(target, f));
    }
    console.log(`[checkpoint] Saved frontend ${label} snapshot`);
  }
}

saveCheckpoint(ckpt, "v2.0");
saveCheckpoint(ckpt21, "v2.1");

function run(args, extraEnv = {}, logPath = null) {
  console.log("[runner] exec:", args.join(" "));
  if (!logPath) {
    const child = spawn(process.execPath, args, {
      cwd: fe,
      env: { ...process.env, ...extraEnv },
      stdio: "inherit",
    });
    child.on("exit", (code) => process.exit(code ?? 1));
    return;
  }
  mkdirSync(resolve(fe, "qa/v2.2"), { recursive: true });
  const log = createWriteStream(resolve(fe, logPath), { flags: "w" });
  log.write("[runner] exec: " + args.join(" ") + "\n");
  const child = spawn(process.execPath, args, {
    cwd: fe,
    env: { ...process.env, ...extraEnv },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (d) => {
    process.stdout.write(d);
    log.write(d);
  });
  child.stderr.on("data", (d) => {
    process.stderr.write(d);
    log.write(d);
  });
  child.on("exit", (code) => {
    log.end("[runner] exit: " + code + "\n", () => process.exit(code ?? 1));
  });
}

const cmd = process.argv[2] || "test";
if (cmd === "test") {
  run(["--test", "tests/science.test.mjs", "tests/insights.test.mjs", "src/data.test.mjs"]);
} else if (cmd === "test-base") {
  run(["--test", "tests/science.test.mjs", "src/data.test.mjs"]);
} else if (cmd === "build") {
  run(["node_modules/vite/bin/vite.js", "build"]);
} else if (cmd === "qa-before-smoke") {
  run(["tests/browser.mjs", "--smoke"], { LINGUAGRAPH_QA_DIR: "qa/v2.1/before" });
} else if (cmd === "qa-before") {
  run(["tests/browser.mjs"], { LINGUAGRAPH_QA_DIR: "qa/v2.1/before" });
} else if (cmd === "qa-after-smoke") {
  run(["tests/browser.mjs", "--smoke"], { LINGUAGRAPH_QA_DIR: "qa/v2.1/after" });
} else if (cmd === "qa-after") {
  run(["tests/browser.mjs"], { LINGUAGRAPH_QA_DIR: "qa/v2.1/after" });
} else if (cmd === "qa-after-record") {
  run(["tests/browser.mjs", "--record"], { LINGUAGRAPH_QA_DIR: "qa/v2.1/after" });
} else if (cmd === "qa-v22-smoke" || cmd === "verify-smoke") {
  run(["tests/browser.mjs", "--smoke"], { LINGUAGRAPH_QA_DIR: "qa/v2.2/after" }, "qa/v2.2/qa.log");
} else if (cmd === "qa-v22" || cmd === "verify") {
  run(["tests/browser.mjs"], { LINGUAGRAPH_QA_DIR: "qa/v2.2/after" }, "qa/v2.2/qa.log");
} else if (cmd === "qa-v22-record" || cmd === "verify-record") {
  run(["tests/browser.mjs", "--record"], { LINGUAGRAPH_QA_DIR: "qa/v2.2/after" }, "qa/v2.2/qa.log");
} else if (cmd === "preview") {
  run(["node_modules/vite/bin/vite.js", "preview", "--host", "127.0.0.1", "--port", "4174", "--strictPort"]);
}
