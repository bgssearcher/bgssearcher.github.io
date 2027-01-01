'use client';

import { IMAGE_BASE } from '../lib/constants';
import type { Sign, SignDetail } from '../lib/types';

// 画像がない／読み込めないときの絵（外部サイトに取りに行かず、ここに埋め込む）
const svgImage = (text: string) =>
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" fill="#eef2f5"/><text x="60" y="66" font-size="14" text-anchor="middle" fill="#999" font-family="sans-serif">${text}</text></svg>`,
  );
const PLACEHOLDER = svgImage('No Image');
const ERROR_IMAGE = svgImage('Error');

interface Props {
  sign: Sign;
  detail?: SignDetail; // カードを開いたあとに届く詳細（まだなら undefined）
  active: boolean;
  onClick: () => void;
  onOpenImage: (src: string) => void;
  onCopyLink: (id: string) => void;
  onCopyCoords: (text: string) => void;
}

// 距離の表示（1km未満はm、それ以上はkm）
function formatKm(km: number): string {
  if (km < 1) return `${Math.max(10, Math.round((km * 1000) / 10) * 10)} m`;
  return `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;
}

export default function DataCard({ sign, detail, active, onClick, onOpenImage, onCopyLink, onCopyCoords }: Props) {
  const thumb = sign.hasImage ? `${IMAGE_BASE}/view/${sign.imgCode}_view.jpg` : PLACEHOLDER;
  const full = sign.hasImage ? `${IMAGE_BASE}/folder/${sign.imgCode}.jpg` : PLACEHOLDER;

  let title = sign.roadName || '名称未設定';
  if (sign.roadType !== '国道' && sign.nickname) title += `（${sign.nickname}）`;

  const formalName = detail ? (detail.formalName ? sign.roadName + detail.formalName : sign.roadName || '-') : '…';

  return (
    <div
      id={'card-' + sign.id}
      className={'data-card' + (active ? ' active highlight' : '')}
      onClick={onClick}
    >
      <img
        className="card-img"
        src={thumb}
        loading="lazy"
        decoding="async"
        alt=""
        onError={(e) => {
          e.currentTarget.src = ERROR_IMAGE;
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (sign.hasImage) onOpenImage(full);
        }}
      />
      <div className="card-info">
        <h3 className="card-name">{title}</h3>
        <p className="card-address">{sign.address || '住所未設定'}</p>
        {sign.distKm !== undefined && <p className="card-distance">中心から {formatKm(sign.distKm)}</p>}

        {/* 詳細部分は active のときだけ CSS で表示される（元のまま） */}
        <div className="card-detail">
          <b>正式名称:</b> {formalName}
          <br />
          {sign.nickname && (
            <>
              <b>通称:</b> {sign.nickname}
              <br />
            </>
          )}
          <b>座標:</b> {sign.lat}, {sign.lng}
          <button
            type="button"
            title="座標をコピー"
            aria-label="座標をコピー"
            onClick={(e) => {
              e.stopPropagation();
              onCopyCoords(`${sign.lat}, ${sign.lng}`);
            }}
            style={{ background: 'none', border: 'none', padding: 6, margin: '-6px 0', verticalAlign: 'middle', cursor: 'pointer' }}
          >
            <img src="/img/coords_copy.svg" alt="" width={16} height={16} style={{ display: 'block' }} />
          </button>
          <br />
          <b>地名:</b> {detail ? detail.place || '-' : '…'}
          <br />
          <b>撮影日:</b> {detail ? detail.shotDate || '-' : '…'}
          <br />
          <div style={{ marginTop: 8, display: 'flex', gap: 16, alignItems: 'center' }}>
            <a
              href={`https://www.google.com/maps?q=${sign.lat},${sign.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              style={{ color: '#3498db', fontWeight: 'bold', textDecoration: 'underline' }}
            >
              Googleマップで開く
            </a>
            <a
              href="#"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (sign.hasImage) onCopyLink(sign.imgCode);
              }}
              style={{ color: '#3498db', fontWeight: 'bold', textDecoration: 'underline' }}
            >
              リンクをコピー
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
