import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "test-site-zh");
const samples = [
  { dir: "ogilvy", title: "奥美品牌定位有感", body: "奥美品牌定位会议，公司品牌概念。营销传播集团。" },
  { dir: "travel", title: "天津自驾游", body: "天津自驾游，相声包子，张园。" },
];

fs.rmSync(site, { recursive: true, force: true });
for (const s of samples) {
  const d = path.join(site, s.dir);
  fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(
    path.join(d, "index.html"),
    `<!DOCTYPE html><html lang="zh-CN"><body><main data-pagefind-body><h1 data-pagefind-meta="title">${s.title}</h1><p>${s.body}</p></main></body></html>`
  );
}
console.log("wrote", site);
