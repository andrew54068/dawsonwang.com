// Source of truth for /speaking — the lecturer / 講師 page.
//
// Engagements and decks are hand-maintained. `days` links back to the write-ups
// in the days collection; /speaking resolves them at build time, so a wrong day
// number fails the build rather than shipping a dead link.

export interface Deck {
  /** Public deck URL — a live deployment (open-slide, Vercel, or a Cloudflare Worker). */
  url: string;
  /** Deck title as it appears on the deck itself. */
  title: string;
  /** Which segment of the engagement this deck covers. */
  segment: string;
}

/**
 * How attendees joined. Maps 1:1 onto schema.org's eventAttendanceMode in
 * /speaking's Event markup, so keep it honest with `format`.
 */
export type Attendance = 'offline' | 'online' | 'mixed';

/** The three kinds under the 授課與分享 umbrella, in page order. */
export const ENGAGEMENT_KINDS = ['企業與機構內訓', '教師研習', '專題分享'] as const;
export type EngagementKind = (typeof ENGAGEMENT_KINDS)[number];

export interface Engagement {
  slug: string;
  kind: EngagementKind;
  /** Host organisation. */
  venue: string;
  /** Course / talk title. */
  title: string;
  /** When it ran, human-readable. */
  when: string;
  /**
   * Machine-readable start, ISO 8601. Emitted as the Event's `startDate`, which
   * schema.org and Google both require — an Event without it is rejected whole.
   *
   * Reduced precision is allowed (`2026-06`, `2026`) and is the right answer when
   * the exact day isn't recorded anywhere: a month we can source beats a day we
   * made up. Tighten it whenever the real date turns up.
   */
  start: string;
  /** Machine-readable end, ISO 8601. Only for multi-day / multi-session runs. */
  end?: string;
  /** Format + scale, e.g. `兩天工作坊 · 實體 24 人 + 線上 40+`. */
  format: string;
  /** Physical, online, or both — drives eventAttendanceMode. */
  attendance: Attendance;
  /** Who was in the room. */
  audience: string;
  /** What the session covered, in order. */
  outline: string[];
  /** The concrete thing attendees walked out with. */
  takeaway: string;
  /** Delivered dates shown on the page when one entry groups a series. */
  sessions?: string[];
  decks: Deck[];
  /** Day write-ups covering this engagement, ascending. */
  days: number[];
  featured?: boolean;
}

export const ENGAGEMENTS: Engagement[] = [
  {
    slug: 'ccvs',
    kind: '教師研習',
    venue: '高雄市立中正高工',
    title: '教師 AI 應用研習',
    when: '2026 年 8 月 4–5 日',
    start: '2026-08-04',
    end: '2026-08-05',
    format: '兩天工作坊 · 實體與線上同步',
    attendance: 'mixed',
    audience: '一般科目、專業科目、實習科目的老師——不預設任何一門專業知識',
    outline: [
      'AI 現在發展到哪裡，以及其他人實際怎麼用',
      '練習解決大家平常遇到的 AI 協作問題',
      '直接碰 skill 跟 vibe coding',
      '資安意識',
      '版本控制，還有怎麼把做出來的東西部署出去',
    ],
    takeaway: '不是「聽完覺得有收穫」，是電腦裡真的多出一份可以編輯的 Word 補救教材，而且自己做的東西真的掛得上網路、別人打得開。',
    decks: [
      { url: 'https://ccvs.dawsonwang.com', title: '讓 AI 加班，你準時下班', segment: 'Day 1 上午' },
      { url: 'https://ccvs2.dawsonwang.com', title: '換成一個會自己動手的工具', segment: 'Day 1 下午' },
      { url: 'https://ccvs3.dawsonwang.com', title: '體驗一日軟體工程師', segment: 'Day 2 上午' },
      { url: 'https://ccvs-wall.dawsonwang.com/', title: '成果牆', segment: '學員作品' },
    ],
    days: [219],
    featured: true,
  },
  {
    slug: 'moh-hospital-series',
    kind: '企業與機構內訓',
    venue: '醫療院所系列課程',
    title: '衛福部支持的 AI 應用課程',
    when: '2026 年 6–9 月 · 7 場',
    // A run of sessions, not one date. The exact delivered dates come from the
    // lecture media folders; the entry remains one series in structured data.
    start: '2026-06',
    end: '2026-09',
    format: '2.5 小時起 · 概念加實作',
    attendance: 'offline',
    audience: '護理、行政、醫事技術、醫師與藥事人員；多數不是工程背景',
    outline: [
      '查資料時，一次要求重點、數據、來源連結和原文',
      '長文件拆成卡片，保留來源，不必從頭讀完',
      '先讓 AI 反問，把需求問清楚再回答',
      '長對話先寫交接資訊，再換一個乾淨對話',
      '一次產三種語氣，由人選擇，不只說「自然一點」',
      '帶著自己的模板，做出真的能繼續修改的簡報',
    ],
    takeaway: '課後匿名回饋裡，多數學員當場完成六個實作步驟，也表示會把方法用在工作上。',
    sessions: [
      '06/27 奇美醫院總院',
      '07/04 奇美醫院總院',
      '07/16 柳營奇美醫院',
      '07/31 部立臺南醫院',
      '09/07 臺南新樓醫院',
      '09/17 佳里奇美醫院',
      '09/21 柳營奇美醫院',
    ],
    decks: [
      { url: 'https://slide.dawsonwang.com/0907-tainan-sinlau', title: '把雜事交給 AI，把時間留給病人', segment: '新樓醫院' },
      { url: 'https://slide.dawsonwang.com/0917-qimei-jiali', title: '把雜事交給 AI，把時間留給病人', segment: '佳里奇美' },
      { url: 'https://slide.dawsonwang.com/0921-qimei-liuying', title: '把雜事交給 AI，把時間留給病人', segment: '柳營奇美' },
    ],
    days: [179, 187],
  },
  {
    slug: 'freelancer-lab',
    kind: '專題分享',
    venue: '接案人生研究所 Vol.3',
    title: '接案大小事，AI 可以幫你多少？',
    when: '2026 年 10 月 22 日',
    start: '2026-10-22',
    format: '一小時分享與交流 · 實體 40+ 人',
    attendance: 'offline',
    audience: '自由工作者與接案工作者',
    outline: [
      '把客戶文件、LINE 對話與會議紀錄收進同一個專案資料夾',
      '用 AI 協助溝通、報價、開發票、填表單與修改 PDF',
      '從自己的開發工作出發，分享 AI 協作與自動化流程',
      '敏感資料先去識別化，送出前保留人工確認',
    ],
    takeaway: '從最花時間、最不想做的一件事開始，先整理背景資料，再讓 AI 協助處理；重要資訊與送出動作仍由人確認。',
    decks: [{ url: 'https://sharing.dawsonwang.com/talks/zqRfUpFmdveAvOR9tixCPg/', title: '接案大小事，AI 可以幫你多少？', segment: '完整簡報' }],
    days: [299],
  },
  {
    slug: 'iii-consultant-exchange',
    kind: '專題分享',
    venue: '資策會',
    title: '數位轉型顧問交流會',
    when: '2026 年 11 月 · 3 場',
    // 11/05 民生科服大樓 (shared with Bogi, livestreamed); 11/13 農會大樓;
    // 11/17 民生科服大樓. Dates, venues and agendas come from the organiser.
    start: '2026-11-05',
    end: '2026-11-17',
    format: '分享加現場 Q&A · 實體與直播',
    attendance: 'mixed',
    audience: '資策會培訓中的數位轉型顧問，輔導資通訊、電子資訊、金屬製造等產業的企業',
    outline: [
      '把客戶訪談、LINE 對話與報價表交給 AI，先讀背景再整理需求',
      '交給 AI 之前先問一句：這件事是「變」，還是「不變」？',
      '現場小測驗：IG 貼文、運費計算、詢價回覆，各該交給誰',
      '一件工作拆成幾步：讀需求、寫回覆交給 AI，算價格、寄出記錄交給程式',
      '不變的部分請 AI 寫成程式，先用真實資料核對結果',
    ],
    takeaway: '變的交給 AI，不變的交給程式；程式也交給 AI 寫。從一件每週重複的工作開始，把每一步標上「變」或「不變」。',
    sessions: [
      '11/05 Context 與需求釐清（與 Bogi 共同分享）',
      '11/13 變與不變：什麼交給 AI，什麼交給程式',
      '11/17 近三個月 AI 新聞：做出來變便宜了，顧得好變值錢了',
    ],
    // 11/05 is a shared deck with Bogi; #28 opens Dawson's Context segment.
    decks: [
      { url: 'https://iii-talk.andrew0424718012-8f5.workers.dev/#28', title: '導入 AI，先從一個點開始', segment: '11/05 Context 段落' },
      { url: 'https://iii-talk-dawson.andrew0424718012-8f5.workers.dev/', title: '變與不變｜什麼交給 AI，什麼交給程式', segment: '11/13' },
      { url: 'https://ai-news-talk.andrew0424718012-8f5.workers.dev/', title: '做出來變便宜了｜近三個月 AI 新聞', segment: '11/17' },
    ],
    days: [],
  },
];

export interface CommunityTalk {
  date: string;
  venue: string;
  venueUrl?: string;
  title: string;
  deckUrl: string;
  day: number;
}

// Community talks, newest first. Listed on /speaking but kept out of TEACHING_TOTALS:
// a three-minute talk or a share at Dawson's own meetup is not a teaching session.
export const COMMUNITY_TALKS: CommunityTalk[] = [
  {
    date: '2026-12-01',
    venue: '踹共 AI 小聚',
    venueUrl: 'https://traigon-meetup.traigon.workers.dev/',
    title: '向 Grok Bot 高手學習 pstack',
    deckUrl: 'https://sharing.dawsonwang.com/talks/MPhSJB5KuziuPAovLhCgSA/',
    day: 312,
  },
  {
    date: '2026-11-22',
    venue: 'Lenny’s Meetup Taipei',
    title: '為什麼我要重造輪子',
    deckUrl: 'https://sharing.dawsonwang.com/talks/micdrop-reinvent-wheel/',
    day: 327,
  },
];

// Anonymous post-course responses from the 2026-09-17 佳里 and 2026-09-21
// 柳營 sessions. Keep this aggregate-only: neither form asked respondents for
// permission to publish individual quotes.
export const RECENT_HOSPITAL_SURVEY = {
  responses: 33,
  averageScore: '4.82 / 5',
  completedAllSteps: '29 / 33',
  likelyToUseAtWork: '31 / 33',
} as const;

// How the sessions are designed — this is the part that gets the feedback,
// so it earns its own section rather than being buried in an engagement card.
export interface Principle {
  title: string;
  body: string;
  day: number;
}

export const PRINCIPLES: Principle[] = [
  {
    title: '從受眾自己有感的例子開始',
    body: '中正高工那場的共同案例是國中七年級的一元一次方程式：八題隨堂測驗加 30 位匿名學生的作答資料，要把全班分成三個學習群組、產出 15 分鐘的補救教材。選案例卡兩個條件——受益的必須是老師本人，而且不能預設任何一門專業知識。',
    day: 219,
  },
  {
    title: '一步只處理一個痛點',
    body: '案例底下掛六個痛點，一個痛點對一個實作步驟：說不清楚需求、回答太長、不敢直接相信、不知道怎麼改、常失憶、AI 味太重。六步走下來是同一條備課工作流，不是六個彼此無關的工具展示。',
    day: 219,
  },
  {
    title: '實作 > 觀念',
    body: '大家對 AI 的依賴已經到了每天都會用的程度，直接破解平常遇到的狀況、讓大家當場實作，比單純分享來得重要。對一些人來說，動手做才有辦法真正吸收。',
    day: 187,
  },
  {
    title: '把協助帶到每個人的座位旁',
    body: '實作時間我會走到座位旁，一個一個確認進度。很多卡點只有看到操作畫面才說得清楚；在當下找出問題、一起完成下一步，比等大家舉手更有效。',
    day: 187,
  },
  {
    title: '工具教了，煞車要在同一堂課教完',
    body: '教 vibe coding 特別重要。當一個人第一次發現可以把一段不知道誰寫的東西貼進來、然後它就動了——那個當下最需要有人在旁邊踩煞車。',
    day: 219,
  },
  {
    title: '這一場的問題，是下一場的教材',
    body: '根據每次的互動蒐集常見問題，加進下次的分享裡。簡報一場一場迭代，就越能跟不同的受眾產生共鳴。',
    day: 187,
  },
];

// Attendee feedback pulled from the post-session surveys.
//
// Keep quotes exact, attribution non-identifying (role + venue, never a name),
// and include only feedback cleared for public sharing.
export interface Testimonial {
  id: string;
  engagementSlug: Engagement['slug'];
  theme: string;
  /** The response, quoted. Trim to the sharp sentence — don't paraphrase. */
  quote: string;
  /** Non-identifying attribution, e.g. `專業科目教師 · 中正高工`. */
  attribution: string;
  shareApproved: true;
}

export const TESTIMONIALS: Testimonial[] = [
  {
    id: 'ccvs-individual-help',
    engagementSlug: 'ccvs',
    theme: 'individual-help',
    quote: '講師單獨講解時 有確實解答我的問題',
    attribution: '專業群科教師 · 中正高工',
    shareApproved: true,
  },
  {
    id: 'ccvs-hands-on-result',
    engagementSlug: 'ccvs',
    theme: 'hands-on-result',
    quote: '感謝講師細心的指導 我聽得懂 也做得出來 超讚的',
    attribution: '專業群科教師 · 中正高工',
    shareApproved: true,
  },
  {
    id: 'ccvs-audience-fit',
    engagementSlug: 'ccvs',
    theme: 'audience-fit',
    quote: '教學準備充足，能從學生的角度思考其需求，讚！',
    attribution: '語文／社會科教師 · 中正高工',
    shareApproved: true,
  },
  {
    id: 'ccvs-systematic-clarity',
    engagementSlug: 'ccvs',
    theme: 'systematic-clarity',
    quote: '對ai的認識有更系統化的理解，除了教導大家做出成品，還具體説明是如何做出來，這部份講解的很清楚。',
    attribution: '數學／自然科教師 · 中正高工',
    shareApproved: true,
  },
  {
    id: 'ccvs-security-balance',
    engagementSlug: 'ccvs',
    theme: 'theory-security-balance',
    quote: '反重力智慧程式設計，好棒！深入淺出的授課，實作與理論及資安並重，很讚！',
    attribution: '語文／社會科教師 · 中正高工',
    shareApproved: true,
  },
];

export interface LecturePhoto {
  src: string;
  alt: string;
  width: number;
  height: number;
}

export interface LectureSession {
  id: string;
  date: string;
  venue: string;
  title: string;
  summary: string;
  photos: LecturePhoto[];
  decks: Deck[];
}

// Three to four deliberate photos per delivered lecture establish the teacher,
// room scale, and participation without shipping raw Drive galleries. Sessions
// with only two available source photos keep both.
export const LECTURE_SESSIONS: LectureSession[] = [
  {
    id: 'qimei-main-0627',
    date: '2026-06-27',
    venue: '奇美醫院總院',
    title: '把雜事交給 AI，把時間留給病人',
    summary: '從 AI 工具的演進講到實際工作流，並在現場逐一協助操作。',
    photos: [
      { src: '/speaking/qimei-main-0627-01.webp', alt: 'Dawson Wang 走到奇美醫院總院學員座位旁，陪同確認筆電上的 AI 操作', width: 1108, height: 1477 },
      { src: '/speaking/qimei-main-0627-02.webp', alt: '奇美醫院總院講堂內，Dawson Wang 面對多排醫事人員講解 AI 工具演進', width: 1477, height: 1108 },
      { src: '/speaking/qimei-main-0627-03.webp', alt: '從奇美醫院總院講堂後方看向舞台，Dawson Wang 在投影幕前授課，多排醫事人員在座位上參與', width: 1477, height: 1108 },
    ],
    decks: [{ url: 'https://slide.dawsonwang.com/0627-qimei', title: '把雜事交給 AI，把時間留給病人', segment: '完整簡報' }],
  },
  {
    id: 'qimei-main-0704',
    date: '2026-07-04',
    venue: '奇美醫院總院',
    title: '把雜事交給 AI，把時間留給病人',
    summary: '從共同說明進入個別實作，讓學員直接用自己的筆電完成練習。',
    photos: [
      { src: '/speaking/qimei-main-0704-01.webp', alt: '奇美醫院總院講堂內，Dawson Wang 在大型 QR code 投影旁帶領現場實作', width: 1477, height: 1108 },
      { src: '/speaking/qimei-main-0704-02.webp', alt: '奇美醫院總院兩位學員在座位上使用筆電完成 AI 課程練習', width: 1108, height: 1477 },
      { src: '/speaking/qimei-main-0704-03.webp', alt: '從奇美醫院總院講堂後方拍攝 Dawson Wang 面向多排學員說明課程步驟', width: 1477, height: 1108 },
      { src: '/speaking/qimei-main-0704-04.webp', alt: 'Dawson Wang 在奇美醫院總院座席間與一組醫事人員面對面討論實作問題', width: 1108, height: 1477 },
    ],
    decks: [{ url: 'https://slide.dawsonwang.com/0704-qimei', title: '把雜事交給 AI，把時間留給病人', segment: '完整簡報' }],
  },
  {
    id: 'qimei-liuying-0716',
    date: '2026-07-16',
    venue: '柳營奇美醫院',
    title: '把雜事交給 AI，把時間留給病人',
    summary: '在大禮堂拆解長對話交接與提示詞實作，把抽象技巧變成可照做的步驟。',
    photos: [
      { src: '/speaking/qimei-liuying-0716-01.webp', alt: 'Dawson Wang 在柳營奇美醫院大禮堂投影幕前講解 AI 對話交接實作', width: 1600, height: 1200 },
      { src: '/speaking/qimei-liuying-0716-02.webp', alt: 'Dawson Wang 在柳營奇美醫院講台前舉手說明課程重點，助教在後方操作', width: 1200, height: 1600 },
      { src: '/speaking/qimei-liuying-0716-03.webp', alt: '柳營奇美醫院大禮堂側面視角，Dawson Wang 走到座席間查看醫事人員的筆電實作', width: 1200, height: 1600 },
    ],
    decks: [{ url: 'https://slide.dawsonwang.com/0716-qimei-liuying', title: '把雜事交給 AI，把時間留給病人', segment: '完整簡報' }],
  },
  {
    id: 'tainan-hospital-0731',
    date: '2026-07-31',
    venue: '部立臺南醫院',
    title: '把雜事交給 AI，把時間留給病人',
    summary: '用真實工作流程示範 AI 如何產出仍可繼續修改、驗收與交接的成品。',
    photos: [
      { src: '/speaking/tainan-hospital-0731-01.webp', alt: '部立臺南醫院會議室內，多位醫事人員使用筆電跟著 AI 課程實作', width: 1477, height: 1108 },
      { src: '/speaking/tainan-hospital-0731-02.webp', alt: 'Dawson Wang 在部立臺南醫院投影個人網站案例，學員在座位上操作筆電', width: 1477, height: 1108 },
    ],
    decks: [{ url: 'https://slide.dawsonwang.com/0731-tainan', title: '把雜事交給 AI，把時間留給病人', segment: '完整簡報' }],
  },
  {
    id: 'ccvs-day-1',
    date: '2026-08-04',
    venue: '高雄市立中正高工',
    title: '教師 AI 應用研習 · Day 1',
    summary: '從 AI 協作問題一路做到 skill 與 vibe coding，讓老師在自己的桌機上完成練習。',
    photos: [
      { src: '/speaking/ccvs-2026-front.webp', alt: 'Dawson Wang 站在中正高工電腦教室白板前，用麥克風說明第一天課程', width: 1600, height: 1200 },
      { src: '/speaking/ccvs-2026-room.webp', alt: '中正高工電腦教室內，多位老師坐在桌機前跟著第一天課程完成 AI 實作', width: 1600, height: 1200 },
      { src: '/speaking/ccvs-day-1-03.webp', alt: 'Dawson Wang 走到中正高工老師座位旁查看操作，教室內多排學員同步使用桌機實作', width: 1600, height: 1200 },
    ],
    decks: [
      { url: 'https://ccvs.dawsonwang.com', title: '讓 AI 加班，你準時下班', segment: '上午' },
      { url: 'https://ccvs2.dawsonwang.com', title: '換成一個會自己動手的工具', segment: '下午' },
    ],
  },
  {
    id: 'ccvs-day-2',
    date: '2026-08-05',
    venue: '高雄市立中正高工',
    title: '教師 AI 應用研習 · Day 2',
    summary: '把前一天的工作流延伸成可部署的作品，並在教室中逐桌協助完成。',
    photos: [
      { src: '/speaking/ccvs-teaching.webp', alt: 'Dawson Wang 在中正高工電腦教室第二天穿梭於老師座位之間講解 AI 實作', width: 1600, height: 1200 },
      { src: '/speaking/ccvs-group.webp', alt: '中正高工兩天工作坊結束後，Dawson Wang 與參與研習的老師們在教室合照', width: 1600, height: 1200 },
      { src: '/speaking/ccvs-2026-helping.webp', alt: '中正高工電腦教室內，Dawson Wang 站在老師座位旁陪同檢查 AI 實作成果', width: 1600, height: 1200 },
    ],
    decks: [
      { url: 'https://ccvs3.dawsonwang.com', title: '體驗一日軟體工程師', segment: '上午' },
      { url: 'https://ccvs-wall.dawsonwang.com/', title: '成果牆', segment: '學員作品' },
    ],
  },
  {
    id: 'sinlau-0907',
    date: '2026-09-07',
    venue: '臺南新樓醫院',
    title: '把雜事交給 AI，把時間留給病人',
    summary: '從醫事人員的日常痛點開始，現場用舉手調查調整內容與實作節奏。',
    photos: [
      { src: '/speaking/sinlau-0907-01.webp', alt: 'Dawson Wang 在臺南新樓醫院課程封面投影前說明醫事人員的 AI 協作實戰', width: 1200, height: 1600 },
      { src: '/speaking/sinlau-0907-02.webp', alt: '臺南新樓醫院教室內，多位醫事人員在筆電前舉手回應 Dawson Wang 的現場調查', width: 1600, height: 1200 },
      { src: '/speaking/sinlau-0907-03.webp', alt: '從臺南新樓醫院教室側後方拍攝 Dawson Wang 授課，多位醫事人員在筆電前跟著實作', width: 1200, height: 1600 },
    ],
    decks: [{ url: 'https://slide.dawsonwang.com/0907-tainan-sinlau', title: '把雜事交給 AI，把時間留給病人', segment: '完整簡報' }],
  },
  {
    id: 'qimei-jiali-0917',
    date: '2026-09-17',
    venue: '佳里奇美醫院',
    title: '把雜事交給 AI，把時間留給病人',
    summary: '以六個常見工作痛點安排實作，讓學員把方法直接套進自己的工作。',
    photos: [
      { src: '/speaking/qimei-jiali-2026.webp', alt: 'Dawson Wang 在佳里奇美醫院投影幕前講解如何把日常工作交給 AI 處理', width: 1200, height: 1600 },
      { src: '/speaking/qimei-jiali-2026-02.webp', alt: 'Dawson Wang 在佳里奇美醫院課程封面投影前介紹醫事人員 AI 協作實戰', width: 1200, height: 1600 },
      { src: '/speaking/qimei-jiali-2026-03.webp', alt: '佳里奇美醫院教室另一側視角，Dawson Wang 手持麥克風在課程封面投影前授課', width: 1200, height: 1600 },
    ],
    decks: [{ url: 'https://slide.dawsonwang.com/0917-qimei-jiali', title: '把雜事交給 AI，把時間留給病人', segment: '完整簡報' }],
  },
  {
    id: 'qimei-liuying-0921',
    date: '2026-09-21',
    venue: '柳營奇美醫院',
    title: '把雜事交給 AI，把時間留給病人',
    summary: '把問答、長文件、交接與可編輯簡報串成一條完整工作流。',
    photos: [
      { src: '/speaking/qimei-liuying-2026.webp', alt: 'Dawson Wang 在柳營奇美醫院教室授課，學員在筆電前跟著進行 AI 實作', width: 1200, height: 1600 },
      { src: '/speaking/qimei-liuying-2026-02.webp', alt: '柳營奇美醫院學員使用筆電實作，Dawson Wang 在投影幕前說明 AI 工作落差', width: 900, height: 1600 },
      { src: '/speaking/qimei-liuying-2026-03.webp', alt: '柳營奇美醫院教室側面全景，Dawson Wang 在投影幕前授課，多位醫事人員圍桌使用筆電實作', width: 900, height: 1600 },
    ],
    decks: [{ url: 'https://slide.dawsonwang.com/0921-qimei-liuying', title: '把雜事交給 AI，把時間留給病人', segment: '完整簡報' }],
  },
  {
    id: 'freelancer-lab-1022',
    date: '2026-10-22',
    venue: '接案人生研究所 Vol.3',
    title: '接案大小事，AI 可以幫你多少？',
    summary: '40+ 位參與者到場。從整理客戶資料開始，分享 AI 如何協助接案溝通、報價與日常行政，並交流資安與實際使用上的問題。',
    photos: [
      { src: '/speaking/freelancer-lab-1022-speaker.webp', alt: 'Dawson Wang 在接案人生研究所拿著麥克風講解，指向 AI 講師與顧問的投影片，參與者在長桌前聆聽', width: 1600, height: 900 },
      { src: '/speaking/freelancer-lab-1022-audience.webp', alt: '接案人生研究所 Vol.3 分享結束後，Dawson Wang 與參與者在活動教室內一起合照', width: 1600, height: 900 },
    ],
    decks: [{ url: 'https://sharing.dawsonwang.com/talks/zqRfUpFmdveAvOR9tixCPg/', title: '接案大小事，AI 可以幫你多少？', segment: '完整簡報' }],
  },
];
