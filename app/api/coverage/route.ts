// 収録件数の表のデータを、スプレッドシート（Google Apps Script）から取り出して返す
// ブラウザは Apps Script に直接つながず、ここを経由（Cloudflare にキャッシュできる・Apps Script の遅さを利用者に見せない）。
//
//   /api/coverage … { rows: [{ type, route, pref, section, count, updated }, …] }（順番はシートのまま）

const COVERAGE_URL =
  'https://script.google.com/macros/s/AKfycbwbwUk6sBOxgscCDHseFjenhRr0B8W8cOD734i8PGBsZJIrrH15KkOpVDq-Bx5fSWqdhw/exec';
const CACHE_SECONDS = 600; // 10分（シートを直してから、サイトに反映されるまでの目安）

interface CoverageRow {
  type: string;
  route: string;
  pref: string | null;
  section: string | null;
  count: number | null;
  updated: string | null;
}

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v : null);

// 受け取ったデータから、必要な項目だけを、決まった型で取り出す（想定外の項目は、ここで落とす）
function clean(data: any): CoverageRow[] {
  if (!data || !Array.isArray(data.rows)) throw new Error(typeof data?.error === 'string' ? data.error : '形式が正しくありません');
  const rows: CoverageRow[] = [];
  for (const r of data.rows) {
    const type = str(r?.type);
    const route = str(r?.route);
    if (!type || !route) continue;
    rows.push({
      type,
      route,
      pref: str(r?.pref),
      section: str(r?.section),
      count: typeof r?.count === 'number' && Number.isFinite(r.count) ? r.count : null,
      updated: str(r?.updated),
    });
  }
  return rows;
}

function respond(body: string, opts: { hit?: boolean; status?: number } = {}): Response {
  const status = opts.status ?? 200;
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': status === 200 ? `public, max-age=${CACHE_SECONDS}` : 'no-store',
      'X-Cache': opts.hit ? 'HIT' : 'MISS',
    },
  });
}

export async function GET(request: Request) {
  // 独自ドメイン（aokanban.com）でだけ効く。ローカルや workers.dev の試験版では、毎回 Apps Script に取りに行く
  const cache: Cache | undefined = typeof caches !== 'undefined' ? (caches as any).default : undefined;
  const cacheReq = new Request(`${new URL(request.url).origin}/__cache/coverage`);

  if (cache) {
    const hit = await cache.match(cacheReq);
    if (hit) return respond(await hit.text(), { hit: true });
  }

  try {
    const res = await fetch(COVERAGE_URL, { redirect: 'follow', signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`Apps Script ${res.status}`);
    const body = JSON.stringify({ rows: clean(await res.json()) });
    if (cache) {
      await cache.put(
        cacheReq,
        new Response(body, {
          headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${CACHE_SECONDS}` },
        }),
      );
    }
    return respond(body);
  } catch {
    return respond(JSON.stringify({ error: '収録件数を取得できませんでした' }), { status: 502 });
  }
}
