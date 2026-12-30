'use client';

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';

// 収録件数の1行（/api/coverage が返す。順番はスプレッドシートのまま）
interface CoverageRow {
  type: string;            // 種別（国道 / 東京都道 / その他 など）
  route: string;           // 路線名（「その他」は市町村名）
  pref: string | null;     // 都道府県
  section: string | null;  // 収録区間
  count: number | null;    // 枚数
  updated: string | null;  // 最終更新
}

interface Group {
  type: string;
  rows: CoverageRow[];
  total: number;
}

// 画面に出す見出し（シートの「種別」のままでよいものは、書かなくてよい）
const TITLES: Record<string, string> = { その他: 'その他（市区町村道等）' };

// 種別ごとに分ける。表を並べる順も、表の中の行の順も、シートに書いた順のまま
function groupRows(rows: CoverageRow[]): Group[] {
  const map = new Map<string, Group>();
  for (const r of rows) {
    let g = map.get(r.type);
    if (!g) {
      g = { type: r.type, rows: [], total: 0 };
      map.set(r.type, g);
    }
    g.rows.push(r);
    g.total += r.count ?? 0;
  }
  return Array.from(map.values());
}

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function CoverageModal({ open, onClose }: Props) {
  const [rows, setRows] = useState<CoverageRow[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const started = useRef(false); // 取りに行っている最中か、取れたか

  // 開いたときに、まだ持っていなければ取りに行く（いちど取れたら、開き直しても取り直さない）
  useEffect(() => {
    if (!open || rows !== null || started.current) return;
    started.current = true;
    setLoading(true);
    setError('');
    fetch('/api/coverage')
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok || !data || !Array.isArray(data.rows)) throw new Error((data && data.error) || '読み込めませんでした');
        setRows(data.rows as CoverageRow[]);
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : String(e));
        started.current = false; // 失敗したときは、次に開いたとき、もう一度取りに行く
      })
      .finally(() => setLoading(false));
  }, [open, rows]);

  // Esc キーで閉じる
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const groups = useMemo(() => (rows ? groupRows(rows) : []), [rows]);
  const total = useMemo(() => (rows ?? []).reduce((sum, r) => sum + (r.count ?? 0), 0), [rows]);

  return (
    <div
      className={'modal-overlay' + (open ? ' show' : '')}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-content coverage-modal">
        <div className="modal-header">
          <h2 style={{ margin: 0, fontSize: 20, color: '#2c3e50' }}>収録件数</h2>
          <span className="modal-close" onClick={onClose}>
            ×
          </span>
        </div>

        <div className="coverage-body">
          {loading && <div className="coverage-message">読み込み中…</div>}
          {!loading && error && <div className="coverage-message error">{error}。閉じてからもう一度開いてください</div>}
          {!loading && rows && rows.length === 0 && <div className="coverage-message">まだ登録がありません</div>}

          {rows && rows.length > 0 && (
            <>
              <p className="coverage-total">全{total}枚</p>
              {groups.map((g, i) => (
                <details key={g.type} className="cov-group" open={i === 0}>
                  <summary>
                    <span className="cov-title">{TITLES[g.type] ?? g.type}</span>
                    <span className="cov-sum">{g.total}枚</span>
                  </summary>
                  <table className="cov-table">
                    <thead>
                      <tr>
                        <th>路線名</th>
                        <th>収録区間</th>
                        <th className="num">枚数</th>
                        <th>最終更新</th>
                      </tr>
                    </thead>
                    <tbody>
                      {g.rows.map((r, j) => {
                        // 「その他」は、都道府県が変わるところに小見出しを入れる
                        const showPref = g.type === 'その他' && !!r.pref && r.pref !== g.rows[j - 1]?.pref;
                        return (
                          <Fragment key={j}>
                            {showPref && (
                              <tr className="cov-pref">
                                <th colSpan={4}>{r.pref}</th>
                              </tr>
                            )}
                            <tr>
                              <td>{r.route}</td>
                              <td>{r.section ?? ''}</td>
                              <td className="num">{r.count ?? ''}</td>
                              <td className="date">{r.updated ?? ''}</td>
                            </tr>
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </details>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
