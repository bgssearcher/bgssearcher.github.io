'use client';

import { useEffect, useRef, useState } from 'react';
import type * as LeafletTypes from 'leaflet';
import { INITIAL_CENTER, MIN_FETCH_ZOOM } from '../lib/constants';
import { parseUrl } from '../lib/signs';
import type { ViewInfo } from '../lib/geo';
import type { ClusterCell, MapTarget, NearSpec, Selection, Sign } from '../lib/types';

// CSS は npm パッケージから読み込む（元の ./lib/*.css の代わり）
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';

// ピンの一辺の大きさ（px）。白い枠は、この内側にある（枠の太さは、CSSの .custom-square-marker の border-width）
const MARKER_SIZE = 16;

interface Props {
  data: Sign[];
  cells: ClusterCell[];                    // 地図を引いたときの「まとまり」（数字つきの丸）
  selection: Selection | null;
  sidebarOpen: boolean;
  onMarkerClick: (id: string) => void;
  onViewChange: (view: ViewInfo) => void; // 地図が動き終わったときに、表示範囲とズームを知らせる
  fitNonce: number;                       // 変わるたびに、いま出ている看板が全部見えるよう地図を動かす（検索結果用）
  near: NearSpec | null;                   // 半径検索の条件（円を描く）
  nearNonce: number;                      // 変わるたびに、円が見えるよう地図を動かす
  pickMode: boolean;                      // true の間、地図をタップした場所を中心にする
  onPick: (lat: number, lng: number) => void;
  onToggleTool: () => void;               // 半径ボタンが押されたとき
  toolActive: boolean;                    // 半径パネルを開いているか（ボタンの色用）
  onCopyLink: () => void;                 // 条件のリンクをコピーするボタンが押されたとき
  linkReady: boolean;                     // コピーできる条件があるか（ボタンの濃さ用）
  onOpenCoverage: () => void;             // 収録件数のボタンが押されたとき
  target: MapTarget | null;               // 指定の場所へ地図を動かす（共有リンク・ランダム用）
}

export default function MapView({ data, cells, selection, sidebarOpen, onMarkerClick, onViewChange, fitNonce, target, near, nearNonce, pickMode, onPick, onToggleTool, toolActive, onCopyLink, linkReady, onOpenCoverage }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletTypes.Map | null>(null);
  const clusterRef = useRef<any>(null);
  const summaryRef = useRef<LeafletTypes.LayerGroup | null>(null); // 「まとまり」の丸を入れる層
  const nearLayerRef = useRef<LeafletTypes.LayerGroup | null>(null); // 半径検索の円を入れる層
  const LRef = useRef<typeof LeafletTypes | null>(null);
  const markersRef = useRef<Map<string, LeafletTypes.Marker>>(new Map());
  const selectedMarkerRef = useRef<LeafletTypes.Marker | null>(null);
  const zoomedFor = useRef<Selection | null>(null); // 同じ選択で何度も地図を動かさないための目印
  const iconsRef = useRef<{ normal: LeafletTypes.DivIcon; selected: LeafletTypes.DivIcon } | null>(null);
  const [ready, setReady] = useState(false);

  // 最新の値を、イベント内から参照するための入れ物
  const sidebarOpenRef = useRef(sidebarOpen);
  sidebarOpenRef.current = sidebarOpen;
  const onMarkerClickRef = useRef(onMarkerClick);
  onMarkerClickRef.current = onMarkerClick;
  const onViewChangeRef = useRef(onViewChange);
  onViewChangeRef.current = onViewChange;
  const dataRef = useRef(data);
  dataRef.current = data;
  const nearRef = useRef(near);
  nearRef.current = near;
  const pickModeRef = useRef(pickMode);
  pickModeRef.current = pickMode;
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;
  const onToggleToolRef = useRef(onToggleTool);
  onToggleToolRef.current = onToggleTool;
  const onCopyLinkRef = useRef(onCopyLink);
  onCopyLinkRef.current = onCopyLink;
  const onOpenCoverageRef = useRef(onOpenCoverage);
  onOpenCoverageRef.current = onOpenCoverage;

  // ---- 1. 地図を作る（ブラウザでだけ実行される） ----
  useEffect(() => {
    let cancelled = false;
    const initialView = parseUrl(window.location.search).view; // アドレスの地図の位置（先に読んでおく）

    (async () => {
      // Leaflet は window を使うので、サーバー側で読み込まれないよう useEffect の中で import する
      const L = ((await import('leaflet')) as any).default as typeof LeafletTypes;
      (window as any).L = L; // markercluster は グローバルの L を探すため
      await import('leaflet.markercluster');
      if (cancelled || !containerRef.current) return;
      LRef.current = L;
      const makeIcon = (selected: boolean) =>
        L.divIcon({
          className: 'custom-square-marker' + (selected ? ' selected' : ''),
          iconSize: [MARKER_SIZE, MARKER_SIZE],
          iconAnchor: [MARKER_SIZE / 2, MARKER_SIZE / 2],
        });
      iconsRef.current = { normal: makeIcon(false), selected: makeIcon(true) };

      const map = L.map(containerRef.current, { touchZoom: true, zoomControl: false }).setView(
        initialView ? ([initialView.lat, initialView.lng] as [number, number]) : INITIAL_CENTER,
        initialView ? initialView.zoom : MIN_FETCH_ZOOM,
      );
      L.control.zoom({ position: 'topright' }).addTo(map);
      const isMobile = window.innerWidth <= 768;
      L.control.scale({ imperial: false, position: isMobile ? 'topleft' : 'bottomright' }).addTo(map);

      L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png', {
        maxZoom: 18,
        opacity: 0.75,
        attribution: '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank">国土地理院</a>',
      }).addTo(map);

      const cluster = (L as any).markerClusterGroup({
        chunkedLoading: true,
        maxClusterRadius: 80,
        disableClusteringAtZoom: 11,
        animate: false,
        spiderfyOnMaxZoom: false,   // 放射状に広げる動作をやめる
        zoomToBoundsOnClick: false, // 標準のズームは使わず、下の自前の動きにする
      });
      // 数字の丸をタップしたら、最低1段階は拡大する
      cluster.on('clusterclick', (e: any) => {
        const t = Math.max(map.getBoundsZoom(e.layer.getBounds()), map.getZoom() + 1);
        map.setView(e.layer.getLatLng(), Math.min(t, 18));
      });
      cluster.addTo(map);
      clusterRef.current = cluster;
      summaryRef.current = L.layerGroup().addTo(map);
      nearLayerRef.current = L.layerGroup().addTo(map);

      // ---- 右上のツールバー（現在地・半径検索・リンクのコピーを、ひとつにつなげる） ----
      let tracking = false;
      let locMarker: LeafletTypes.CircleMarker | null = null;
      let locCircle: LeafletTypes.Circle | null = null;
      // 現在地ボタンの画像を、オン／オフで切り替える
      new Image().src = '/img/locate-on.svg'; // 先に読み込んでおく（切り替えのちらつき防止）
      const setLocateIcon = (on: boolean) => {
        const img = containerRef.current?.querySelector('.locate-icon') as HTMLImageElement | null;
        if (img) img.src = on ? '/img/locate-on.svg' : '/img/locate.svg';
      };
      const tools = new L.Control({ position: 'topright' });
      tools.onAdd = () => {
        const div = L.DomUtil.create('div', 'leaflet-bar leaflet-control map-tools');
        div.innerHTML =
          '<a class="locate-button" role="button" title="現在地を表示" aria-label="現在地を表示"><img class="locate-icon" src="/img/locate.svg" alt="" draggable="false"></a>' +
          '<a class="near-button" role="button" title="半径を指定して探す" aria-label="半径を指定して探す">' +
          '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#333333" stroke-width="2" stroke-linecap="round">' +
          '<circle cx="12" cy="12" r="9" stroke-dasharray="3 3"></circle>' +
          '<circle cx="12" cy="12" r="2" fill="#333333" stroke="none"></circle></svg></a>' +
          '<a class="link-button" role="button" title="いまの検索条件のリンクをコピー" aria-label="いまの検索条件のリンクをコピー">' +
          '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#333333" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>' +
          '<path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg></a>' +
          '<a class="record-button" role="button" title="収録件数を見る" aria-label="収録件数を見る"><img class="record-icon" src="/img/record.svg" alt="" draggable="false"></a>';
        L.DomEvent.disableClickPropagation(div);
        const locateBtn = div.querySelector('.locate-button') as HTMLElement;
        locateBtn.addEventListener('click', (e) => {
          e.preventDefault();
          if (!tracking) {
            map.locate({ setView: true, maxZoom: 16, watch: true, enableHighAccuracy: true });
            locateBtn.style.backgroundColor = '#ebf5fb';
            setLocateIcon(true);
          } else {
            map.stopLocate();
            locateBtn.style.backgroundColor = '#fff';
            setLocateIcon(false);
          }
          tracking = !tracking;
        });
        (div.querySelector('.near-button') as HTMLElement).addEventListener('click', (e) => {
          e.preventDefault();
          onToggleToolRef.current();
        });
        (div.querySelector('.link-button') as HTMLElement).addEventListener('click', (e) => {
          e.preventDefault();
          onCopyLinkRef.current();
        });
        (div.querySelector('.record-button') as HTMLElement).addEventListener('click', (e) => {
          e.preventDefault();
          onOpenCoverageRef.current();
        });
        return div;
      };
      tools.addTo(map);

      // ---- 地図の中心の十字（「地図の中心」を指定するときの目印） ----
      const cross = L.DomUtil.create('div', 'map-crosshair', map.getContainer());
      cross.setAttribute('aria-hidden', 'true');

      // 地図をタップして、中心を決めるとき
      map.on('click', (e: LeafletTypes.LeafletMouseEvent) => {
        if (pickModeRef.current) onPickRef.current(e.latlng.lat, e.latlng.lng);
      });

      map.on('locationfound', (e: LeafletTypes.LocationEvent) => {
        if (locMarker) map.removeLayer(locMarker);
        if (locCircle) map.removeLayer(locCircle);
        locMarker = L.circleMarker(e.latlng, { radius: 8, color: '#fff', weight: 2, fillColor: '#3498db', fillOpacity: 1 }).addTo(map);
        locCircle = L.circle(e.latlng, { radius: e.accuracy, color: '#3498db', weight: 1, fillColor: '#3498db', fillOpacity: 0.15 }).addTo(map);
      });
      map.on('locationerror', () => {
        alert('位置情報の取得に失敗しました。端末のGPS設定やブラウザの権限を確認してください。');
        tracking = false;
        const a = containerRef.current?.querySelector('.locate-button') as HTMLElement | null;
        if (a) a.style.backgroundColor = '#fff';
        setLocateIcon(false);
      });

      // 地図が動き終わるたびに、表示範囲とズームを知らせる
      const emitView = () => {
        const b = map.getBounds();
        onViewChangeRef.current({
          zoom: map.getZoom(),
          south: b.getSouth(),
          west: b.getWest(),
          north: b.getNorth(),
          east: b.getEast(),
        });
      };
      map.on('moveend', emitView);

      mapRef.current = map;
      setReady(true);
      emitView(); // 最初の表示範囲も知らせる
    })();

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      setReady(false);
    };
  }, []);

  // ---- 2. 表示するデータが変わったらマーカーを作り直す ----
  useEffect(() => {
    const L = LRef.current;
    const map = mapRef.current;
    const cluster = clusterRef.current;
    if (!ready || !L || !map || !cluster) return;

    const icons = iconsRef.current;
    if (!icons) return;

    cluster.clearLayers();
    markersRef.current.clear();
    selectedMarkerRef.current = null;

    const markers: LeafletTypes.Marker[] = [];
    for (const row of data) {
      const marker = L.marker([row.lat, row.lng], { icon: icons.normal });
      marker.on('click', () => onMarkerClickRef.current(row.id));
      markersRef.current.set(row.id, marker);
      markers.push(marker);
    }
    cluster.addLayers(markers);
  }, [ready, data]);

  // ---- 2a. 引いた地図の「まとまり」（数字つきの丸）を描く ----
  useEffect(() => {
    const L = LRef.current;
    const map = mapRef.current;
    const layer = summaryRef.current;
    if (!ready || !L || !map || !layer) return;

    layer.clearLayers();
    for (const c of cells) {
      // 見た目は、Leaflet.markercluster の標準（緑・黄・橙の丸）と同じ
      const size = c.cnt < 10 ? 'small' : c.cnt < 100 ? 'medium' : 'large';
      const icon = L.divIcon({
        html: `<div><span>${c.cnt}</span></div>`,
        className: `marker-cluster marker-cluster-${size}`,
        iconSize: [40, 40],
      });
      const m = L.marker([c.lat, c.lng], { icon });
      // タップしたら、その場所を中心に2段階拡大する
      m.on('click', () => map.setView([c.lat, c.lng], Math.min(map.getZoom() + 2, 18)));
      layer.addLayer(m);
    }
  }, [ready, cells]);

  // ---- 2b. 検索結果が来たときだけ、全部が見えるよう地図を動かす ----
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || fitNonce === 0) return;
    const rows = dataRef.current;
    if (rows.length === 0) return;
    map.stop();
    map.fitBounds(
      rows.map((r) => [r.lat, r.lng] as [number, number]),
      { padding: [30, 30] },
    );
  }, [ready, fitNonce]);

  // ---- 2c. 指定された場所へ地図を動かす（共有リンク・ランダム） ----
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !target) return;
    map.stop();
    map.setView([target.lat, target.lng], target.zoom, { animate: false });
    if (window.innerWidth <= 768 && sidebarOpenRef.current) {
      map.panBy([0, window.innerHeight * 0.18], { animate: false });
    }
  }, [ready, target]);

  // ---- 2d. 半径検索の円と中心を描く ----
  useEffect(() => {
    const L = LRef.current;
    const layer = nearLayerRef.current;
    if (!ready || !L || !layer) return;
    layer.clearLayers();
    if (!near) return;
    const C = '#0096d6'; // 円の色（地図の、オレンジ・茶・緑・黄と見分けやすい青）
    // 白い縁取り（どんな背景でも円の線が見えるように、下に太めの白い線を敷く）
    L.circle([near.lat, near.lng], {
      radius: near.km * 1000,
      color: '#ffffff',
      weight: 6,
      opacity: 0.85,
      fill: false,
      interactive: false,
    }).addTo(layer);
    L.circle([near.lat, near.lng], {
      radius: near.km * 1000,
      color: C,
      weight: 3,
      dashArray: '8 6',
      fillColor: C,
      fillOpacity: 0.07,
      interactive: false,
    }).addTo(layer);
    L.circleMarker([near.lat, near.lng], {
      radius: 6,
      color: '#ffffff',
      weight: 2,
      fillColor: C,
      fillOpacity: 1,
      interactive: false,
    }).addTo(layer);
  }, [ready, near]);

  // ---- 2e. 半径検索を始めたときだけ、円が見えるよう地図を動かす ----
  useEffect(() => {
    const L = LRef.current;
    const map = mapRef.current;
    if (!ready || !L || !map || nearNonce === 0) return;
    const n = nearRef.current;
    if (!n) return;
    const bounds = L.latLng(n.lat, n.lng).toBounds(n.km * 2000);
    const mobileOpen = window.innerWidth <= 768 && sidebarOpenRef.current;
    map.stop();
    map.fitBounds(bounds, {
      paddingTopLeft: [20, 20],
      paddingBottomRight: [20, mobileOpen ? Math.round(window.innerHeight * 0.4) : 20],
    });
  }, [ready, nearNonce]);

  // ---- 2f. 半径ボタンの色と、地図をタップして中心を決めるときのカーソル ----
  useEffect(() => {
    const a = containerRef.current?.querySelector('.near-button') as HTMLElement | null;
    if (a) a.classList.toggle('active', toolActive || !!near);
  }, [ready, toolActive, near]);

  useEffect(() => {
    containerRef.current?.classList.toggle('pick-mode', pickMode);
  }, [ready, pickMode]);

  // ---- 2g. コピーできる条件がないときは、リンクのボタンを薄くする ----
  useEffect(() => {
    const a = containerRef.current?.querySelector('.link-button') as HTMLElement | null;
    if (a) a.classList.toggle('inactive', !linkReady);
  }, [ready, linkReady]);

  // ---- 3. 選ばれた看板が変わったら、色を変えて、必要なら地図を動かす ----
  useEffect(() => {
    const map = mapRef.current;
    const cluster = clusterRef.current;
    if (!ready || !map || !cluster) return;
    const icons = iconsRef.current;
    if (!icons) return;

    selectedMarkerRef.current?.setIcon(icons.normal);
    selectedMarkerRef.current = null;
    if (!selection) return;

    const marker = markersRef.current.get(selection.id);
    if (!marker) return;
    marker.setIcon(icons.selected);
    selectedMarkerRef.current = marker;

    if (selection.source !== 'card') return;     // マーカー・共有リンク・ランダムは、ここでは動かさない
    if (zoomedFor.current === selection) return; // 範囲の取り直しで data だけ変わったときは動かさない
    zoomedFor.current = selection;

    // 看板を置きたい位置（ズーム16）にするための、地図の中心。スマホでリストが開いているときは、ピンを少し上に置く
    map.stop();
    const shift = window.innerWidth <= 768 && sidebarOpenRef.current ? window.innerHeight * 0.18 : 0;
    const want = map.unproject(map.project(marker.getLatLng(), 16).add([0, shift]), 16);
    // すでに置きたい位置にあるなら動かさない（動かすと、そのぶんさらに上へずれてしまう）
    const gap = map.getZoom() === 16 ? map.project(map.getCenter(), 16).distanceTo(map.project(want, 16)) : Infinity;
    if (gap >= 10) map.setView(want, 16);
  }, [ready, selection, data]);

  return <div id="map" ref={containerRef} />;
}
