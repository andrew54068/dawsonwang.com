import { TEACHING_TOTALS, YEARS_OF_EXPERIENCE } from './credentials';

export interface TechShot {
  tabLabel?: string;
  src: string;
  width: number;
  height: number;
  caption: string;
  alt: string;
}

export interface TechShowcaseBullet {
  lead: string;
  body: string;
}

export interface TechShowcase {
  id: string;
  galleryId: string;
  number: string;
  titleLines: [string, string];
  summary: string;
  proofTag: string;
  featured?: boolean;
  reverse?: boolean;
  badge?: string;
  windowTitle: string;
  bullets: TechShowcaseBullet[];
  shots: TechShot[];
  captionLink?: { prefix: string; label: string; href: string; suffix?: string };
}

export interface EnterpriseCase {
  kicker: string;
  icon: 'spark' | 'leaf';
  badge: string;
  badgeVariant: 'brick' | 'sage';
  title: string;
  subtitle: string;
  descriptionHtml: string;
  tags: string[];
}

export interface PolaroidPhoto {
  src: string;
  width: number;
  height: number;
  caption: string;
  alt: string;
  lightboxCaption: string;
}

export interface TrainingHighlightCard {
  kicker: string;
  icon: 'school' | 'book' | 'mega' | 'chat';
  title: string;
  bulletsHtml: string[];
}

export interface TimelineEntry {
  date: string;
  orgLines: string[];
  role: string;
  descriptionHtml: string;
}

export interface StackCategory {
  title: string;
  tags: { label: string; variant?: 'brick' | 'sage' }[];
}

export const TECH_PROFILE_META = {
  title: '技術實力與顧問實績簡介',
  description:
    `王宇和（拐子／Dawson Wang）｜${YEARS_OF_EXPERIENCE} 年軟體工程資歷、經濟部產業人才能力鑑定（iPAS）AI 應用規劃師（中級）、資策會合作講師、企業 AI 內訓顧問、TrAIgon 踹共 AI 小聚主辦人。具備多案 NT$ 50萬+ 企業系統整合、macOS/iOS 原生開發、金流串接、3D 互動空間視覺化與多代理人媒合引擎落地實績。`,
  portraitSrc: '/dawson-portrait.webp',
  portraitWidth: 1024,
  portraitHeight: 1536,
  portraitAlt: '王宇和（拐子）Dawson Wang 個人專業肖像',
} as const;

export const TECH_PROFILE_STICKERS = [
  { num: `${YEARS_OF_EXPERIENCE}`, unit: '年', label: 'Web・macOS・iOS 全端產品工程資歷' },
  { num: 'NT$ 50萬', unit: '+', label: '2026 多案大型企業核心系統簽約交付' },
  { num: '300+', unit: '天', label: '每日公開一篇 AI 實作（獲 NVIDIA/MSI 合作）' },
  { num: '4.82', unit: '/ 5', label: '企業與醫院 AI 內訓匿名問卷平均（250+ 人次）' },
] as const;

export const TECH_SHOWCASES: TechShowcase[] = [
  {
    id: 'prelude',
    galleryId: 'g1',
    number: '01',
    featured: true,
    badge: '已於實體小聚落地驗證',
    titleLines: ['多代理人（A2A）', '智慧資源交換與人脈媒合'],
    summary:
      '讓不同國籍、不同專業背景的參與者在走進活動現場前，就由 AI 社交特使自動完成供需配對，促成深度共創合作。',
    proofTag: '2026 自研實績｜Prelude 多代理人社交媒合引擎',
    windowTitle: 'Prelude — 活動前的 AI 社交特使與供需媒合系統',
    bullets: [
      {
        lead: '供需結構化 AI 特使名片',
        body: '如右圖繁體中文實機畫面，透過互動引導自動整理每位參與者「想找的合作需求」與「能給的專業／文化資源」，生成個人專屬特使識別名片。',
      },
      {
        lead: '共享空間自動相遇與互補媒合',
        body: '所有參與者的 AI 特使於活動前在虛擬會場自動兩兩對談並校準互補度，只推薦真正值得深聊的合作對象。',
      },
      {
        lead: '281 項自動化測試＋線下實證',
        body: '已實際結合《TrAIgon 踹共 AI 小聚》事前數位聚會議程運作。',
      },
    ],
    shots: [
      {
        tabLabel: '🪪 畫面一：AI 特使供需名片（想找／能給）',
        src: '/tech-profile/prelude-card-zh.webp',
        width: 1440,
        height: 960,
        caption:
          '《Prelude》繁體中文實機畫面：結構化呈現每位參與者「想找的合作資源」與「能給的專業價值」及性格特質量表。',
        alt: 'Prelude 繁體中文特使識別名片實機截圖，展示想找與能給供需媒合欄位',
      },
      {
        tabLabel: '🏠 畫面二：建立個人 AI 特使首頁',
        src: '/tech-profile/prelude-intro-zh.webp',
        width: 1400,
        height: 949,
        caption:
          '《Prelude》繁體中文首頁實機畫面：參與者於活動開始前建立個人 AI 社交特使，自動走進共享會場尋找值得深聊的對象。',
        alt: 'Prelude 繁體中文首頁與今晚的社交會場實機截圖',
      },
      {
        tabLabel: '🏮 畫面三：特使成對互動媒合場景',
        src: '/tech-profile/prelude-venue.webp',
        width: 1400,
        height: 939,
        caption:
          '《Prelude》會場媒合實機畫面：活動開始前，參與者的 AI 特使於虛擬聚會空間自動進行兩兩成對交流與互補度媒合。',
        alt: 'Prelude 多代理人虛擬聚會空間媒合實機畫面',
      },
    ],
  },
  {
    id: 'devtown',
    galleryId: 'g2',
    number: '02',
    reverse: true,
    titleLines: ['3D 互動空間視覺化', '＆ 跨裝置生活通勤導覽地圖'],
    summary:
      '突破靜態圖片或陽春清單，在瀏覽器內打造兼具 3D 立體空間視角、場域機能篩選（實測網速／餐食價格／插座）與點對點交通動線的互動地圖。',
    proofTag: '2026 自研實績｜Devtown 3D／2D 空間視覺化平台',
    windowTitle: 'Devtown — 瀏覽器 3D 立體空間與 2D 多分區導覽平台',
    bullets: [
      {
        lead: '瀏覽器端 3D 立體空間與 2D 地圖雙視角',
        body: '如左圖實機畫面，已於瀏覽器原生實作支援滑鼠與觸控自由旋轉、平移、縮放之 3D 立體空間視角與 2D 多分區平面導覽地圖。',
      },
      {
        lead: '即時節點狀態與手機跨裝置優化',
        body: '點擊空間中任一據點即可展開即時狀態與詳細資訊卡；支援手機觸控操作，並可依場域需求導入中英雙語切換架構。',
      },
      {
        lead: '跨網站標準嵌入架構',
        body: '可輸出響應式嵌入元件，同步整合至官方網站與既有社群平台入口。',
      },
    ],
    shots: [
      {
        tabLabel: '🧊 畫面一：3D 立體互動空間特寫',
        src: '/tech-profile/devtown-3d-closeup.webp',
        width: 1440,
        height: 895,
        caption:
          '《Devtown》3D 立體空間實機特寫：瀏覽器即時渲染之軟陶質感 3D 立體場域與動態角色，支援自由旋轉與縮放檢視。',
        alt: 'Devtown 3D 立體互動空間特寫實機截圖',
      },
      {
        tabLabel: '🏢 畫面二：多區域 3D 全景導覽',
        src: '/tech-profile/devtown-3d.webp',
        width: 1440,
        height: 936,
        caption:
          '《Devtown》多區域 3D 全景畫面：同畫面呈現多個立體空間節點與即時運作狀態氣泡標示。',
        alt: 'Devtown 多區域 3D 立體全景實機截圖',
      },
      {
        tabLabel: '🗺️ 畫面三：2D 多分區平面地圖',
        src: '/tech-profile/devtown-2d.webp',
        width: 1440,
        height: 1042,
        caption:
          '《Devtown》2D 多分區空間導覽畫面：清晰呈現咖啡吧台、討論區與多個主題空間之即時動態分佈。',
        alt: 'Devtown 2D 多分區空間地圖實機截圖',
      },
    ],
  },
  {
    id: 'micdrop',
    galleryId: 'g3',
    number: '03',
    titleLines: ['跨系統整合、macOS 原生軟體', '＆ 第三方金流串接實戰'],
    summary:
      '從雲端 Web 服務、既有社群平台對接、桌面／行動原生軟體到線上金流與商用授權系統，具備完整產品化閉環能力。',
    proofTag: '產品級實績｜MicDrop macOS 軟體・金流授權・旅遊雲端',
    windowTitle: 'MicDrop — macOS 原生語音輸入與雲端授權系統',
    bullets: [
      {
        lead: '既有平台嵌入與 API 對接',
        body: '可將獨立建置之網頁互動模組封裝為響應式 <iframe>，配合既有社群或內容平台之嵌入區塊、REST API、Webhook 與 Google OAuth / JWT 驗證穩健整合，保留既有會員資產零斷層。',
      },
      {
        lead: 'macOS / iOS 原生軟體工程',
        body: '獨立開發 macOS 原生 AI 語音輸入軟體《MicDrop》（Swift / AppKit 系統層焦點偵測、WebKit 混合介面與 Apple 簽章防竄改校驗），以及 6.8 萬月活躍用戶跨國 iOS App 與開源 SDK。',
      },
      {
        lead: '第三方金流、金融支付 API 與授權串接',
        body: '具備商用軟體與電商之第三方金流收款、訂閱／買斷授權金鑰核發與自動對帳架構經驗，並曾於金融科技新創實作銀行與支付處理商之高資安加密交易 API 串接。',
      },
    ],
    shots: [
      {
        src: '/tech-profile/micdrop-app.webp',
        width: 1400,
        height: 988,
        caption:
          '《MicDrop》macOS 原生桌面軟體繁體中文實機畫面：結合 Swift / AppKit 原生系統層整合、繁體中文語音輸入與雲端帳號授權管理架構。',
        alt: 'MicDrop macOS 原生語音輸入軟體繁體中文實機介面截圖',
      },
    ],
    captionLink: {
      prefix: '格源有限公司自有產品《MicDrop》macOS 原生桌面應用繁體中文實機介面（',
      label: 'trymicdrop.com ↗',
      href: 'https://trymicdrop.com',
      suffix: '）',
    },
  },
];

export const ENTERPRISE_CASES: EnterpriseCase[] = [
  {
    kicker: '大型科技廠區軟硬體整合',
    icon: 'spark',
    badge: '專案規模：NT$ 50 萬＋',
    badgeVariant: 'brick',
    title: '國內實收資本額億元級智慧安防與系統工程企業',
    subtitle: '實收資本額新臺幣 1 億元 ｜ 台灣上市電子科技集團廠區系統整合專案',
    descriptionHtml:
      '2026 年由隨宇科技簽約承攬。受深耕智慧監控與自動控制工程逾 35 年、實收資本額達新臺幣 1 億元之大型系統工程企業委任，針對<strong>台灣上市電子科技集團大型廠區</strong>需求，負責智慧場域門禁與系統整合工程之軟體對接與現場部署驗證，通過嚴格工業級資安與大型企業驗收標準。',
    tags: ['上市電子集團廠區規格', '軟硬體跨系統整合', '企業級高可靠度驗收'],
  },
  {
    kicker: '企業內部核心平台建置',
    icon: 'spark',
    badge: '專案規模：NT$ 50 萬＋',
    badgeVariant: 'brick',
    title: '國內知名商務法律與企業管理顧問機構',
    subtitle: '專業商務法律與管理顧問體系 ｜ 企業內部核心管理系統建置與數位轉型',
    descriptionHtml:
      '2026 年初期擔任該機構數位系統顧問，因深獲信賴，進一步由格源有限公司受託主導<strong>全套企業內部核心營運與案件管理系統建置專案</strong>，全面取代既有外部通用型 SaaS 工具。從專業顧問流程訪談、多角色權限資安架構設計到系統落地維運一手包辦，並奠定後續企業 AI 自動化導入基礎。',
    tags: ['客製化企業核心系統', '取代傳統 SaaS 轉型', '多角色權限與流程自動化'],
  },
  {
    kicker: '觀光旅遊產業數位轉型',
    icon: 'leaf',
    badge: '2026 旅遊產業商用交付',
    badgeVariant: 'sage',
    title: '台灣知名品牌旅行社 — AI 旅遊行程雲端系統',
    subtitle: '多模態 AI 視覺解析 × 防幻覺交叉校驗 × 品牌行程自動化出版平台',
    descriptionHtml:
      '2026 年獨立架構並交付之旅遊業全端雲端系統。結合 <strong>Vite + React + Cloudflare Workers (D1 / R2 / Queues) + Python FastAPI + 多模態 AI 視覺 OCR 與防幻覺校驗機制</strong>，協助旅行社將繁雜行程文件自動萃取並重排為統一品牌視覺手冊——具備直接對接觀光旅遊與在地遊程資訊平台的實戰經驗。',
    tags: ['觀光旅遊業真實落地', 'Cloudflare 邊緣雲端架構', 'AI 視覺萃取與防幻覺校驗'],
  },
  {
    kicker: '企業研發團隊技術輔導',
    icon: 'leaf',
    badge: '2026 企業外部技術顧問',
    badgeVariant: 'sage',
    title: '精密製造與工業視覺軟體企業 — 外部研發技術顧問',
    subtitle: 'CNC 智慧製造軟體商 ｜ 工程團隊協作架構與軟體工程流程標準化顧問',
    descriptionHtml:
      '2026 年受聘擔任精密工業視覺檢測軟體企業之外部研發技術顧問，協助工程團隊建立標準化 GitHub Flow 分支與版本控管規範、設計實作沙盒演練環境並指導多專案儲存庫治理，顯著提升企業內部軟體交付品質與跨工程師協作穩定度。',
    tags: ['企業工程團隊顧問', '研發流程標準化治理', '跨團隊技術溝通指導'],
  },
];

export const TRAINING_SCALE_PILLS = [
  { value: `${TEACHING_TOTALS.sessions}`, label: '場授課與分享' },
  { value: TEACHING_TOTALS.attendees, label: '累積學員人次' },
  { value: '4.82', label: '/ 5 匿名滿意度' },
  { value: '8+', label: '場實體 AI 小聚主辦' },
] as const;

export const POLAROID_PHOTOS: PolaroidPhoto[] = [
  {
    src: '/tech-profile/traigon-meetup.webp',
    width: 1400,
    height: 1051,
    caption: 'TrAIgon 踹共 AI 小聚・主辦現場',
    alt: 'TrAIgon 踹共 AI 小聚現場大合照',
    lightboxCaption:
      '《TrAIgon 踹共 AI 小聚》台北實體聚會現場大合照——將 Agent-to-Agent 事前數位媒合實際導入線下交流議程。',
  },
  {
    src: '/speaking/freelancer-lab-1022-speaker.webp',
    width: 1600,
    height: 900,
    caption: '專題演講：AI 講師 × AI 顧問實務',
    alt: 'Dawson Wang 演講現場分享 AI 講師與 AI 顧問雙重實務',
    lightboxCaption:
      '實戰講座現場：分享作為「AI 講師」與「AI 顧問」如何陪伴團隊從素養提升走向流程實作落地。',
  },
  {
    src: '/speaking/qimei-main-0627-02.webp',
    width: 1477,
    height: 1108,
    caption: '大型醫療機構講堂・企業 AI 內訓',
    alt: '大型醫療機構講堂內，Dawson Wang 對多排專業人員講解 Agentic AI 應用',
    lightboxCaption:
      '大型醫療體系多梯次企業 AI 內訓講堂實景：解析 AI 從對話生成、工具整合邁向 Agentic 自動化操作。',
  },
  {
    src: '/speaking/ccvs-group.webp',
    width: 1600,
    height: 1200,
    caption: 'AI 實作工作坊・帶著成品結業',
    alt: '兩天 AI 實作工作坊結束後，Dawson Wang 與參與教師於電腦教室合影',
    lightboxCaption:
      '校園教師 AI 實作研習工作坊結業合影：帶領學員當場完成實作並產出可公開瀏覽的線上成果牆。',
  },
];

export const TRAINING_CARDS: TrainingHighlightCard[] = [
  {
    kicker: '國家級培訓機構合作 ＆ 專業認證',
    icon: 'school',
    title: '資策會（III）合作講師 ＆ 經濟部 iPAS 認證',
    bulletsHtml: [
      '<strong>財團法人資訊工業策進會（資策會 III）合作講師</strong>：2026 年受邀於資策會執行 <strong>3 場專題技術分享與授課</strong>，講授生成式 AI 實戰工作流、Agentic Workflow 自動化開發與產業落地應用。',
      '<strong>經濟部產業人才能力鑑定（iPAS）「AI 應用規劃師（中級）」認證通過</strong>：具備國家級 AI 產業導入規劃認證，並自建開源線上刷題教學平台（<a class="text-link" href="https://ipas.dawsonwang.com" target="_blank" rel="noopener noreferrer">ipas.dawsonwang.com ↗</a>，收錄 195 題深度解析）無償回饋社群。',
    ],
  },
  {
    kicker: '高滿意度組織內部賦能實績',
    icon: 'book',
    title: '大型醫療體系 7 場巡迴「企業 AI 內訓」＆ 實戰教練',
    bulletsHtml: [
      '<strong>大型醫療體系跨院區連續 7 場企業 AI 內訓</strong>：2026 年獲台灣指標性大型醫療體系連續邀約，橫跨總院與各分院區執行 <strong>7 場專場內訓（累計近 20 小時）</strong>，課後匿名問卷高達 <strong>4.82 / 5 分</strong>，協助第一線團隊將 AI 安全落地於日常工作。',
      '<strong>校園師資培訓 ＆ 高階 AI 工作坊實戰指導</strong>：2026 年亦受邀赴公立高工執行 <strong>9 小時</strong>教師研習工作坊（帶領產出線上成果牆），並擔任多日全天型（累計 <strong>3 全天</strong>）高階 AI 工作坊協同教練。',
    ],
  },
  {
    kicker: '實體 AI 社群策展 ＆ 國際硬體原廠合作',
    icon: 'mega',
    title: 'TrAIgon（踹共）AI 小聚主辦人 ＆ NVIDIA / MSI 合作',
    bulletsHtml: [
      '<strong>TrAIgon（踹共）AI 小聚共同發起暨主辦人（2026 年已舉辦 8+ 場）</strong>：於台北常態策劃實體 AI 交流聚會，首創將<strong>「Agent-to-Agent 事前數位聚會媒合」</strong>納入標準五段式實體議程，實證線上 AI 媒合帶動線下深度破冰的完整閉環。',
      '<strong>300+ 天每日 AI 實戰 ＆ 獲 NVIDIA × MSI 微星科技官方合作</strong>：自 2026 年初起連續逾 300 天每日動手做專案並公開拆解（<a class="text-link" href="https://www.threads.com/@dawson54068" target="_blank" rel="noopener noreferrer">Threads @dawson54068 ↗</a>），於 2026 年 10 月獲 <strong>NVIDIA 與 MSI 微星科技</strong>邀請參與新一代 RTX Spark 邊緣 AI 算力設備官方體驗合作分享。',
    ],
  },
  {
    kicker: '跨國雙語溝通 ＆ 開發者社群號召力',
    icon: 'chat',
    title: 'iOS@Taipei 共同主辦人 ＆ 國際研討會英文講者',
    bulletsHtml: [
      '<strong>台灣知名開發者社群 iOS@Taipei 共同主辦人暨講者</strong>：長期主持每週實體技術分享會、邀約講者與維護開源學習資源，深諳高黏著度技術社群營運與現場控場之道。',
      '<strong>跨國 DevRel（開發者關係）與英文溝通實戰</strong>：曾代表跨國軟體團隊於國際 Hackathon 與海外技術論壇以全英文發表技術演講、帶領 Workshop 並協助跨國夥伴落地 POC，能與各國遠距工程師及創業者無縫雙語共創。',
    ],
  },
];

export const CAREER_TIMELINE: TimelineEntry[] = [
  {
    date: '2026.10 – 至今',
    orgLines: ['格源有限公司'],
    role: '創辦人暨負責人 ｜ 企業核心系統架構師 ＆ AI 產品主理人',
    descriptionHtml:
      '2026 年 10 月正式核准設立法人公司，承接國內知名商務法律與管理顧問機構 NT$ 50 萬＋級別企業內部核心營運系統建置案；主導開發並營運 macOS 原生 AI 語音輸入與智慧寫作軟體<strong>《MicDrop》</strong>（<a class="text-link" href="https://trymicdrop.com" target="_blank" rel="noopener noreferrer">trymicdrop.com ↗</a>），涵蓋原生桌面端、雲端帳號授權與第三方金流收款規劃。',
  },
  {
    date: '2026.07 – 至今',
    orgLines: ['隨宇科技工作室', 'Suiyu Tech'],
    role: '創辦人暨負責人 ｜ 企業系統整合 ＆ AI 數位轉型顧問',
    descriptionHtml:
      '2026 年 7 月正式核准設立商業行號（涵蓋資訊軟體服務與管理顧問業），簽約執行國內實收資本額億元級系統工程大廠之台灣上市電子集團廠區系統整合專案（NT$ 50 萬＋級別），並提供跨產業系統開發與技術顧問服務。',
  },
  {
    date: '2026.01 – 至今',
    orgLines: ['獨立 AI 顧問・講師・社群策展'],
    role: '資策會（III）合作講師 ｜ 企業 AI 內訓講師 ｜ TrAIgon 踹共 AI 小聚主辦人',
    descriptionHtml:
      '啟動連續 300+ 天每日 AI 實戰公開發表計畫，考取經濟部產業人才能力鑑定（iPAS）AI 應用規劃師（中級）認證；完成品牌旅行社 AI 雲端行程系統與精密製造軟體企業顧問案；執行大型醫療體系 7 場巡迴內訓、資策會 3 場授課分享、公立高工教師研習工作坊，並自主研發《Prelude》多代理人社交媒合引擎與《Devtown》3D／2D 空間視覺化平台。',
  },
  {
    date: '2020.05 – 2025.12',
    orgLines: ['Blocto（portto）'],
    role: '資深軟體工程師（iOS 原生開發 → 國際開發者關係 → 全端架構與專案統籌）',
    descriptionHtml:
      '歷任資深工程師、成長團隊帶領、國際開發者關係與全端技術規劃。獨立負責服務全球多國用戶、達 <strong>6.8 萬月活躍用戶</strong>之多語系產品並維持 <strong>99.9% 無閃退穩定度</strong>；建構並開源官方 SDK（<a class="text-link" href="https://github.com/blocto/blocto-ios-sdk" target="_blank" rel="noopener noreferrer">blocto-ios-sdk ↗</a>、<a class="text-link" href="https://github.com/portto/fcl-swift" target="_blank" rel="noopener noreferrer">fcl-swift ↗</a>）；實作多鏈錢包金鑰簽章與金融交易串接，並協調前後端與設計行銷團隊推進跨國商業專案落地。',
  },
  {
    date: '2020.01 – 2020.10',
    orgLines: ['Binji 金融科技'],
    role: '行動端與跨平台軟體工程師（金融支付與銀行金流串接）',
    descriptionHtml:
      '從零建構整合多張信用卡與銀行帳戶之高資安金融科技應用，實作<strong>傳統銀行系統與第三方支付處理商之加密金流 API 串接</strong>及跨帳戶交易處理引擎，並以跨平台框架加速雙平台模組交付。',
  },
  {
    date: '2018.06 – 2019.12',
    orgLines: ['媽咪愛（上恩資訊）'],
    role: '軟體工程師（高流量垂直電商平台）',
    descriptionHtml:
      '於日活躍用戶 8,000+、年營收數千萬級之大型母嬰電商平台主導核心架構重構、自動化測試與持續整合部署（CI/CD）流程建置，於高流量電商結帳與促銷期間維持 99.9% 系統穩定度。（同期間於 2018.08–2019.08 擔任 iOS@Taipei 開發者社群共同主辦人暨講者）',
  },
  {
    date: '2015.08 – 2018.06',
    orgLines: ['新芽網路（25sprout）＆ 甲奔'],
    role: '軟體工程師 ＆ 新創共同創辦人',
    descriptionHtml:
      '於知名數位產品設計開發公司新芽網路（2017.11–2018.06）主導跨國藥廠專業醫療資訊平台核心架構與逾 70% 開發實作；早期共同創辦餐飲科技新創「甲奔」，累積從 0 到 1 商業模式驗證與快速技術迭代能力。',
  },
];

export const TECH_STACK_BOXES: StackCategory[] = [
  {
    title: '🤖 AI 與多代理人系統',
    tags: [
      { label: '多代理人媒合架構（A2A）', variant: 'brick' },
      { label: 'AI 自動化工作流設計', variant: 'brick' },
      { label: 'MCP 工具伺服器開發', variant: 'brick' },
      { label: 'Claude／Gemini／OpenAI 串接' },
      { label: '多模態視覺與防幻覺校驗' },
      { label: '本地端語音辨識 AI' },
    ],
  },
  {
    title: '🖥️ 3D 網頁與原生應用',
    tags: [
      { label: 'macOS 原生應用（Swift/AppKit）', variant: 'sage' },
      { label: '3D／2D 互動空間網頁', variant: 'sage' },
      { label: 'React／TypeScript 前端', variant: 'sage' },
      { label: 'iOS 原生應用與開源 SDK' },
      { label: '響應式嵌入元件（iframe）' },
      { label: '中英多語系介面架構' },
    ],
  },
  {
    title: '💳 金流串接與雲端架構',
    tags: [
      { label: '第三方金流與支付 API 串接', variant: 'brick' },
      { label: '商用軟體授權與訂閱收款', variant: 'brick' },
      { label: 'Cloudflare 雲端（Workers／D1）', variant: 'brick' },
      { label: 'Node.js／Hono／FastAPI' },
      { label: 'OAuth 2.0／JWT 登入驗證' },
      { label: 'REST API 與 Webhook 對接' },
    ],
  },
  {
    title: '🛡️ 品管維運與顧問賦能',
    tags: [
      { label: '自動化測試（Playwright）', variant: 'sage' },
      { label: 'CI/CD 持續整合自動部署', variant: 'sage' },
      { label: '99.9% 高可用度系統監控' },
      { label: '中英雙語技術演講與交流' },
      { label: '跨部門技術專案統籌' },
      { label: '企業 AI 內訓與實作工作坊' },
    ],
  },
];
