// 地方 → 都道府県
export const REGION_MAP: Record<string, string[]> = {
  北海道東北: ['北海道', '青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県'],
  関東: ['茨城県', '栃木県', '群馬県', '埼玉県', '千葉県', '東京都', '神奈川県'],
  中部: ['新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県', '岐阜県', '静岡県', '愛知県'],
  近畿: ['三重県', '滋賀県', '京都府', '大阪府', '兵庫県', '奈良県', '和歌山県'],
  中国: ['鳥取県', '島根県', '岡山県', '広島県', '山口県'],
  四国: ['徳島県', '香川県', '愛媛県', '高知県'],
  九州沖縄: ['福岡県', '佐賀県', '長崎県', '熊本県', '大分県', '宮崎県', '鹿児島県', '沖縄県'],
};

// 詳細検索に表示する都道府県（データが増えたらここに足すだけ）
export const AVAILABLE_PREFS = [
  '埼玉県', '千葉県', '東京都', '神奈川県', '石川県', '山梨県', '岐阜県', '静岡県', '京都府',
];

// 詳細検索に表示する地方ボタン
export const AVAILABLE_REGIONS = ['関東', '中部', '近畿'];

export interface FeatureDef {
  value: string; // データの「特徴」列に含まれる文字
  label: string; // 画面表示
  img: string;   // public/img 内のファイル名
}

// 特徴チェックボックス（元のHTMLで1個ずつ書いていたものをデータ化）
export const FEATURE_GROUPS: { title: string; items: FeatureDef[] }[] = [
  {
    title: '《方向》',
    items: [
      { value: '0', label: '矢印なし', img: 'direction0.svg' },
      { value: '1', label: '1方向', img: 'direction1.svg' },
      { value: '2', label: '2方向', img: 'direction2.svg' },
      { value: '3', label: '3方向', img: 'direction3.svg' },
      { value: '4', label: '4方向', img: 'direction4.svg' },
      { value: '5', label: '5方向以上', img: 'direction5.svg' },
      { value: '十字', label: '十字路', img: 'crossroads.svg' },
      { value: '丁字', label: '丁字路', img: 't_jct.svg' },
      { value: 'カーブ', label: 'カーブ', img: 'curve.svg' },
      { value: 'ランプ', label: 'ランプ', img: 'ramp.svg' },
      { value: '線路', label: '線路', img: 'rail.svg' },
      { value: '橋梁', label: '橋梁', img: 'bridge.svg' },
      { value: '連名', label: '連名', img: 'consecutive.svg' },
      { value: '立体', label: '立体交差', img: 'gsi.svg' },
      { value: '変形', label: '変形交差点', img: 'special.svg' },
      { value: '赤矢', label: '赤矢印', img: 'red_arrow.svg' },
    ],
  },
  {
    title: '《形状》',
    items: [
      { value: '距離', label: '距離', img: 'distance.jpg' },
      { value: '分割', label: '車線別', img: 'lane.svg' },
      { value: 'シンボル', label: 'シンボル', img: 'symbol.jpg' },
      { value: '電光', label: '電光', img: 'shape3.jpg' },
      { value: '車高', label: '車高制限', img: 'height.svg' },
      { value: '車種', label: '車種制限', img: 'type.svg' },
      { value: '禁止', label: '進入禁止', img: 'keepout.svg' },
      { value: '指定', label: '指定方向以外進行禁止', img: 'dir_spec.svg' },
      { value: '信号', label: '信号', img: 'signal.svg' },
      { value: '国駅', label: '駅(国鉄型)', img: 'station.svg' },
      { value: '汎駅', label: '駅', img: 'station2.svg' },
      { value: '修正', label: '修正跡', img: 'revision.svg' },
      { value: 'ツートン', label: 'ツートン', img: 'two-tone.svg' },
      { value: '角丸', label: '角丸', img: 'rounded_corners.svg' },
      { value: '矢印外', label: '矢印外標識', img: 'outsign.jpg' },
      { value: '踏切', label: '踏切', img: 'crossing.svg' },
      { value: '駐車', label: '駐車場', img: 'parking.svg' },
      { value: '白地', label: '白地', img: 'WhiteBackground.jpg' },
    ],
  },
  {
    title: '《字体》',
    items: [
      { value: '旧式', label: 'レトロ', img: 'retro.jpg' },
      { value: '公団', label: '公団ｺﾞｼｯｸ', img: 'HighwayGothic.jpg' },
      { value: '無英', label: '英語表記無', img: 'noEN.jpg' },
      { value: '異字体', label: '字体混在', img: 'typefaces.jpg' },
    ],
  },
  {
    title: '《立地》',
    items: [
      { value: '歩道橋', label: '歩道橋', img: 'footbridge.svg' },
      { value: '高架', label: '高架', img: 'overpass.svg' },
    ],
  },
      
];

export const IMAGE_BASE = 'https://sesso-richu.github.io/bgs_images';
export const CHUNK_SIZE = 30;

// ---- 地図の範囲取得に関する設定 ----
export const MIN_FETCH_ZOOM = 12;                                   // このズーム以上で、看板を1件ずつ取得する（これより引いた状態では、件数のまとまりを表示する）
export const INITIAL_CENTER: [number, number] = [35.6812, 139.7671]; // 開いたときの中心（東京駅付近）
export const AREA_LIMIT = 300;                                      // 範囲取得で1回に受け取る最大件数
export const SEARCH_LIMIT = 300;                                    // 検索で1回に受け取る最大件数

// ---- radius search ----
export const NEAR_MIN_KM = 0.1; // smallest radius (km)
export const NEAR_MAX_KM = 100; // largest radius (km)
