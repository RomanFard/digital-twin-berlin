import { cpSync, mkdirSync, existsSync } from "node:fs";
import path from "node:path";

const src = path.join(process.cwd(), "node_modules", "cesium", "Build", "Cesium");
const dest = path.join(process.cwd(), "public", "cesium");

if (!existsSync(src)) {
  console.error("Cesium build not found at", src);
  process.exit(1);
}

mkdirSync(dest, { recursive: true });
cpSync(src, dest, { recursive: true });
console.log("Copied Cesium assets to", dest);