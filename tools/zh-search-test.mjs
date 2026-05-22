/**
 * Chinese search regression: index sample HTML with pagefind_extended, query via pagefind JS API.
 * Usage: node tools/zh-search-test.mjs [path-to-pagefind_extended.exe]
 */
import fs from "fs";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";
import { spawnSync } from "child_process";
import http from "http";
import { createReadStream } from "fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const blogRoot = process.env.BLOG_ROOT || "e:/Github/elmagnificogi.github.io";
const pfExe =
  process.argv[2] ||
  path.join(
    blogRoot,
    "node_modules/@pagefind/windows-x64/bin/pagefind_extended.exe"
  );

const samples = [
  {
    file: "ogilvy.html",
    title: "奥美品牌定位有感",
    body: `之前参与了一下奥美的品牌定位会议，感觉还挺有意思的。奥美（Ogilvy）是全球知名的营销传播集团。
区分清楚老板、公司和公司品牌这几个概念。第一课主要就是摸底，确认好公司内大家的诉求是什么。`,
    queries: [
      "奥美",
      "品牌定位",
      "公司品牌",
      "营销传播",
      "奥美品牌定位",
      "第一课",
      "摸底",
    ],
  },
  {
    file: "travel.html",
    title: "天津自驾游",
    body: `天津自驾游 V1国际赛车场、张园、演出、相声、包子。周末自驾出发，晚上听相声吃包子。`,
    queries: ["天津", "自驾游", "相声", "张园", "天津自驾游", "国际赛车场"],
  },
];

const siteDir = path.join(root, "test-site-zh");
const pagefindOut = path.join(siteDir, "pagefind");

function writeSite() {
  fs.rmSync(siteDir, { recursive: true, force: true });
  for (const s of samples) {
    const dir = path.join(siteDir, path.basename(s.file, ".html"));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, "index.html"),
      `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>${s.title}</title></head>
<body><main data-pagefind-body><h1 data-pagefind-meta="title">${s.title}</h1><p>${s.body}</p></main></body></html>`
    );
  }
}

function runIndex() {
  const r = spawnSync(
    pfExe,
    ["--site", siteDir, "--force-language", "zh-cn", "--include-characters", "+#._-"],
    {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  if (r.status !== 0) {
    console.error(r.stderr || r.stdout);
    throw new Error(`pagefind index failed (${r.status})`);
  }
}

function startStaticServer(rootDir) {
  const types = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json",
    ".pf_meta": "application/octet-stream",
  };
  return new Promise((resolve) => {
    const root = path.resolve(rootDir);
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      const rel = urlPath.replace(/^\//, "").split("/").join(path.sep);
      const filePath = path.resolve(root, rel);
      if (!filePath.startsWith(root)) {
        res.writeHead(403);
        res.end();
        return;
      }
      const ext = path.extname(filePath);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end();
        return;
      }
      res.writeHead(200, {
        "Content-Type": types[ext] || "application/octet-stream",
      });
      createReadStream(filePath).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}/` });
    });
  });
}

async function runSearch() {
  const { createRequire } = await import("module");
  const require = createRequire(import.meta.url);
  const pfDir = path.join(pagefindOut);
  const entry = path.join(pfDir, "pagefind.js");
  if (!fs.existsSync(entry)) {
    throw new Error(`Missing ${entry} after index`);
  }
  const { server, baseUrl } = await startStaticServer(siteDir);
  const pagefind = require(entry);
  const basePath = `${baseUrl}pagefind/`;
  await pagefind.init({ basePath });
  await pagefind.options({ basePath, baseUrl });

  let failed = 0;
  for (const s of samples) {
    for (const q of s.queries) {
      const res = await pagefind.search(q);
      const n = res?.results?.length ?? 0;
      const ok = n > 0 && res.results.some((r) => r.url.includes(s.file.replace(".html", "")));
      if (!ok) {
        failed++;
        console.log(`FAIL [${s.file}] q="${q}" -> ${n} results`);
      } else {
        console.log(`OK   [${s.file}] q="${q}"`);
      }
    }
  }
  server.close();
  return failed;
}

writeSite();
console.log("Indexing with", pfExe);
runIndex();
const failed = await runSearch();
process.exit(failed > 0 ? 1 : 0);
