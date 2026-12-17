// 서울 바탕 지도 벡터 타일 — 공공 SHP 로 구운 PMTiles 한 파일에서 z/x/y 타일을 꺼내 준다.
// 외부 지도 서버(브이월드·OSM)에 의존하지 않는다. 파일은 레포 밖에서 만들어 basemap/ 에 둔다(gitignore).
import { open, type FileHandle } from "node:fs/promises";
import path from "node:path";
import { PMTiles, type RangeResponse, type Source } from "pmtiles";

const FILE = process.env.BASEMAP_PMTILES ?? path.join(process.cwd(), "basemap", "seoul.pmtiles");

class LocalFile implements Source {
  private fh: Promise<FileHandle>;
  constructor(private p: string) { this.fh = open(p, "r"); }
  getKey() { return this.p; }
  async getBytes(offset: number, length: number): Promise<RangeResponse> {
    const buf = Buffer.alloc(length);
    const { bytesRead } = await (await this.fh).read(buf, 0, length, offset);
    return { data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + bytesRead) as ArrayBuffer };
  }
}

let pm: PMTiles | null = null;
const get = () => (pm ??= new PMTiles(new LocalFile(FILE)));

export async function GET(_: Request, { params }: { params: Promise<{ z: string; x: string; y: string }> }) {
  const { z, x, y } = await params;
  try {
    const t = await get().getZxy(+z, +x, +y.replace(/\.\w+$/, ""));
    if (!t) return new Response(null, { status: 204 });
    return new Response(t.data, {
      headers: { "content-type": "application/x-protobuf", "cache-control": "public, max-age=86400" },
    });
  } catch (e) {
    pm = null;
    return new Response(String(e), { status: 503 });
  }
}
