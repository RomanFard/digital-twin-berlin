import { NextRequest, NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ gem: string }> }
) {
  const { gem } = await params;
  if (!/^\d{3}$/.test(gem)) {
    return new NextResponse("Bad gem", { status: 400 });
  }
  const filePath = path.join(process.cwd(), "public", "data", "trees", `${gem}.json.gz.bin`);
  try {
    const buf = await readFile(filePath);
    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Length": String(buf.byteLength),
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
