import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve, relative } from "node:path";

const backendRoot = resolve(import.meta.dirname, "../../backend");
const outDir = resolve(import.meta.dirname, "../qa/v2.1");
mkdirSync(outDir, { recursive: true });

function walk(dir, list = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, list);
    else if (entry.isFile()) list.push(full);
  }
  return list;
}

function capture() {
  const files = walk(backendRoot).sort();
  let totalBytes = 0;
  const entries = files.map((full) => {
    const buf = readFileSync(full);
    totalBytes += buf.length;
    const sha256 = createHash("sha256").update(buf).digest("hex");
    return {
      path: relative(backendRoot, full).replaceAll("\\", "/"),
      bytes: buf.length,
      sha256,
    };
  });
  const rootHash = createHash("sha256")
    .update(entries.map((e) => `${e.path}:${e.bytes}:${e.sha256}`).join("\n"))
    .digest("hex");
  return {
    captured_at: new Date().toISOString(),
    backend_root: "backend",
    file_count: entries.length,
    total_bytes: totalBytes,
    aggregate_sha256: rootHash,
    files: entries,
  };
}

const mode = process.argv[2] || "before";
const isV22 = mode === "final";
const targetDir = isV22 ? resolve(import.meta.dirname, "../qa/v2.2") : outDir;
mkdirSync(targetDir, { recursive: true });
const outFile = join(targetDir, `backend_integrity_${isV22 ? "after" : mode}.json`);
const snap = capture();
writeFileSync(outFile, JSON.stringify(snap, null, 2));
console.log(
  `[backend-integrity:${mode}] files=${snap.file_count} bytes=${snap.total_bytes} aggregate_sha256=${snap.aggregate_sha256}`,
);

if (mode === "after" || isV22) {
  const beforeFile = join(outDir, "backend_integrity_before.json");
  if (!existsSync(beforeFile)) {
    console.error("Missing backend_integrity_before.json");
    process.exit(2);
  }
  const before = JSON.parse(readFileSync(beforeFile, "utf8"));
  const beforeMap = new Map(before.files.map((f) => [f.path, f]));
  const afterMap = new Map(snap.files.map((f) => [f.path, f]));
  const added = snap.files.filter((f) => !beforeMap.has(f.path)).map((f) => f.path);
  const removed = before.files.filter((f) => !afterMap.has(f.path)).map((f) => f.path);
  const modified = snap.files
    .filter((f) => {
      const prev = beforeMap.get(f.path);
      return prev && (prev.sha256 !== f.sha256 || prev.bytes !== f.bytes);
    })
    .map((f) => f.path);

  const identical =
    before.aggregate_sha256 === snap.aggregate_sha256 &&
    added.length === 0 &&
    removed.length === 0 &&
    modified.length === 0;
  const diff = {
    verified_at: new Date().toISOString(),
    identical,
    before_aggregate_sha256: before.aggregate_sha256,
    after_aggregate_sha256: snap.aggregate_sha256,
    before_file_count: before.file_count,
    after_file_count: snap.file_count,
    added,
    removed,
    modified,
  };
  writeFileSync(join(targetDir, "backend_integrity_diff.json"), JSON.stringify(diff, null, 2));
  console.log(JSON.stringify(diff, null, 2));
  if (!identical) process.exit(1);
}
