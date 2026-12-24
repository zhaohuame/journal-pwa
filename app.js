/* 日记 Journal PWA — IndexedDB (journal_db) + Google Drive Sync + Local JSON Import
 * Zero build step. Handles 9,773+ records smoothly via paginated infinite scroll.
 */
(function () {
  "use strict";

  const DB_NAME = "journal_db";
  const DB_VERSION = 1;
  const STORE_ENTRIES = "entries";
  const STORE_EDITS = "user_edits";
  const STORE_META = "meta";
  const PAGE_SIZE = 35;
  const TODAY = "2026-12-24";
  const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.readonly";

  /* Offline SVG atmospheric scenes for sample & user-composed entries */
  const SCENES = {
    mannum_sunset: {
      label: "默里河日落",
      svg: () => `<svg viewBox="0 0 400 260" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
        <defs><linearGradient id="msS" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#3c3477"/><stop offset="50%" stop-color="#b85b7c"/><stop offset="82%" stop-color="#f59e62"/><stop offset="100%" stop-color="#fde68a"/></linearGradient>
        <linearGradient id="msW" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ea8c68"/><stop offset="60%" stop-color="#58467a"/><stop offset="100%" stop-color="#221e3e"/></linearGradient></defs>
        <rect width="400" height="162" fill="url(#msS)"/><circle cx="215" cy="128" r="38" fill="#fff4d1" opacity="0.92"/>
        <path d="M0 156 Q80 120 150 144 T300 132 T400 150 L400 165 L0 165Z" fill="#4f375c" opacity="0.88"/>
        <rect y="162" width="400" height="98" fill="url(#msW)"/>
        <g fill="#fff1c2" opacity="0.6"><rect x="172" y="170" width="88" height="3" rx="2"/><rect x="155" y="181" width="120" height="2.6" rx="2" opacity="0.7"/></g>
      </svg>`
    },
    camping_tent: {
      label: "星空营火",
      svg: () => `<svg viewBox="0 0 400 260" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
        <defs><linearGradient id="ctS" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0e1329"/><stop offset="70%" stop-color="#232c59"/><stop offset="100%" stop-color="#4b4b83"/></linearGradient></defs>
        <rect width="400" height="260" fill="url(#ctS)"/>
        <g fill="#fff" opacity="0.85"><circle cx="60" cy="36" r="1.5"/><circle cx="130" cy="24" r="1.2"/><circle cx="220" cy="50" r="1.5"/><circle cx="315" cy="40" r="1.7"/></g>
        <path d="M332 42a22 22 0 1 0 22 30 18 18 0 1 1-22-30Z" fill="#fef3c7"/>
        <path d="M0 190 Q110 145 215 178 T400 166 L400 260 L0 260Z" fill="#171b2f"/>
        <polygon points="108,210 162,134 218,210" fill="#f59e0b"/><polygon points="145,210 162,158 179,210" fill="#fef3c7" opacity="0.9"/>
        <path d="M254 206 C248 190 258 180 262 172 C269 184 276 192 269 206Z" fill="#fb923c"/>
      </svg>`
    },
    river_morning: {
      label: "晨雾河岸",
      svg: () => `<svg viewBox="0 0 400 260" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
        <defs><linearGradient id="rmS" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#9bd0e8"/><stop offset="55%" stop-color="#d8ecf5"/><stop offset="100%" stop-color="#f7efe3"/></linearGradient></defs>
        <rect width="400" height="260" fill="url(#rmS)"/><path d="M0 156 Q90 124 190 152 T400 142 L400 205 L0 205Z" fill="#4d7f79"/>
        <rect y="176" width="400" height="84" fill="#89bcc9"/><ellipse cx="155" cy="146" rx="115" ry="18" fill="#fff" opacity="0.45"/>
      </svg>`
    },
    pho_bowl: {
      label: "热腾腾牛肉河粉",
      svg: () => `<svg viewBox="0 0 400 260" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
        <rect width="400" height="260" fill="#3a2520"/><circle cx="200" cy="136" r="100" fill="#f8f5ef"/>
        <circle cx="200" cy="136" r="82" fill="#d99443"/>
        <path d="M138 130 Q180 96 238 122 T266 150" fill="none" stroke="#fff7e2" stroke-width="5" stroke-linecap="round"/>
        <ellipse cx="168" cy="118" rx="22" ry="12" fill="#a85346"/><circle cx="202" cy="108" r="6" fill="#4caf50"/><circle cx="236" cy="128" r="4.5" fill="#e53935"/>
      </svg>`
    },
    dim_sum: {
      label: "港式早茶点心",
      svg: () => `<svg viewBox="0 0 400 260" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
        <rect width="400" height="260" fill="#e6c79c"/><circle cx="158" cy="134" r="80" fill="#b9834b"/><circle cx="158" cy="134" r="64" fill="#f7eedf"/>
        <ellipse cx="136" cy="116" rx="21" ry="15" fill="#fffaf0"/><ellipse cx="178" cy="118" rx="21" ry="15" fill="#fffaf0"/><ellipse cx="156" cy="158" rx="23" ry="16" fill="#fffaf0"/>
        <circle cx="294" cy="146" r="54" fill="#a84336"/><circle cx="294" cy="146" r="42" fill="#f6e7d4"/>
      </svg>`
    },
    river_walk: {
      label: "河岸散步黄昏",
      svg: () => `<svg viewBox="0 0 400 260" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
        <defs><linearGradient id="rwS" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#6e77c9"/><stop offset="55%" stop-color="#c493d6"/><stop offset="100%" stop-color="#ffd0b5"/></linearGradient></defs>
        <rect width="400" height="260" fill="url(#rwS)"/><circle cx="292" cy="110" r="26" fill="#fff5df" opacity="0.9"/>
        <path d="M0 156 L400 156 L400 260 L0 260Z" fill="#4f5684"/><path d="M180 156 L245 156 L355 260 L75 260Z" fill="#d9c6c4" opacity="0.88"/>
      </svg>`
    },
    coffee_desk: {
      label: "午后咖啡与笔记",
      svg: () => `<svg viewBox="0 0 400 260" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
        <rect width="400" height="260" fill="#e5e0f3"/><rect x="48" y="42" width="184" height="178" rx="16" fill="#fff"/>
        <rect x="66" y="68" width="104" height="8" rx="4" fill="#5b5ce6" opacity="0.3"/><rect x="66" y="92" width="142" height="5" rx="2.5" fill="#9ca3af" opacity="0.4"/>
        <circle cx="292" cy="148" r="54" fill="#fff"/><circle cx="292" cy="148" r="42" fill="#6d4c41"/>
        <path d="M276 146 C282 130 302 130 308 146 C302 162 282 162 276 146Z" fill="#f3e5d8" opacity="0.8"/>
      </svg>`
    },
    music_vinyl: {
      label: "深夜黑胶时刻",
      svg: () => `<svg viewBox="0 0 400 260" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
        <defs><linearGradient id="mvB" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2c2459"/><stop offset="100%" stop-color="#a855f7"/></linearGradient></defs>
        <rect width="400" height="260" fill="url(#mvB)"/><circle cx="190" cy="130" r="88" fill="#14131c"/><circle cx="190" cy="130" r="32" fill="#f472b6"/><circle cx="190" cy="130" r="9" fill="#14131c"/>
      </svg>`
    }
  };

  const MOODS = [
    { label: "治愈", icon: "✨" },
    { label: "惬意", icon: "🌿" },
    { label: "开心", icon: "😊" },
    { label: "专注", icon: "🎧" },
    { label: "充实", icon: "🔥" },
    { label: "思考", icon: "💭" },
    { label: "期待", icon: "🌅" }
  ];

  const PROMPTS = [
    "今天哪一个小小的瞬间，让你突然觉得生活很温柔？",
    "如果用三个词形容这一周，你会选哪三个词？为什么？",
    "最近一次让你彻底放下手机、沉浸当下的时刻是什么时候？",
    "今天吃到的哪一口食物或听到的哪首歌，让你想再次回味？",
    "这周有什么卡住后来又想通的问题，值得给自己一个掌声？",
    "给一个月后的自己留一句话，你最想提醒自己什么？"
  ];

  const SUGGESTIONS = {
    recommended: [
      {
        id: "sg-1",
        kind: "照片与地点 · 出行",
        title: "Mannum 露营周末",
        meta: "3 张照片 · Mannum Riverfront",
        prompt: "在营火旁边安静坐着的时候，脑海里最先浮现的是什么？",
        photos: ["mannum_sunset", "camping_tent", "river_morning"],
        location: "Mannum Riverfront",
        mood: "治愈",
        tags: ["出行/旅行露营与户外游玩", "摄影/户外自然与风景"]
      },
      {
        id: "sg-2",
        kind: "餐饮探店 · 晚餐",
        title: "Adelaide Pho 晚餐",
        meta: "Adelaide CBD · 越南牛肉河粉",
        prompt: "这一晚的热汤面，是不是刚好抚平了一整天的疲惫？",
        photos: ["pho_bowl"],
        location: "Adelaide Pho",
        mood: "惬意",
        tags: ["餐饮/外出探店与用餐", "摄影/美食餐饮记录"]
      },
      {
        id: "sg-3",
        kind: "运动与步行 · 4.2 km",
        title: "傍晚散步 4.2 km",
        meta: "Torrens Riverbank · 46 分钟",
        prompt: "沿着河岸散步时，有没有什么原本纠结的事突然想通了？",
        photos: ["river_walk"],
        location: "Torrens Riverbank",
        mood: "充实",
        tags: ["运动/健身与骑行锻炼", "足迹/日常位置轨迹"]
      }
    ],
    recent: [
      {
        id: "sg-4",
        kind: "港式早茶 · 聚餐",
        title: "Little Canton 早茶小聚",
        meta: "Chinatown · 虾饺与热乌龙",
        prompt: "和熟悉的人围坐一桌吃早茶，最难忘的聊天片段是什么？",
        photos: ["dim_sum"],
        location: "Little Canton",
        mood: "开心",
        tags: ["餐饮/外食聚餐与居家做饭", "社交/家庭亲友与纪念日"]
      },
      {
        id: "sg-5",
        kind: "午后专注 · 笔记",
        title: "咖啡与工作复盘",
        meta: "家里书桌 · 专注 2 小时",
        prompt: "记下一个今天搞定的小突破，或者明天最想推进的一件事。",
        photos: ["coffee_desk"],
        location: "家里书桌",
        mood: "专注",
        tags: ["工作/软件开发与数据工程", "日记/日常心境与生活随笔"]
      },
      {
        id: "sg-6",
        kind: "今日音乐时刻",
        title: "午后单曲循环",
        meta: "坂本龙一 · Merry Christmas Mr. Lawrence",
        prompt: "这首歌最让你触动的段落，让你想起了哪个画面？",
        photos: ["music_vinyl"],
        location: "家里书桌",
        music: "坂本龙一 · Merry Christmas Mr. Lawrence",
        mood: "思考",
        tags: ["日记/日常心境与生活随笔"]
      }
    ]
  };

  /* Realistic sample records matching the EXACT calendar_events_tagged_2026-12-24.json schema */
  const SAMPLE_EVENTS = [
    {
      calendar_name: "Personal Events",
      calendar_id: "personal",
      event_id: "sample_journal_20261224",
      title: "平安夜午后：把这一年的碎片轻轻整理好",
      start: "2026-12-24T12:40:00+10:30",
      end: "2026-12-24T13:30:00+10:30",
      location_raw: "家里书桌, Adelaide",
      location_category: "生活/居家停留",
      location_sub_type: "安静书桌",
      tags: ["日记/日常心境与生活随笔", "科技/AI工具与自动化折腾"],
      event_type: "DEFAULT",
      status: "confirmed",
      _body: "今天阿德莱德的阳光格外干净。午后煮了一杯热咖啡，顺手把这几个月积累的笔记和自动化工具理了一遍。点击右上角「☁」即可一键导入你的 9,773 条真实日历事件 JSON。",
      _photos: ["coffee_desk"],
      _mood: "专注",
      _music: "坂本龙一 · Merry Christmas Mr. Lawrence",
      _prompt: "如果用三个词形容这一周，你会选哪三个词？为什么？",
      _audioDuration: 42,
      _bookmarked: true
    },
    {
      calendar_name: "Timeline",
      calendar_id: "timeline",
      event_id: "sample_pho_20261223",
      title: "Adelaide Pho",
      start: "2026-12-23T20:10:00+10:30",
      end: "2026-12-23T21:05:00+10:30",
      location_raw: "Adelaide Pho, Waymouth St, Adelaide SA",
      location_category: "餐饮/外出探店与用餐",
      location_sub_type: "越南河粉餐馆",
      tags: ["餐饮/外出探店与用餐", "餐饮/餐厅堂食"],
      event_type: "DEFAULT",
      status: "confirmed",
      _body: "下班后微风有点凉，拐进熟悉的 Adelaide Pho 点了一碗生牛肉河粉，挤上青柠和九层塔，第一口热汤下去整个人都放松下来。",
      _photos: ["pho_bowl"],
      _mood: "惬意"
    },
    {
      calendar_name: "Media",
      calendar_id: "media",
      event_id: "sample_mannum_20261221",
      title: "Mannum Riverfront 露营周末与星空",
      start: "2026-12-21T18:50:00+10:30",
      end: "2026-12-21T21:30:00+10:30",
      location_raw: "Mannum Riverfront, South Australia",
      location_category: "出行/旅行露营与户外游玩",
      location_sub_type: "河畔露营地",
      tags: ["出行/旅行露营与户外游玩", "摄影/户外自然与风景"],
      event_type: "DEFAULT",
      status: "confirmed",
      _body: "周六下午在默里河畔搭好帐篷，天空从淡紫染成橘金色。入夜生起小营火，银河非常清晰；第二天清晨被河面薄雾叫醒，手冲一壶热咖啡。",
      _photos: ["mannum_sunset", "camping_tent", "river_morning"],
      _mood: "治愈",
      _music: "周杰伦 · 晴天",
      _audioDuration: 68,
      _bookmarked: true
    },
    {
      calendar_name: "Timeline",
      calendar_id: "timeline",
      event_id: "sample_dimsum_20261219",
      title: "Little Canton 早茶",
      start: "2026-12-19T11:20:00+10:30",
      end: "2026-12-19T12:45:00+10:30",
      location_raw: "Little Canton, Chinatown, Adelaide",
      location_category: "餐饮/外食聚餐与居家做饭",
      location_sub_type: "港式早茶餐厅",
      tags: ["餐饮/外食聚餐与居家做饭", "社交/家庭亲友与纪念日"],
      event_type: "DEFAULT",
      status: "confirmed",
      _body: "水晶虾饺皮薄弹牙，叉烧包热气腾腾，搭配一壶温热乌龙茶，慢慢聊起了明年的几个小旅行计划。",
      _photos: ["dim_sum"],
      _mood: "开心"
    },
    {
      calendar_name: "Timeline",
      calendar_id: "timeline",
      event_id: "sample_walk_20261218",
      title: "Torrens 河岸傍晚散步 4.2 km",
      start: "2026-12-18T19:30:00+10:30",
      end: "2026-12-18T20:16:00+10:30",
      location_raw: "Torrens Riverbank, Adelaide",
      location_category: "运动/健身与骑行锻炼",
      location_sub_type: "河岸步道",
      tags: ["运动/健身与骑行锻炼", "足迹/日常位置轨迹"],
      event_type: "DEFAULT",
      status: "confirmed",
      _body: "戴着耳机沿着河岸走了整整 46 分钟，晚霞把步道染成温柔的粉紫色。",
      _photos: ["river_walk"],
      _mood: "充实",
      _audioDuration: 31
    }
  ];

  const FEED_FILTERS = [
    { key: "all", label: "全部" },
    { key: "Personal Events", label: "Personal" },
    { key: "Media", label: "Media" },
    { key: "Timeline", label: "Timeline" },
    { key: "photos", label: "有照片" },
    { key: "places", label: "有位置" },
    { key: "bookmarks", label: "已收藏" },
    { key: "drafts", label: "草稿" }
  ];

  /* -------------------- IndexedDB Helper -------------------- */
  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_ENTRIES)) {
          const s = db.createObjectStore(STORE_ENTRIES, { keyPath: "event_id" });
          s.createIndex("dateKey", "dateKey", { unique: false });
          s.createIndex("calendar_name", "calendar_name", { unique: false });
          s.createIndex("tags", "tags", { unique: false, multiEntry: true });
        }
        if (!db.objectStoreNames.contains(STORE_EDITS)) {
          db.createObjectStore(STORE_EDITS, { keyPath: "event_id" });
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META, { keyPath: "key" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  async function idbGetAll(storeName) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readonly");
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbPut(storeName, obj) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).put(obj);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function idbDelete(storeName, key) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function idbClear(storeName) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function idbBulkPut(storeName, items, onProgress) {
    const db = await openDB();
    const chunkSize = 500;
    for (let i = 0; i < items.length; i += chunkSize) {
      const chunk = items.slice(i, i + chunkSize);
      await new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, "readwrite");
        const st = tx.objectStore(storeName);
        for (let j = 0; j < chunk.length; j++) st.put(chunk[j]);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      if (onProgress) onProgress(Math.min(1, (i + chunk.length) / Math.max(1, items.length)));
      await new Promise(r => setTimeout(r, 0)); // yield for smooth UI
    }
  }

  async function getMeta(key, fallback = null) {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_META, "readonly");
      const req = tx.objectStore(STORE_META).get(key);
      req.onsuccess = () => resolve(req.result ? req.result.value : fallback);
      req.onerror = () => resolve(fallback);
    });
  }

  async function setMeta(key, value) {
    return idbPut(STORE_META, { key, value });
  }

  /* -------------------- Schema Normalization -------------------- */
  function extractDateAndTime(isoStr) {
    const s = String(isoStr || TODAY);
    const dateKey = s.slice(0, 10);
    let time = "00:00";
    if (s.includes("T") && s.length >= 16) {
      time = s.slice(11, 16);
    }
    return { dateKey, time };
  }

  function normalizeEvent(raw) {
    const { dateKey, time } = extractDateAndTime(raw.start);
    const tags = Array.isArray(raw.tags)
      ? raw.tags.map(t => String(t).trim()).filter(Boolean)
      : [];
    const attachments = Array.isArray(raw.attachments) ? raw.attachments : [];
    const mediaUrl = raw.media_url || raw.photo_url || raw.image_url || "";
    const driveFileId = raw.drive_file_id || "";
    const htmlLink = raw.htmlLink || raw.link || "";

    return {
      event_id: String(raw.event_id || raw.id || "ev-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7)),
      calendar_name: raw.calendar_name || "Personal Events",
      calendar_id: raw.calendar_id || "personal",
      title: String(raw.title || raw.summary || "无标题记录"),
      start: raw.start || dateKey,
      end: raw.end || raw.start || dateKey,
      dateKey,
      time,
      location_raw: raw.location_raw || raw.location || "",
      location_category: raw.location_category || "",
      location_sub_type: raw.location_sub_type || "",
      tags,
      event_type: raw.event_type || "DEFAULT",
      status: raw.status || "confirmed",
      body: raw._body || raw.body || raw.description || "",
      photos: Array.isArray(raw._photos) ? raw._photos : (Array.isArray(raw.photos) ? raw.photos : []),
      mood: raw._mood || raw.mood || "",
      music: raw._music || raw.music || "",
      prompt: raw._prompt || raw.prompt || "",
      audioDuration: Number(raw._audioDuration || raw.audioDuration || 0),
      bookmarked: Boolean(raw._bookmarked || raw.bookmarked),
      draft: Boolean(raw._draft || raw.draft),
      drive_file_id: driveFileId,
      media_url: mediaUrl,
      htmlLink,
      attachments,
      isUserCreated: Boolean(raw.isUserCreated)
    };
  }

  function applyUserEdits(baseEntries, editsMap) {
    const merged = [];
    const seen = new Set();
    for (let i = 0; i < baseEntries.length; i++) {
      const base = baseEntries[i];
      seen.add(base.event_id);
      const patch = editsMap.get(base.event_id);
      if (patch && patch.deleted) continue;
      if (patch) {
        merged.push({ ...base, ...patch, event_id: base.event_id, hasEdit: true });
      } else {
        merged.push(base);
      }
    }
    // Append purely user-created entries
    editsMap.forEach((patch, id) => {
      if (!seen.has(id) && !patch.deleted) {
        const norm = normalizeEvent({ ...patch, event_id: id, isUserCreated: true });
        merged.push({ ...norm, hasEdit: true });
      }
    });
    merged.sort((a, b) => (b.dateKey + "T" + b.time).localeCompare(a.dateKey + "T" + a.time));
    return merged;
  }

  /* -------------------- App State -------------------- */
  const state = {
    rawEntries: [],
    editsMap: new Map(),
    entries: [], // merged & sorted
    filteredFeed: [],
    renderedCount: 0,
    tagCounts: new Map(),
    groupCounts: new Map(),
    vocabCache: {},
    isSample: true,
    theme: "light",
    activeFilter: "all",
    activeSheet: null,
    suggTab: "recommended",
    searchQuery: "",
    searchGroup: "全部",
    searchSubTags: new Set(),
    searchSource: "all",
    searchRenderedCount: 0,
    detailId: null,
    carouselIndex: 0,
    openMenuId: null,
    pendingConfirmAction: null,
    playingAudioId: null,
    audioProgress: {},
    clientId: "",
    accessToken: null,
    syncStatus: "",
    syncProgress: 0,
    lastImportAt: "",
    lastDriveSyncAt: "",
    editor: createBlankEditor()
  };

  let audioTimer = null;
  let recTimer = null;
  let toastTimer = null;
  let sentinelObserver = null;

  function createBlankEditor(seed = {}) {
    return {
      event_id: seed.event_id || null,
      isNew: !seed.event_id,
      dateKey: seed.dateKey || TODAY,
      time: seed.time || currentTimeStr(),
      title: seed.title || "",
      body: seed.body || "",
      photos: seed.photos ? [...seed.photos] : [],
      location_raw: seed.location_raw || "",
      mood: seed.mood || "",
      music: seed.music || "",
      prompt: seed.prompt || PROMPTS[Math.floor(Math.random() * PROMPTS.length)],
      tags: seed.tags ? [...seed.tags] : ["日记/日常心境与生活随笔"],
      audioDuration: seed.audioDuration || 0,
      bookmarked: !!seed.bookmarked,
      draft: !!seed.draft,
      calendar_name: seed.calendar_name || "Personal Events",
      drawer: null,
      recording: false,
      recSeconds: 0
    };
  }

  function currentTimeStr() {
    const d = new Date();
    return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function countWords(text) {
    return String(text || "").replace(/\s+/g, "").length;
  }

  function formatDuration(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }

  function formatDateChinese(iso) {
    const [y, m, d] = String(iso || TODAY).split("-").map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    const wds = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
    return `${y}年${m}月${d}日 ${wds[dt.getDay()]}`;
  }

  function getGroupLabel(iso) {
    if (iso === "2026-12-24") return "今天 · 12月24日 周四";
    if (iso === "2026-12-23") return "昨天 · 12月23日 周三";
    const [y, m] = String(iso || TODAY).split("-");
    return `${y}年${Number(m || 1)}月`;
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2300);
  }

  function rebuildIndexes() {
    state.entries = applyUserEdits(state.rawEntries, state.editsMap);
    const tMap = new Map();
    const gMap = new Map();
    for (let i = 0; i < state.entries.length; i++) {
      const e = state.entries[i];
      const tags = e.tags || [];
      for (let j = 0; j < tags.length; j++) {
        const tag = tags[j];
        tMap.set(tag, (tMap.get(tag) || 0) + 1);
        const grp = tag.includes("/") ? tag.split("/")[0] : tag;
        gMap.set(grp, (gMap.get(grp) || 0) + 1);
      }
    }
    state.tagCounts = tMap;
    state.groupCounts = gMap;
    const sub = document.getElementById("studioSubtitle");
    if (sub) sub.textContent = `IndexedDB 已缓存 ${state.entries.length.toLocaleString()} 条 · 手动修改 ${state.editsMap.size} 项`;
    const hint = document.getElementById("sampleHintBtn");
    if (hint) hint.style.display = state.isSample ? "flex" : "none";
  }

  /* -------------------- Theme -------------------- */
  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme);
    const meta = document.getElementById("themeColorMeta");
    if (meta) meta.setAttribute("content", state.theme === "dark" ? "#000000" : "#5b5ce6");
    const isDark = state.theme === "dark";
    const sun = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>`;
    const moon = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>`;
    document.getElementById("innerThemeBtn").innerHTML = isDark ? sun : moon;
    document.getElementById("outerThemeIcon").innerHTML = isDark ? sun : moon;
    document.getElementById("outerThemeLabel").textContent = isDark ? "浅色" : "深色";
  }

  async function toggleTheme() {
    state.theme = state.theme === "dark" ? "light" : "dark";
    applyTheme();
    await setMeta("theme", state.theme);
  }

  /* -------------------- Navigation & Sheets -------------------- */
  function updateStudioNav() {
    document.getElementById("navFeedBtn").classList.toggle("active", !state.activeSheet && !state.detailId);
    document.getElementById("navSuggBtn").classList.toggle("active", state.activeSheet === "suggestions");
    document.getElementById("navSearchBtn").classList.toggle("active", state.activeSheet === "search");
    document.getElementById("navInsightBtn").classList.toggle("active", state.activeSheet === "insights");
    document.getElementById("navSyncBtn").classList.toggle("active", state.activeSheet === "sync");
  }

  function openSheet(name) {
    state.openMenuId = null;
    state.activeSheet = name;
    document.getElementById("backdrop").classList.add("open");
    ["suggestionsSheet", "editorSheet", "insightsSheet", "searchSheet", "syncSheet"].forEach(id => {
      document.getElementById(id).classList.remove("open");
    });
    if (name === "suggestions") {
      renderSuggestions();
      document.getElementById("suggestionsSheet").classList.add("open");
    } else if (name === "editor") {
      renderEditor();
      document.getElementById("editorSheet").classList.add("open");
    } else if (name === "insights") {
      renderInsights();
      document.getElementById("insightsSheet").classList.add("open");
    } else if (name === "search") {
      renderSearch();
      document.getElementById("searchSheet").classList.add("open");
    } else if (name === "sync") {
      renderSyncSheet();
      document.getElementById("syncSheet").classList.add("open");
    }
    updateStudioNav();
  }

  function closeAllSheets() {
    stopRecording();
    state.activeSheet = null;
    document.getElementById("backdrop").classList.remove("open");
    ["suggestionsSheet", "editorSheet", "insightsSheet", "searchSheet", "syncSheet"].forEach(id => {
      document.getElementById(id).classList.remove("open");
    });
    document.getElementById("confirmDialog").classList.remove("open");
    updateStudioNav();
  }

  function openConfirm(title, desc, onConfirm) {
    document.getElementById("confirmTitle").textContent = title;
    document.getElementById("confirmDesc").textContent = desc;
    state.pendingConfirmAction = onConfirm;
    document.getElementById("backdrop").classList.add("open");
    document.getElementById("confirmDialog").classList.add("open");
  }

  /* -------------------- Stats & Feed (Paginated Infinite Scroll) -------------------- */
  function computeStats() {
    const published = state.entries.filter(e => !e.draft);
    const totalWords = state.entries.reduce((acc, e) => acc + countWords(e.title) + countWords(e.body), 0);
    const dateSet = new Set(published.map(e => e.dateKey));
    let streak = 0;
    const cursor = new Date(2026, 11, 24);
    while (true) {
      const k = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}-${String(cursor.getDate()).padStart(2, "0")}`;
      if (dateSet.has(k)) { streak++; cursor.setDate(cursor.getDate() - 1); }
      else break;
    }
    const places = new Set(state.entries.map(e => e.location_raw).filter(Boolean)).size;
    const bookmarked = state.entries.filter(e => e.bookmarked).length;
    return { total: state.entries.length, published: published.length, words: totalWords, streak: Math.max(streak, dateSet.size ? 1 : 0), places, bookmarked };
  }

  function renderStats() {
    const s = computeStats();
    document.getElementById("statsStrip").innerHTML = `
      <button class="stat-pill" data-open-insights="true" type="button">
        <div class="stat-pill-top">记录总数</div>
        <div class="stat-pill-val">${s.total.toLocaleString()}<span>条</span></div>
      </button>
      <button class="stat-pill" data-open-insights="true" type="button">
        <div class="stat-pill-top">层级标签</div>
        <div class="stat-pill-val">${state.tagCounts.size}<span>个</span></div>
      </button>
      <button class="stat-pill" data-open-insights="true" type="button">
        <div class="stat-pill-top">当前连续</div>
        <div class="stat-pill-val">${s.streak}<span>天</span></div>
      </button>
    `;
  }

  function filterFeedList(key) {
    return state.entries.filter(e => {
      if (key === "all") return true;
      if (key === "Personal Events" || key === "Media" || key === "Timeline") return e.calendar_name === key;
      if (key === "photos") return (e.photos && e.photos.length > 0) || !!e.media_url || !!e.drive_file_id;
      if (key === "places") return !!e.location_raw;
      if (key === "bookmarks") return !!e.bookmarked;
      if (key === "drafts") return !!e.draft;
      return true;
    });
  }

  function renderFilterBar() {
    document.getElementById("filterBar").innerHTML = FEED_FILTERS.map(f => {
      const c = filterFeedList(f.key).length;
      return `<button class="chip ${state.activeFilter === f.key ? "active" : ""}" data-filter="${escapeHtml(f.key)}" type="button">
        <span>${f.label}</span><span class="dot-count">${c.toLocaleString()}</span>
      </button>`;
    }).join("");
  }

  function getCalBadgeClass(cal) {
    if (cal === "Personal Events") return "cal-personal";
    if (cal === "Media") return "cal-media";
    if (cal === "Timeline") return "cal-timeline";
    return "";
  }

  function renderEntryCard(entry) {
    const photos = (entry.photos || []).slice(0, 3);
    const moodObj = MOODS.find(m => m.label === entry.mood);
    let collageHtml = "";
    if (photos.length > 0) {
      collageHtml = `<div class="collage count-${photos.length}">
        ${photos.map((pk, idx) => {
          const sc = SCENES[pk] || SCENES.mannum_sunset;
          return `<div class="tile">${sc.svg()}${idx === 0 ? `<span class="tile-caption">${escapeHtml(sc.label)}</span>` : ""}</div>`;
        }).join("")}
      </div>`;
    } else if (entry.media_url) {
      collageHtml = `<div class="collage count-1"><div class="tile"><img src="${escapeHtml(entry.media_url)}" alt="" loading="lazy"/></div></div>`;
    }

    const menuOpen = state.openMenuId === entry.event_id;
    const shownTags = (entry.tags || []).slice(0, 3);

    return `
      <article class="entry-card" data-open-detail="${escapeHtml(entry.event_id)}">
        <div class="meta-row" style="justify-content:space-between;">
          <span class="source-badge ${entry.draft ? "cal-draft" : getCalBadgeClass(entry.calendar_name)}">${entry.draft ? "草稿" : escapeHtml(entry.calendar_name)}</span>
          ${entry.hasEdit ? `<span class="source-badge">已手动编辑</span>` : ""}
        </div>
        ${collageHtml}
        <div class="meta-row">
          ${entry.location_raw ? `<span class="meta-chip location"><span class="truncate">📍 ${escapeHtml(entry.location_raw)}</span></span>` : ""}
          ${entry.mood ? `<span class="meta-chip">${moodObj ? moodObj.icon + " " : ""}${escapeHtml(entry.mood)}</span>` : ""}
          ${shownTags.map(t => `<span class="meta-chip tag">#${escapeHtml(t)}</span>`).join("")}
        </div>
        ${entry.prompt ? `<div class="prompt-tag">✦ ${escapeHtml(entry.prompt)}</div>` : ""}
        <h3 class="entry-title">${escapeHtml(entry.title)}</h3>
        ${entry.body ? `<p class="entry-preview">${escapeHtml(entry.body)}</p>` : ""}
        ${buildAudioWidget(entry)}
        <div class="card-footer">
          <div class="card-date">${escapeHtml(entry.dateKey)} · ${escapeHtml(entry.time)}</div>
          <div class="card-actions">
            <button class="card-action-btn ${entry.bookmarked ? "bookmarked" : ""}" data-bookmark="${escapeHtml(entry.event_id)}" type="button" aria-label="收藏">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="${entry.bookmarked ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round">
                <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2Z"/>
              </svg>
            </button>
            <button class="card-action-btn" data-toggle-menu="${escapeHtml(entry.event_id)}" type="button" aria-label="更多操作">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                <circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/>
              </svg>
            </button>
            ${menuOpen ? `
              <div class="popover-menu" data-menu-box="true">
                <button class="menu-item" data-menu-edit="${escapeHtml(entry.event_id)}" type="button">编辑日记 / 标签</button>
                <button class="menu-item" data-bookmark="${escapeHtml(entry.event_id)}" type="button">${entry.bookmarked ? "取消收藏" : "加入收藏"}</button>
                <button class="menu-item" data-menu-copy="${escapeHtml(entry.event_id)}" type="button">复制文本</button>
                <button class="menu-item danger" data-menu-delete="${escapeHtml(entry.event_id)}" type="button">删除记录</button>
              </div>
            ` : ""}
          </div>
        </div>
      </article>
    `;
  }

  function renderFeed(reset = true) {
    renderStats();
    renderFilterBar();
    state.filteredFeed = filterFeedList(state.activeFilter);
    const container = document.getElementById("feedContainer");

    if (reset) {
      state.renderedCount = 0;
      container.innerHTML = "";
    }

    if (state.filteredFeed.length === 0) {
      container.innerHTML = `<div class="empty-state">
        <div class="empty-state-title">当前筛选暂无记录</div>
        <div style="font-size:12.5px;">点击下方「+」新建，或到「数据与同步」导入 JSON</div>
      </div>`;
      document.getElementById("feedSentinel").textContent = "";
      return;
    }

    appendNextFeedPage();
  }

  function appendNextFeedPage() {
    if (state.renderedCount >= state.filteredFeed.length) {
      document.getElementById("feedSentinel").textContent = `已显示全部 ${state.filteredFeed.length.toLocaleString()} 条记录`;
      return;
    }
    const container = document.getElementById("feedContainer");
    const slice = state.filteredFeed.slice(state.renderedCount, state.renderedCount + PAGE_SIZE);
    let lastGroup = container.dataset.lastGroup || "";
    if (state.renderedCount === 0) lastGroup = "";

    let html = "";
    slice.forEach(entry => {
      const g = getGroupLabel(entry.dateKey);
      if (g !== lastGroup) {
        html += `<div class="group-label"><span>${escapeHtml(g)}</span></div>`;
        lastGroup = g;
      }
      html += renderEntryCard(entry);
    });
    container.dataset.lastGroup = lastGroup;
    container.insertAdjacentHTML("beforeend", html);
    state.renderedCount += slice.length;

    const remaining = state.filteredFeed.length - state.renderedCount;
    document.getElementById("feedSentinel").textContent = remaining > 0
      ? `下滑加载更多（剩余 ${remaining.toLocaleString()} 条）`
      : `已显示全部 ${state.filteredFeed.length.toLocaleString()} 条记录`;
  }

  /* -------------------- Audio Widget -------------------- */
  function toggleAudioPlay(id) {
    const entry = state.entries.find(e => e.event_id === id);
    if (!entry || !entry.audioDuration) return;
    if (state.playingAudioId === id) {
      clearInterval(audioTimer);
      state.playingAudioId = null;
      refreshVisibleCards();
      return;
    }
    clearInterval(audioTimer);
    state.playingAudioId = id;
    if ((state.audioProgress[id] || 0) >= entry.audioDuration) state.audioProgress[id] = 0;
    audioTimer = setInterval(() => {
      const cur = (state.audioProgress[id] || 0) + 0.5;
      if (cur >= entry.audioDuration) {
        state.audioProgress[id] = 0;
        state.playingAudioId = null;
        clearInterval(audioTimer);
      } else {
        state.audioProgress[id] = cur;
      }
      refreshVisibleCards();
    }, 500);
    refreshVisibleCards();
  }

  function refreshVisibleCards() {
    if (state.detailId) renderDetail();
    // Lightweight re-render up to currently shown count
    const prev = Math.max(PAGE_SIZE, state.renderedCount);
    state.filteredFeed = filterFeedList(state.activeFilter);
    const container = document.getElementById("feedContainer");
    container.innerHTML = "";
    container.dataset.lastGroup = "";
    state.renderedCount = 0;
    const oldPage = Math.min(prev, state.filteredFeed.length);
    const slice = state.filteredFeed.slice(0, oldPage);
    let lastGroup = "";
    let html = "";
    slice.forEach(entry => {
      const g = getGroupLabel(entry.dateKey);
      if (g !== lastGroup) {
        html += `<div class="group-label"><span>${escapeHtml(g)}</span></div>`;
        lastGroup = g;
      }
      html += renderEntryCard(entry);
    });
    container.dataset.lastGroup = lastGroup;
    container.innerHTML = html;
    state.renderedCount = oldPage;
  }

  function buildAudioWidget(entry) {
    if (!entry.audioDuration) return "";
    const isPlaying = state.playingAudioId === entry.event_id;
    const elapsed = state.audioProgress[entry.event_id] || 0;
    const pct = Math.min(1, elapsed / entry.audioDuration);
    const heights = [38, 62, 48, 86, 54, 72, 95, 44, 68, 82, 36, 76, 92, 58, 42, 78, 64, 88, 50, 74, 40, 84, 62, 48];
    const played = Math.round(pct * heights.length);
    return `<div class="audio-mini">
      <button class="audio-play-btn" data-play-audio="${escapeHtml(entry.event_id)}" type="button" aria-label="播放语音">
        ${isPlaying
          ? `<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>`
          : `<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7Z"/></svg>`}
      </button>
      <div class="audio-bars">
        ${heights.map((h, i) => `<div class="audio-bar ${i < played ? "played" : ""}" style="height:${h}%;"></div>`).join("")}
      </div>
      <span class="audio-time">${formatDuration(isPlaying ? elapsed : entry.audioDuration)}</span>
    </div>`;
  }

  /* -------------------- Suggestions Sheet -------------------- */
  function renderSuggestions() {
    document.getElementById("suggTabRec").classList.toggle("active", state.suggTab === "recommended");
    document.getElementById("suggTabRecent").classList.toggle("active", state.suggTab === "recent");
    const items = SUGGESTIONS[state.suggTab] || [];
    document.getElementById("suggestionsBody").innerHTML = `
      <button class="new-blank-btn" id="newBlankEntryBtn" type="button">+ 新建空白日记</button>
      ${items.map(sg => {
        const sc = SCENES[sg.photos[0]] || SCENES.mannum_sunset;
        return `<div class="suggestion-card" data-use-sugg="${escapeHtml(sg.id)}">
          <div class="sugg-top">
            <div class="sugg-thumb">${sc.svg()}</div>
            <div style="flex:1;min-width:0;">
              <div class="sugg-kicker">✦ ${escapeHtml(sg.kind)}</div>
              <div class="sugg-title">${escapeHtml(sg.title)}</div>
              <div class="sugg-meta">${escapeHtml(sg.meta)}</div>
            </div>
          </div>
          <div class="sugg-prompt"><span>${escapeHtml(sg.prompt)}</span><span style="color:var(--accent);">›</span></div>
        </div>`;
      }).join("")}
    `;
  }

  /* -------------------- Editor -------------------- */
  function renderEditor() {
    const ed = state.editor;
    document.getElementById("editorDateLabel").textContent = formatDateChinese(ed.dateKey);
    document.getElementById("editorTitle").value = ed.title;
    document.getElementById("editorText").value = ed.body;
    document.getElementById("editorWordCount").textContent = `${countWords(ed.body)} 字`;

    document.getElementById("editorPromptBanner").innerHTML = ed.prompt ? `
      <div class="editor-prompt-banner">
        <div class="editor-prompt-text">✦ ${escapeHtml(ed.prompt)}</div>
        <button class="card-action-btn" id="dismissPromptBtn" type="button" style="width:24px;height:24px;">×</button>
      </div>` : "";

    document.getElementById("editorPhotoStrip").innerHTML = ed.photos.map((pk, idx) => {
      const sc = SCENES[pk] || SCENES.mannum_sunset;
      return `<div class="strip-item">${sc.svg()}<button class="strip-remove" data-rm-photo="${idx}" type="button">×</button></div>`;
    }).join("");

    const chips = [];
    if (ed.location_raw) chips.push(`<span class="removable-chip">📍 ${escapeHtml(ed.location_raw)} <button data-rm-meta="location_raw" type="button">×</button></span>`);
    if (ed.mood) chips.push(`<span class="removable-chip">${escapeHtml(ed.mood)} <button data-rm-meta="mood" type="button">×</button></span>`);
    if (ed.audioDuration > 0) chips.push(`<span class="removable-chip">🎙 ${formatDuration(ed.audioDuration)} <button data-rm-meta="audio" type="button">×</button></span>`);
    (ed.tags || []).forEach((t, i) => {
      chips.push(`<span class="removable-chip" style="color:var(--accent);background:var(--accent-soft);border-color:transparent;">#${escapeHtml(t)} <button data-rm-tag="${i}" type="button">×</button></span>`);
    });
    document.getElementById("editorMetaChips").innerHTML = chips.join("");

    document.querySelectorAll(".tool-btn").forEach(b => b.classList.toggle("active", b.dataset.tool === ed.drawer));
    renderEditorDrawer();
  }

  function renderEditorDrawer() {
    const ed = state.editor;
    const host = document.getElementById("editorDrawerHost");
    if (!ed.drawer) { host.innerHTML = ""; return; }

    if (ed.drawer === "photos") {
      host.innerHTML = `<div class="editor-drawer">
        <div class="drawer-head"><span>氛围配图（离线 SVG）</span><button type="button" data-close-drawer="true" style="color:var(--accent);">完成</button></div>
        <div class="scene-picker-grid">
          ${Object.entries(SCENES).map(([k, sc]) => `<button class="scene-option ${ed.photos.includes(k) ? "selected" : ""}" data-toggle-scene="${k}" type="button">${sc.svg()}<span>${escapeHtml(sc.label)}</span></button>`).join("")}
        </div>
      </div>`;
    } else if (ed.drawer === "tags") {
      const topTags = Array.from(state.tagCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 18).map(x => x[0]);
      host.innerHTML = `<div class="editor-drawer">
        <div class="drawer-head"><span>层级标签（大类/具体场景）</span><button type="button" data-close-drawer="true" style="color:var(--accent);">完成</button></div>
        <div style="display:flex;gap:6px;margin-bottom:8px;">
          <input class="sync-input" id="customTagInput" placeholder="输入新标签，如 出行/自驾露营" style="margin:0;" />
          <button class="editor-save-btn" id="addCustomTagBtn" type="button" style="flex-shrink:0;">添加</button>
        </div>
        <div class="option-wrap">
          ${topTags.map(t => `<button class="chip ${ed.tags.includes(t) ? "active" : ""}" data-toggle-ed-tag="${escapeHtml(t)}" type="button">#${escapeHtml(t)}</button>`).join("")}
        </div>
      </div>`;
    } else if (ed.drawer === "location") {
      host.innerHTML = `<div class="editor-drawer">
        <div class="drawer-head"><span>位置标记</span><button type="button" data-close-drawer="true" style="color:var(--accent);">完成</button></div>
        <input class="sync-input" id="customLocInput" value="${escapeHtml(ed.location_raw)}" placeholder="输入地点名称（如 Mannum Riverfront）" />
        <div class="option-wrap">
          ${["Mannum Riverfront", "Adelaide Pho", "Little Canton", "Torrens Riverbank", "Henley Beach", "家里书桌"].map(p =>
            `<button class="chip ${ed.location_raw === p ? "active" : ""}" data-set-loc="${escapeHtml(p)}" type="button">📍 ${escapeHtml(p)}</button>`
          ).join("")}
        </div>
      </div>`;
    } else if (ed.drawer === "mood") {
      host.innerHTML = `<div class="editor-drawer">
        <div class="drawer-head"><span>此刻的心情</span><button type="button" data-close-drawer="true" style="color:var(--accent);">完成</button></div>
        <div class="option-wrap">
          ${MOODS.map(m => `<button class="chip ${ed.mood === m.label ? "active" : ""}" data-set-mood="${escapeHtml(m.label)}" type="button">${m.icon} ${escapeHtml(m.label)}</button>`).join("")}
        </div>
      </div>`;
    } else if (ed.drawer === "audio") {
      host.innerHTML = `<div class="editor-drawer">
        <div class="drawer-head"><span>语音备忘录</span><button type="button" data-close-drawer="true" style="color:var(--accent);">完成</button></div>
        <div class="recording-box">
          <div style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;">
            ${ed.recording ? `<span class="rec-dot"></span>正在录音 · ${formatDuration(ed.recSeconds)}` : (ed.audioDuration ? `已录制 ${formatDuration(ed.audioDuration)}` : "点击开始模拟录音")}
          </div>
          <button class="editor-save-btn" id="recToggleBtn" type="button" style="background:${ed.recording ? "var(--danger)" : "var(--accent-gradient)"};">${ed.recording ? "停止并附加" : "开始录音"}</button>
        </div>
      </div>`;
    } else if (ed.drawer === "format") {
      host.innerHTML = `<div class="editor-drawer">
        <div class="drawer-head"><span>快速排版</span><button type="button" data-close-drawer="true" style="color:var(--accent);">完成</button></div>
        <div class="option-wrap">
          <button class="chip" data-insert-fmt="bullet" type="button">• 项目符号</button>
          <button class="chip" data-insert-fmt="time" type="button">🕒 插入时间</button>
          <button class="chip" data-insert-fmt="quote" type="button">「 引用 」</button>
          <button class="chip" data-insert-fmt="gratitude" type="button">✨ 三件小确幸</button>
        </div>
      </div>`;
    } else if (ed.drawer === "date") {
      host.innerHTML = `<div class="editor-drawer">
        <div class="drawer-head"><span>调整记录日期</span><button type="button" data-close-drawer="true" style="color:var(--accent);">完成</button></div>
        <input type="date" id="editorDateInput" class="sync-input" value="${escapeHtml(ed.dateKey)}" />
      </div>`;
    }
  }

  function stopRecording() {
    clearInterval(recTimer);
    recTimer = null;
    if (state.editor.recording) {
      state.editor.recording = false;
      state.editor.audioDuration = Math.max(3, state.editor.recSeconds);
    }
  }

  async function saveEditorEntry(asDraft) {
    stopRecording();
    const ed = state.editor;
    const title = document.getElementById("editorTitle").value.trim();
    const body = document.getElementById("editorText").value.trim();
    if (!title && !body && ed.photos.length === 0) {
      showToast("先写点内容或添加一张照片吧");
      return;
    }
    const id = ed.event_id || "user_" + Date.now();
    const patch = {
      event_id: id,
      calendar_name: ed.calendar_name || "Personal Events",
      title: title || (ed.location_raw ? `${ed.location_raw} 记录` : "无标题随笔"),
      start: `${ed.dateKey}T${ed.time}:00+10:30`,
      end: `${ed.dateKey}T${ed.time}:00+10:30`,
      dateKey: ed.dateKey,
      time: ed.time,
      body,
      photos: [...ed.photos],
      location_raw: ed.location_raw,
      mood: ed.mood,
      music: ed.music,
      prompt: ed.prompt,
      tags: ed.tags.length ? [...ed.tags] : ["日记/日常心境与生活随笔"],
      audioDuration: ed.audioDuration || 0,
      bookmarked: !!ed.bookmarked,
      draft: !!asDraft,
      updated_at: new Date().toISOString(),
      isUserCreated: ed.isNew || undefined
    };
    state.editsMap.set(id, patch);
    await idbPut(STORE_EDITS, patch);
    rebuildIndexes();
    closeAllSheets();
    renderFeed(true);
    if (state.detailId === id) renderDetail();
    showToast(asDraft ? "已存为草稿（保存在本地补丁层）" : "已保存（写入 user_edits）");
  }

  /* -------------------- Detail View -------------------- */
  function openDetail(id) {
    state.openMenuId = null;
    state.detailId = id;
    state.carouselIndex = 0;
    renderDetail();
    document.getElementById("detailView").classList.add("open");
    updateStudioNav();
  }

  function closeDetail() {
    state.detailId = null;
    document.getElementById("detailView").classList.remove("open");
    updateStudioNav();
  }

  function renderDetail() {
    const entry = state.entries.find(e => e.event_id === state.detailId);
    if (!entry) return;
    const photos = entry.photos || [];
    const moodObj = MOODS.find(m => m.label === entry.mood);

    document.getElementById("detailBookmarkTopBtn").innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="${entry.bookmarked ? "var(--gold)" : "none"}" stroke="${entry.bookmarked ? "var(--gold)" : "currentColor"}" stroke-width="2.1" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2Z"/></svg>`;
    const botBm = document.getElementById("detailBookmarkBtn");
    botBm.classList.toggle("active", !!entry.bookmarked);
    botBm.querySelector("span").textContent = entry.bookmarked ? "已收藏" : "收藏";

    let heroHtml = "";
    if (photos.length > 0) {
      heroHtml = `<div class="carousel">
        <div class="carousel-track" style="transform:translateX(-${state.carouselIndex * 100}%);">
          ${photos.map(pk => `<div class="carousel-slide">${(SCENES[pk] || SCENES.mannum_sunset).svg()}</div>`).join("")}
        </div>
        ${photos.length > 1 ? `
          <button class="carousel-btn prev" id="carPrevBtn" type="button">‹</button>
          <button class="carousel-btn next" id="carNextBtn" type="button">›</button>
          <div class="carousel-dots">${photos.map((_, i) => `<button class="carousel-dot ${i === state.carouselIndex ? "active" : ""}" data-car-idx="${i}" type="button"></button>`).join("")}</div>
        ` : ""}
      </div>`;
    } else if (entry.media_url) {
      heroHtml = `<div class="carousel"><div class="carousel-slide"><img src="${escapeHtml(entry.media_url)}" alt="" /></div></div>`;
    }

    const driveLink = entry.drive_file_id
      ? `https://drive.google.com/file/d/${encodeURIComponent(entry.drive_file_id)}/view`
      : entry.htmlLink;

    const mapHtml = entry.location_raw ? `
      <div class="map-card">
        <div class="map-vignette">
          <svg viewBox="0 0 400 120" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
            <rect width="400" height="120" fill="${state.theme === "dark" ? "#1f2433" : "#e7eef7"}"/>
            <path d="M-10 82 Q90 36 190 66 T410 42 L410 68 Q280 94 180 86 T-10 108Z" fill="${state.theme === "dark" ? "#2e4866" : "#a7d4f2"}" opacity="0.8"/>
            <g stroke="${state.theme === "dark" ? "#333a4f" : "#ffffff"}" stroke-width="5" opacity="0.72">
              <path d="M0 30 L400 44"/><path d="M84 0 L122 120"/><path d="M262 0 L236 120"/>
            </g>
          </svg>
          <div class="map-pin-badge">📍</div>
        </div>
        <div class="map-meta">
          <div style="min-width:0;">
            <div class="map-name">${escapeHtml(entry.location_raw)}</div>
            <div class="map-sub">${escapeHtml(entry.location_category || entry.location_sub_type || "位置记录")}</div>
          </div>
          <span class="meta-chip">${escapeHtml(entry.calendar_name)}</span>
        </div>
      </div>` : "";

    document.getElementById("detailScroll").innerHTML = `
      ${heroHtml}
      <div class="detail-content ${heroHtml ? "" : "no-hero"}">
        <div class="detail-date-line">${escapeHtml(formatDateChinese(entry.dateKey))} · ${escapeHtml(entry.time)}</div>
        <h1 class="detail-title">${escapeHtml(entry.title)}</h1>
        <div class="meta-row" style="margin-bottom:12px;">
          <span class="source-badge ${getCalBadgeClass(entry.calendar_name)}">${escapeHtml(entry.calendar_name)}</span>
          ${entry.mood ? `<span class="meta-chip">${moodObj ? moodObj.icon + " " : ""}${escapeHtml(entry.mood)}</span>` : ""}
          ${(entry.tags || []).map(t => `<span class="meta-chip tag">#${escapeHtml(t)}</span>`).join("")}
        </div>
        ${entry.prompt ? `<div class="detail-prompt-box">✦ ${escapeHtml(entry.prompt)}</div>` : ""}
        ${entry.body ? `<p class="detail-body-text">${escapeHtml(entry.body)}</p>` : `<p style="font-size:13px;color:var(--text-tertiary);">暂无正文，点击底部「编辑」补充这一刻的日记感受。</p>`}
        ${buildAudioWidget(entry)}
        ${driveLink ? `<a class="media-link-card" href="${escapeHtml(driveLink)}" target="_blank" rel="noopener"><span>打开云端关联附件 / 链接</span><span>↗</span></a>` : ""}
        ${mapHtml}
      </div>
    `;
  }

  /* -------------------- Insights & Reflections -------------------- */
  function renderInsights() {
    const s = computeStats();
    const goal = 14;
    const circ = 2 * Math.PI * 38;
    const offset = circ * (1 - Math.min(1, s.streak / goal));

    const decCounts = {};
    state.entries.forEach(e => {
      if (e.dateKey.startsWith("2026-12")) decCounts[e.dateKey] = (decCounts[e.dateKey] || 0) + 1;
    });
    const cells = [`<div class="heat-cell empty"></div>`];
    for (let d = 1; d <= 31; d++) {
      const k = `2026-12-${String(d).padStart(2, "0")}`;
      const c = decCounts[k] || 0;
      const lvl = c >= 3 ? "lvl-3" : c >= 1 ? "lvl-2" : "";
      cells.push(`<div class="heat-cell ${lvl} ${k === TODAY ? "today" : ""}">${d}</div>`);
    }

    const topGroups = Array.from(state.groupCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 7);
    const maxG = topGroups[0] ? topGroups[0][1] : 1;

    const placeCounts = {};
    state.entries.forEach(e => {
      if (e.location_raw) placeCounts[e.location_raw] = (placeCounts[e.location_raw] || 0) + 1;
    });
    const topPlaces = Object.entries(placeCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const maxP = topPlaces[0] ? topPlaces[0][1] : 1;

    document.getElementById("insightsBody").innerHTML = `
      <div class="streak-hero">
        <div class="streak-ring-wrap">
          <svg width="90" height="90" viewBox="0 0 92 92">
            <defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#5b5ce6"/><stop offset="100%" stop-color="#a855f7"/></linearGradient></defs>
            <circle cx="46" cy="46" r="38" fill="none" stroke="var(--card-soft)" stroke-width="8"/>
            <circle cx="46" cy="46" r="38" fill="none" stroke="url(#rg)" stroke-width="8" stroke-linecap="round" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" transform="rotate(-90 46 46)"/>
          </svg>
          <div class="streak-ring-center"><div class="streak-num">${s.streak}</div><div class="streak-unit">连续天</div></div>
        </div>
        <div>
          <div style="font-family:var(--font-serif);font-size:18px;font-weight:700;margin-bottom:4px;">时间线已就绪</div>
          <div style="font-size:12.5px;color:var(--text-secondary);line-height:1.5;">累计记录 <strong>${s.total.toLocaleString()}</strong> 条，涵盖 <strong>${state.groupCounts.size}</strong> 个大类、<strong>${state.tagCounts.size}</strong> 个细分场景。</div>
        </div>
      </div>

      <div class="insight-grid">
        <div class="insight-card"><div class="insight-label">总记录数</div><div class="insight-val">${s.total.toLocaleString()}</div><div class="insight-sub">${state.editsMap.size} 项手动编辑</div></div>
        <div class="insight-card"><div class="insight-label">收藏时刻</div><div class="insight-val">${s.bookmarked}</div><div class="insight-sub">随时重温</div></div>
        <div class="insight-card"><div class="insight-label">去过地点</div><div class="insight-val">${s.places.toLocaleString()}</div><div class="insight-sub">含位置记录</div></div>
        <div class="insight-card"><div class="insight-label">累计字数</div><div class="insight-val">${s.words.toLocaleString()}</div><div class="insight-sub">标题与正文</div></div>
      </div>

      <div class="heatmap-card">
        <div class="heatmap-head"><span>2026年12月 活跃日历</span><span style="font-size:11px;color:var(--text-tertiary);">深色=多条</span></div>
        <div class="heatmap-grid" style="margin-bottom:4px;">${["一","二","三","四","五","六","日"].map(w => `<div class="heat-wd">${w}</div>`).join("")}</div>
        <div class="heatmap-grid">${cells.join("")}</div>
      </div>

      <div class="heatmap-card">
        <div class="heatmap-head"><span>一级大类分布</span><span style="font-size:11px;color:var(--text-tertiary);">点击筛选</span></div>
        ${topGroups.map(([g, c]) => `<div class="bar-row" data-jump-group="${escapeHtml(g)}">
          <div class="bar-name">${escapeHtml(g)}</div>
          <div class="bar-track"><div class="bar-fill" style="width:${Math.round((c / maxG) * 100)}%;"></div></div>
          <div class="bar-num">${c}</div>
        </div>`).join("")}
      </div>

      <div class="heatmap-card">
        <div class="heatmap-head"><span>常去地点 Top 5</span></div>
        ${topPlaces.map(([p, c]) => `<div class="bar-row" data-jump-search="${escapeHtml(p)}">
          <div class="bar-name">${escapeHtml(p)}</div>
          <div class="bar-track"><div class="bar-fill" style="width:${Math.round((c / maxP) * 100)}%;"></div></div>
          <div class="bar-num">${c}</div>
        </div>`).join("")}
      </div>
    `;
  }

  /* -------------------- Search & Hierarchical Tag Filter -------------------- */
  function renderSearch() {
    const q = state.searchQuery.trim().toLowerCase();
    document.getElementById("searchInput").value = state.searchQuery;
    document.getElementById("searchClearBtn").style.display = q ? "inline-flex" : "none";
    const hasFilter = q || state.searchGroup !== "全部" || state.searchSubTags.size > 0 || state.searchSource !== "all";
    document.getElementById("searchResetBtn").style.display = hasFilter ? "inline-flex" : "none";

    const groups = ["全部", ...Array.from(state.groupCounts.entries()).sort((a, b) => b[1] - a[1]).map(x => x[0])];
    document.getElementById("searchGroupChips").innerHTML = groups.map(g => {
      const cnt = g === "全部" ? state.entries.length : (state.groupCounts.get(g) || 0);
      return `<button class="chip ${state.searchGroup === g ? "active" : ""}" data-sg="${escapeHtml(g)}" type="button">${escapeHtml(g)} <span class="dot-count">${cnt}</span></button>`;
    }).join("");

    // Tier 2 sub-tags when a top-level group is selected
    const subWrap = document.getElementById("searchSubTagsWrap");
    if (state.searchGroup !== "全部") {
      const prefix = state.searchGroup + "/";
      const subs = Array.from(state.tagCounts.entries())
        .filter(([t]) => t === state.searchGroup || t.startsWith(prefix))
        .sort((a, b) => b[1] - a[1]);
      subWrap.style.display = subs.length ? "block" : "none";
      document.getElementById("searchSubTagChips").innerHTML = subs.map(([t, c]) => {
        const shortName = t.startsWith(prefix) ? t.slice(prefix.length) : t;
        return `<button class="chip ${state.searchSubTags.has(t) ? "active" : ""}" data-subtag="${escapeHtml(t)}" type="button">${escapeHtml(shortName)} <span class="dot-count">${c}</span></button>`;
      }).join("");
    } else {
      subWrap.style.display = "none";
    }

    document.getElementById("searchSourceChips").innerHTML = [
      { k: "all", l: "全部日历" },
      { k: "Personal Events", l: "Personal Events" },
      { k: "Media", l: "Media" },
      { k: "Timeline", l: "Timeline" }
    ].map(s => `<button class="chip ${state.searchSource === s.k ? "active" : ""}" data-ssrc="${escapeHtml(s.k)}" type="button">${s.l}</button>`).join("");

    const results = state.entries.filter(e => {
      if (state.searchSource !== "all" && e.calendar_name !== state.searchSource) return false;
      if (state.searchGroup !== "全部") {
        const matchesGrp = (e.tags || []).some(t => t === state.searchGroup || t.startsWith(state.searchGroup + "/"));
        if (!matchesGrp) return false;
      }
      if (state.searchSubTags.size > 0) {
        const hasAny = (e.tags || []).some(t => state.searchSubTags.has(t));
        if (!hasAny) return false;
      }
      if (!q) return true;
      const hay = `${e.title} ${e.body} ${e.location_raw} ${e.location_category} ${(e.tags || []).join(" ")} ${e.mood}`.toLowerCase();
      return hay.includes(q);
    });

    const body = document.getElementById("searchResultsBody");
    if (!results.length) {
      body.innerHTML = `<div class="empty-state"><div class="empty-state-title">没有匹配结果</div><div style="font-size:12.5px;">试试更换关键词或减少标签筛选条件</div></div>`;
      return;
    }

    const shown = results.slice(0, 60);
    body.innerHTML = `
      <div style="font-size:11.5px;color:var(--text-tertiary);font-weight:600;margin-bottom:9px;">找到 ${results.length.toLocaleString()} 条（展示前 ${shown.length} 条）</div>
      ${shown.map(e => {
        const pk = (e.photos || [])[0];
        const sc = pk ? (SCENES[pk] || SCENES.mannum_sunset) : null;
        return `<div class="search-result-card" data-search-open="${escapeHtml(e.event_id)}">
          ${sc ? `<div class="search-result-thumb">${sc.svg()}</div>` : `<div class="search-result-thumb" style="background:var(--accent-soft);display:flex;align-items:center;justify-content:center;color:var(--accent);font-weight:700;">${escapeHtml((e.calendar_name || "记")[0])}</div>`}
          <div style="flex:1;min-width:0;">
            <div style="font-family:var(--font-serif);font-size:14.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(e.title)}</div>
            <div style="font-size:11px;color:var(--text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px;">${escapeHtml((e.tags || []).slice(0, 2).join(" · ") || e.body)}</div>
            <div style="font-size:10.5px;color:var(--text-tertiary);margin-top:3px;">${escapeHtml(e.dateKey)} ${e.location_raw ? "· " + escapeHtml(e.location_raw) : ""}</div>
          </div>
        </div>`;
      }).join("")}
    `;
  }

  /* -------------------- Data & Sync Sheet -------------------- */
  function renderSyncSheet() {
    document.getElementById("syncBody").innerHTML = `
      <div class="sync-card">
        <div class="sync-card-title">
          <span>本地 IndexedDB 缓存状态</span>
          <span class="status-pill ${state.isSample ? "warn" : ""}">${state.isSample ? "示例数据" : "已导入真数据"}</span>
        </div>
        <p class="sync-card-desc">云端日历扫描文件只读；所有新建日记、收藏和手动标签修改均保存在独立补丁层（<code>journal_user_edits.json</code>），不会被定时扫描覆盖。</p>
        <div class="sync-stats-grid">
          <div class="sync-stat"><div class="sync-stat-num">${state.entries.length.toLocaleString()}</div><div class="sync-stat-lbl">缓存记录</div></div>
          <div class="sync-stat"><div class="sync-stat-num">${state.editsMap.size}</div><div class="sync-stat-lbl">手动编辑</div></div>
          <div class="sync-stat"><div class="sync-stat-num">${state.tagCounts.size}</div><div class="sync-stat-lbl">层级标签</div></div>
        </div>
        ${state.lastImportAt ? `<div style="font-size:11px;color:var(--text-tertiary);margin-top:8px;">最近导入：${escapeHtml(state.lastImportAt)}</div>` : ""}
        ${state.syncStatus ? `<div style="font-size:12px;font-weight:600;color:var(--accent);margin-top:8px;">${escapeHtml(state.syncStatus)}</div>` : ""}
        ${state.syncProgress > 0 && state.syncProgress < 1 ? `<div class="progress-wrap"><div class="progress-fill" style="width:${Math.round(state.syncProgress * 100)}%;"></div></div>` : ""}
      </div>

      <div class="sync-card">
        <div class="sync-card-title">一键导入 JSON（免配置）</div>
        <p class="sync-card-desc">可同时选择 <code>calendar_events_tagged_*.json</code>、<code>calendar_tagging_state.json</code> 或之前导出的 <code>journal_user_edits.json</code>。</p>
        <button class="sync-btn primary" id="triggerImportBtn" type="button">选择 JSON 文件并导入</button>
        <button class="sync-btn secondary" id="exportEditsBtn" type="button">导出我的修改 (journal_user_edits.json)</button>
      </div>

      <div class="sync-card">
        <div class="sync-card-title">
          <span>Google Drive 云同步（可选）</span>
          <span class="status-pill ${state.accessToken ? "" : "warn"}">${state.accessToken ? "已连接" : "未连接"}</span>
        </div>
        <p class="sync-card-desc">填入你在 Google Cloud Console 创建的 Web OAuth Client ID，即可在浏览器直连 Drive 拉取最新事件并回写 <code>journal_user_edits.json</code>。</p>
        <input class="sync-input" id="driveClientIdInput" value="${escapeHtml(state.clientId)}" placeholder="xxx.apps.googleusercontent.com" />
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button class="sync-btn secondary" id="saveClientIdBtn" type="button" style="margin-top:2px;">保存 ID</button>
          <button class="sync-btn primary" id="driveConnectBtn" type="button" style="margin-top:2px;">${state.accessToken ? "重新授权" : "连接 Drive"}</button>
        </div>
        <button class="sync-btn secondary" id="drivePullBtn" type="button">↓ 从 Drive 拉取最新数据</button>
        <button class="sync-btn secondary" id="drivePushBtn" type="button">↑ 推送我的修改到 Drive</button>
        ${state.lastDriveSyncAt ? `<div style="font-size:11px;color:var(--text-tertiary);margin-top:7px;">最近云端同步：${escapeHtml(state.lastDriveSyncAt)}</div>` : ""}
      </div>

      <div class="sync-card">
        <div class="sync-card-title">维护</div>
        <button class="sync-btn danger-outline" id="resetCacheBtn" type="button">清空本地缓存并恢复示例数据</button>
      </div>
    `;
  }

  async function importJsonPayload(filename, parsed) {
    if (filename.includes("journal_user_edits") || (parsed && parsed.edits && typeof parsed.edits === "object")) {
      const editsArr = Array.isArray(parsed.edits) ? parsed.edits : Object.values(parsed.edits || {});
      for (const p of editsArr) {
        if (p && p.event_id) {
          state.editsMap.set(p.event_id, p);
          await idbPut(STORE_EDITS, p);
        }
      }
      return `已合并 ${editsArr.length} 条手动修改`;
    }

    if (filename.includes("calendar_tagging_state") || (parsed && parsed.tag_vocabulary_cache && !parsed.events)) {
      state.vocabCache = parsed.tag_vocabulary_cache || {};
      await setMeta("tag_vocabulary_cache", state.vocabCache);
      return `已更新标签词典 (${Object.keys(state.vocabCache).length} 个)`;
    }

    const events = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.events) ? parsed.events : []);
    if (!events.length) throw new Error("未在 JSON 中找到 events 数组");

    if (parsed && parsed.state && parsed.state.tag_vocabulary_cache) {
      state.vocabCache = parsed.state.tag_vocabulary_cache;
      await setMeta("tag_vocabulary_cache", state.vocabCache);
    }

    state.syncStatus = `正在写入 IndexedDB（共 ${events.length.toLocaleString()} 条）...`;
    state.syncProgress = 0.05;
    renderSyncSheet();

    const normalized = events.map(normalizeEvent);
    await idbClear(STORE_ENTRIES);
    await idbBulkPut(STORE_ENTRIES, normalized, (pct) => {
      state.syncProgress = pct;
      const bar = document.querySelector(".progress-fill");
      if (bar) bar.style.width = `${Math.round(pct * 100)}%`;
    });

    state.rawEntries = normalized;
    state.isSample = false;
    state.lastImportAt = new Date().toLocaleString("zh-CN");
    await setMeta("is_sample", false);
    await setMeta("last_import_at", state.lastImportAt);
    state.syncProgress = 1;
    return `成功导入 ${normalized.length.toLocaleString()} 条事件`;
  }

  async function handleFileSelection(files) {
    if (!files || !files.length) return;
    const msgs = [];
    try {
      for (const file of files) {
        const text = await file.text();
        const json = JSON.parse(text);
        const msg = await importJsonPayload(file.name, json);
        msgs.push(msg);
      }
      state.syncStatus = msgs.join(" · ");
      rebuildIndexes();
      renderFeed(true);
      renderSyncSheet();
      showToast(msgs[0] || "导入完成");
    } catch (err) {
      state.syncStatus = `导入失败：${err.message}`;
      state.syncProgress = 0;
      renderSyncSheet();
      showToast("JSON 解析失败，请检查文件格式");
    }
  }

  function exportUserEdits() {
    const payload = {
      schema_version: "1.0",
      exported_at: new Date().toISOString(),
      edits_count: state.editsMap.size,
      edits: Array.from(state.editsMap.values())
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "journal_user_edits.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("已导出 journal_user_edits.json");
  }

  /* -------------------- Google Drive Sync (Lazy GSI) -------------------- */
  function loadGsiScript() {
    if (window.google && window.google.accounts && window.google.accounts.oauth2) {
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client";
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error("无法加载 Google Identity Services"));
      document.head.appendChild(s);
    });
  }

  async function connectGoogleDrive() {
    const inputEl = document.getElementById("driveClientIdInput");
    const cid = (inputEl ? inputEl.value : state.clientId).trim();
    if (!cid) {
      showToast("请先填入 Google OAuth Client ID");
      return;
    }
    state.clientId = cid;
    await setMeta("client_id", cid);
    try {
      await loadGsiScript();
      const tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: cid,
        scope: DRIVE_SCOPE,
        callback: (resp) => {
          if (resp.error) {
            showToast("授权失败：" + resp.error);
            return;
          }
          state.accessToken = resp.access_token;
          state.syncStatus = "Google Drive 已授权，可点击拉取或推送";
          renderSyncSheet();
          showToast("Google Drive 连接成功");
        }
      });
      tokenClient.requestAccessToken();
    } catch (err) {
      state.syncStatus = err.message;
      renderSyncSheet();
      showToast(err.message);
    }
  }

  async function driveFindFile(query) {
    const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&orderBy=modifiedTime%20desc&pageSize=1&fields=files(id,name,modifiedTime)`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${state.accessToken}` } });
    if (!res.ok) throw new Error(`Drive API ${res.status}`);
    const data = await res.json();
    return (data.files && data.files[0]) || null;
  }

  async function driveDownloadJson(fileId) {
    const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
      headers: { Authorization: `Bearer ${state.accessToken}` }
    });
    if (!res.ok) throw new Error(`下载失败 (${res.status})`);
    return res.json();
  }

  async function pullFromDrive() {
    if (!state.accessToken) { showToast("请先点击「连接 Drive」授权"); return; }
    try {
      state.syncStatus = "正在查找最新 Drive 文件...";
      renderSyncSheet();
      const tagged = await driveFindFile("name contains 'calendar_events_tagged_' and trashed = false");
      const msgs = [];
      if (tagged) {
        const json = await driveDownloadJson(tagged.id);
        msgs.push(await importJsonPayload(tagged.name, json));
      }
      const editsFile = await driveFindFile("name = 'journal_user_edits.json' and trashed = false");
      if (editsFile) {
        const eJson = await driveDownloadJson(editsFile.id);
        msgs.push(await importJsonPayload("journal_user_edits.json", eJson));
      }
      state.lastDriveSyncAt = new Date().toLocaleString("zh-CN");
      await setMeta("last_drive_sync_at", state.lastDriveSyncAt);
      state.syncStatus = msgs.length ? msgs.join(" · ") : "未在 Drive 中找到 calendar_events_tagged_*.json";
      rebuildIndexes();
      renderFeed(true);
      renderSyncSheet();
      showToast("Drive 拉取完成");
    } catch (err) {
      state.syncStatus = `拉取失败：${err.message}`;
      renderSyncSheet();
      showToast("Drive 拉取失败");
    }
  }

  async function pushEditsToDrive() {
    if (!state.accessToken) { showToast("请先点击「连接 Drive」授权"); return; }
    try {
      state.syncStatus = "正在上传 journal_user_edits.json...";
      renderSyncSheet();
      const existing = await driveFindFile("name = 'journal_user_edits.json' and trashed = false");
      const payload = JSON.stringify({
        schema_version: "1.0",
        updated_at: new Date().toISOString(),
        edits_count: state.editsMap.size,
        edits: Array.from(state.editsMap.values())
      }, null, 2);

      const boundary = "journal_pwa_boundary";
      const metadata = existing ? { name: "journal_user_edits.json" } : { name: "journal_user_edits.json", mimeType: "application/json" };
      const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${payload}\r\n--${boundary}--`;
      const endpoint = existing
        ? `https://www.googleapis.com/upload/drive/v3/files/${existing.id}?uploadType=multipart`
        : "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart";
      const res = await fetch(endpoint, {
        method: existing ? "PATCH" : "POST",
        headers: {
          Authorization: `Bearer ${state.accessToken}`,
          "Content-Type": `multipart/related; boundary=${boundary}`
        },
        body
      });
      if (!res.ok) throw new Error(`上传失败 (${res.status})`);
      state.lastDriveSyncAt = new Date().toLocaleString("zh-CN");
      await setMeta("last_drive_sync_at", state.lastDriveSyncAt);
      state.syncStatus = `已成功推送 ${state.editsMap.size} 条修改到 Drive`;
      renderSyncSheet();
      showToast("已同步到 Google Drive");
    } catch (err) {
      state.syncStatus = `推送失败：${err.message}`;
      renderSyncSheet();
      showToast("推送失败");
    }
  }

  /* -------------------- Bookmark & Delete -------------------- */
  async function toggleBookmark(id) {
    const entry = state.entries.find(e => e.event_id === id);
    if (!entry) return;
    const prev = state.editsMap.get(id) || {};
    const patch = { ...prev, event_id: id, bookmarked: !entry.bookmarked, updated_at: new Date().toISOString() };
    state.editsMap.set(id, patch);
    await idbPut(STORE_EDITS, patch);
    state.openMenuId = null;
    rebuildIndexes();
    refreshVisibleCards();
    if (state.detailId === id) renderDetail();
    showToast(patch.bookmarked ? "已加入收藏" : "已取消收藏");
  }

  async function deleteEntry(id) {
    const patch = { event_id: id, deleted: true, updated_at: new Date().toISOString() };
    state.editsMap.set(id, patch);
    await idbPut(STORE_EDITS, patch);
    state.openMenuId = null;
    if (state.detailId === id) closeDetail();
    rebuildIndexes();
    renderFeed(true);
    showToast("已移除该记录（写入补丁层）");
  }

  function copyTextSafe(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast("已复制到剪贴板")).catch(() => showToast("复制失败"));
    } else {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); showToast("已复制到剪贴板"); } catch (_) {}
      document.body.removeChild(ta);
    }
  }

  /* -------------------- Event Listeners -------------------- */
  function bindEvents() {
    document.getElementById("outerThemeBtn").addEventListener("click", toggleTheme);
    document.getElementById("innerThemeBtn").addEventListener("click", toggleTheme);
    document.getElementById("navFeedBtn").addEventListener("click", () => { closeAllSheets(); closeDetail(); });
    document.getElementById("navSuggBtn").addEventListener("click", () => { closeDetail(); openSheet("suggestions"); });
    document.getElementById("navSearchBtn").addEventListener("click", () => { closeDetail(); openSheet("search"); });
    document.getElementById("navInsightBtn").addEventListener("click", () => { closeDetail(); openSheet("insights"); });
    document.getElementById("navSyncBtn").addEventListener("click", () => { closeDetail(); openSheet("sync"); });

    document.getElementById("fabComposeBtn").addEventListener("click", () => openSheet("suggestions"));
    document.getElementById("openSearchBtn").addEventListener("click", () => openSheet("search"));
    document.getElementById("openInsightsBtn").addEventListener("click", () => openSheet("insights"));
    document.getElementById("openSyncBtn").addEventListener("click", () => openSheet("sync"));
    document.getElementById("sampleHintBtn").addEventListener("click", () => openSheet("sync"));
    document.getElementById("backdrop").addEventListener("click", closeAllSheets);
    document.querySelectorAll("[data-close-sheets]").forEach(b => b.addEventListener("click", closeAllSheets));

    document.getElementById("statsStrip").addEventListener("click", e => {
      if (e.target.closest("[data-open-insights]")) openSheet("insights");
    });

    document.getElementById("filterBar").addEventListener("click", e => {
      const btn = e.target.closest("[data-filter]");
      if (!btn) return;
      state.activeFilter = btn.dataset.filter;
      renderFeed(true);
    });

    document.getElementById("feedContainer").addEventListener("click", e => {
      const audio = e.target.closest("[data-play-audio]");
      if (audio) { e.stopPropagation(); toggleAudioPlay(audio.dataset.playAudio); return; }
      const bm = e.target.closest("[data-bookmark]");
      if (bm) { e.stopPropagation(); toggleBookmark(bm.dataset.bookmark); return; }
      const menu = e.target.closest("[data-toggle-menu]");
      if (menu) {
        e.stopPropagation();
        const id = menu.dataset.toggleMenu;
        state.openMenuId = state.openMenuId === id ? null : id;
        refreshVisibleCards();
        return;
      }
      const edBtn = e.target.closest("[data-menu-edit]");
      if (edBtn) {
        e.stopPropagation();
        const target = state.entries.find(x => x.event_id === edBtn.dataset.menuEdit);
        if (target) { state.editor = createBlankEditor(target); openSheet("editor"); }
        return;
      }
      const cp = e.target.closest("[data-menu-copy]");
      if (cp) {
        e.stopPropagation();
        const target = state.entries.find(x => x.event_id === cp.dataset.menuCopy);
        if (target) copyTextSafe(`${target.title}\n${target.body || ""}`);
        state.openMenuId = null; refreshVisibleCards();
        return;
      }
      const del = e.target.closest("[data-menu-delete]");
      if (del) {
        e.stopPropagation();
        const id = del.dataset.menuDelete;
        openConfirm("删除这条记录？", "删除标记将写入本地补丁层（journal_user_edits.json），不修改云端原始扫描文件。", () => deleteEntry(id));
        return;
      }
      if (e.target.closest("[data-menu-box]")) { e.stopPropagation(); return; }
      const card = e.target.closest("[data-open-detail]");
      if (card) {
        if (state.openMenuId) { state.openMenuId = null; refreshVisibleCards(); return; }
        openDetail(card.dataset.openDetail);
      }
    });

    // Suggestions
    document.getElementById("suggTabRec").addEventListener("click", () => { state.suggTab = "recommended"; renderSuggestions(); });
    document.getElementById("suggTabRecent").addEventListener("click", () => { state.suggTab = "recent"; renderSuggestions(); });
    document.getElementById("suggestionsBody").addEventListener("click", e => {
      if (e.target.closest("#newBlankEntryBtn")) { state.editor = createBlankEditor(); openSheet("editor"); return; }
      const card = e.target.closest("[data-use-sugg]");
      if (card) {
        const sg = [...SUGGESTIONS.recommended, ...SUGGESTIONS.recent].find(x => x.id === card.dataset.useSugg);
        if (sg) {
          state.editor = createBlankEditor({ title: sg.title, photos: sg.photos, location_raw: sg.location, mood: sg.mood, music: sg.music || "", prompt: sg.prompt, tags: sg.tags });
          openSheet("editor");
        }
      }
    });

    // Editor
    document.getElementById("editorCancelBtn").addEventListener("click", closeAllSheets);
    document.getElementById("editorSaveBtn").addEventListener("click", () => saveEditorEntry(false));
    document.getElementById("editorDraftBtn").addEventListener("click", () => saveEditorEntry(true));
    document.getElementById("editorDateBtn").addEventListener("click", () => {
      state.editor.drawer = state.editor.drawer === "date" ? null : "date";
      renderEditorDrawer();
    });
    document.getElementById("editorTitle").addEventListener("input", e => { state.editor.title = e.target.value; });
    document.getElementById("editorText").addEventListener("input", e => {
      state.editor.body = e.target.value;
      document.getElementById("editorWordCount").textContent = `${countWords(e.target.value)} 字`;
    });
    document.getElementById("editorPromptBanner").addEventListener("click", e => {
      if (e.target.closest("#dismissPromptBtn")) { state.editor.prompt = ""; renderEditor(); }
    });
    document.getElementById("editorPhotoStrip").addEventListener("click", e => {
      const rm = e.target.closest("[data-rm-photo]");
      if (rm) { state.editor.photos.splice(Number(rm.dataset.rmPhoto), 1); renderEditor(); }
    });
    document.getElementById("editorMetaChips").addEventListener("click", e => {
      const rmM = e.target.closest("[data-rm-meta]");
      if (rmM) {
        if (rmM.dataset.rmMeta === "audio") state.editor.audioDuration = 0;
        else state.editor[rmM.dataset.rmMeta] = "";
        renderEditor(); return;
      }
      const rmT = e.target.closest("[data-rm-tag]");
      if (rmT) { state.editor.tags.splice(Number(rmT.dataset.rmTag), 1); renderEditor(); }
    });
    document.querySelectorAll(".tool-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const t = btn.dataset.tool;
        if (t === "prompt") {
          state.editor.prompt = PROMPTS[(PROMPTS.indexOf(state.editor.prompt) + 1) % PROMPTS.length];
          renderEditor(); return;
        }
        state.editor.drawer = state.editor.drawer === t ? null : t;
        renderEditor();
      });
    });
    document.getElementById("editorDrawerHost").addEventListener("click", e => {
      if (e.target.closest("[data-close-drawer]")) { stopRecording(); state.editor.drawer = null; renderEditor(); return; }
      const sc = e.target.closest("[data-toggle-scene]");
      if (sc) {
        const k = sc.dataset.toggleScene;
        const idx = state.editor.photos.indexOf(k);
        if (idx >= 0) state.editor.photos.splice(idx, 1); else state.editor.photos.push(k);
        renderEditor(); return;
      }
      const tg = e.target.closest("[data-toggle-ed-tag]");
      if (tg) {
        const val = tg.dataset.toggleEdTag;
        const idx = state.editor.tags.indexOf(val);
        if (idx >= 0) state.editor.tags.splice(idx, 1); else state.editor.tags.push(val);
        renderEditor(); return;
      }
      if (e.target.closest("#addCustomTagBtn")) {
        const v = (document.getElementById("customTagInput").value || "").trim().replace(/^#/, "");
        if (v && !state.editor.tags.includes(v)) state.editor.tags.push(v);
        renderEditor(); return;
      }
      const loc = e.target.closest("[data-set-loc]");
      if (loc) { state.editor.location_raw = loc.dataset.setLoc; renderEditor(); return; }
      const mood = e.target.closest("[data-set-mood]");
      if (mood) { state.editor.mood = mood.dataset.setMood; renderEditor(); return; }
      if (e.target.closest("#recToggleBtn")) {
        if (state.editor.recording) { stopRecording(); renderEditor(); }
        else {
          state.editor.recording = true; state.editor.recSeconds = 0;
          clearInterval(recTimer);
          recTimer = setInterval(() => { state.editor.recSeconds++; renderEditorDrawer(); }, 1000);
          renderEditorDrawer();
        }
        return;
      }
      const fmt = e.target.closest("[data-insert-fmt]");
      if (fmt) {
        const map = { bullet: "\n- ", time: `\n[${currentTimeStr()}] `, quote: "\n「 」", gratitude: "\n今日三件小确幸：\n1. \n2. \n3. " };
        const ta = document.getElementById("editorText");
        ta.value += map[fmt.dataset.insertFmt] || "";
        state.editor.body = ta.value;
        document.getElementById("editorWordCount").textContent = `${countWords(ta.value)} 字`;
      }
    });
    document.getElementById("editorDrawerHost").addEventListener("input", e => {
      if (e.target.id === "customLocInput") state.editor.location_raw = e.target.value;
    });
    document.getElementById("editorDrawerHost").addEventListener("change", e => {
      if (e.target.id === "editorDateInput" && e.target.value) {
        state.editor.dateKey = e.target.value;
        document.getElementById("editorDateLabel").textContent = formatDateChinese(state.editor.dateKey);
      }
    });

    // Detail
    document.getElementById("detailBackBtn").addEventListener("click", closeDetail);
    document.getElementById("detailBookmarkTopBtn").addEventListener("click", () => state.detailId && toggleBookmark(state.detailId));
    document.getElementById("detailBookmarkBtn").addEventListener("click", () => state.detailId && toggleBookmark(state.detailId));
    document.getElementById("detailEditBtn").addEventListener("click", () => {
      const target = state.entries.find(e => e.event_id === state.detailId);
      if (target) { state.editor = createBlankEditor(target); openSheet("editor"); }
    });
    document.getElementById("detailShareBtn").addEventListener("click", () => {
      const target = state.entries.find(e => e.event_id === state.detailId);
      if (target) copyTextSafe(`【${target.title}】\n${target.dateKey} ${target.location_raw || ""}\n\n${target.body || ""}`);
    });
    document.getElementById("detailDeleteBtn").addEventListener("click", () => {
      if (!state.detailId) return;
      const id = state.detailId;
      openConfirm("删除这条记录？", "删除标记将写入本地补丁层（journal_user_edits.json）。", () => deleteEntry(id));
    });
    document.getElementById("detailScroll").addEventListener("click", e => {
      const target = state.entries.find(x => x.event_id === state.detailId);
      if (!target) return;
      if (e.target.closest("[data-play-audio]")) { toggleAudioPlay(target.event_id); return; }
      const max = (target.photos || []).length - 1;
      if (e.target.closest("#carPrevBtn")) { state.carouselIndex = state.carouselIndex <= 0 ? max : state.carouselIndex - 1; renderDetail(); }
      else if (e.target.closest("#carNextBtn")) { state.carouselIndex = state.carouselIndex >= max ? 0 : state.carouselIndex + 1; renderDetail(); }
      else if (e.target.closest("[data-car-idx]")) { state.carouselIndex = Number(e.target.closest("[data-car-idx]").dataset.carIdx); renderDetail(); }
    });

    // Insights jumps
    document.getElementById("insightsBody").addEventListener("click", e => {
      const g = e.target.closest("[data-jump-group]");
      if (g) { state.searchGroup = g.dataset.jumpGroup; state.searchSubTags.clear(); state.searchQuery = ""; openSheet("search"); return; }
      const p = e.target.closest("[data-jump-search]");
      if (p) { state.searchQuery = p.dataset.jumpSearch; state.searchGroup = "全部"; state.searchSubTags.clear(); openSheet("search"); }
    });

    // Search
    document.getElementById("searchInput").addEventListener("input", e => { state.searchQuery = e.target.value; renderSearch(); });
    document.getElementById("searchClearBtn").addEventListener("click", () => { state.searchQuery = ""; renderSearch(); });
    document.getElementById("searchResetBtn").addEventListener("click", () => {
      state.searchQuery = ""; state.searchGroup = "全部"; state.searchSubTags.clear(); state.searchSource = "all"; renderSearch();
    });
    document.getElementById("searchGroupChips").addEventListener("click", e => {
      const b = e.target.closest("[data-sg]");
      if (b) { state.searchGroup = b.dataset.sg; state.searchSubTags.clear(); renderSearch(); }
    });
    document.getElementById("searchSubTagChips").addEventListener("click", e => {
      const b = e.target.closest("[data-subtag]");
      if (b) {
        const t = b.dataset.subtag;
        if (state.searchSubTags.has(t)) state.searchSubTags.delete(t); else state.searchSubTags.add(t);
        renderSearch();
      }
    });
    document.getElementById("searchSourceChips").addEventListener("click", e => {
      const b = e.target.closest("[data-ssrc]");
      if (b) { state.searchSource = b.dataset.ssrc; renderSearch(); }
    });
    document.getElementById("searchResultsBody").addEventListener("click", e => {
      const c = e.target.closest("[data-search-open]");
      if (c) { closeAllSheets(); openDetail(c.dataset.searchOpen); }
    });

    // Data & Sync
    document.getElementById("jsonFileInput").addEventListener("change", e => {
      handleFileSelection(e.target.files);
      e.target.value = "";
    });
    document.getElementById("syncBody").addEventListener("click", async e => {
      if (e.target.closest("#triggerImportBtn")) { document.getElementById("jsonFileInput").click(); return; }
      if (e.target.closest("#exportEditsBtn")) { exportUserEdits(); return; }
      if (e.target.closest("#saveClientIdBtn")) {
        state.clientId = (document.getElementById("driveClientIdInput").value || "").trim();
        await setMeta("client_id", state.clientId);
        showToast("已保存 OAuth Client ID");
        return;
      }
      if (e.target.closest("#driveConnectBtn")) { connectGoogleDrive(); return; }
      if (e.target.closest("#drivePullBtn")) { pullFromDrive(); return; }
      if (e.target.closest("#drivePushBtn")) { pushEditsToDrive(); return; }
      if (e.target.closest("#resetCacheBtn")) {
        openConfirm("清空本地缓存？", "这将移除 IndexedDB 中缓存的导入事件与本地补丁并恢复示例数据。", async () => {
          await idbClear(STORE_ENTRIES);
          await idbClear(STORE_EDITS);
          await setMeta("is_sample", true);
          state.editsMap.clear();
          state.rawEntries = SAMPLE_EVENTS.map(normalizeEvent);
          state.isSample = true;
          state.syncStatus = "已恢复示例数据";
          state.syncProgress = 0;
          rebuildIndexes();
          renderFeed(true);
          renderSyncSheet();
          showToast("已恢复示例数据");
        });
      }
    });

    // Confirm modal
    document.getElementById("confirmCancelBtn").addEventListener("click", () => {
      state.pendingConfirmAction = null;
      document.getElementById("confirmDialog").classList.remove("open");
      if (!state.activeSheet) document.getElementById("backdrop").classList.remove("open");
    });
    document.getElementById("confirmOkBtn").addEventListener("click", async () => {
      const fn = state.pendingConfirmAction;
      state.pendingConfirmAction = null;
      document.getElementById("confirmDialog").classList.remove("open");
      if (!state.activeSheet) document.getElementById("backdrop").classList.remove("open");
      if (fn) await fn();
    });

    // Infinite scroll IntersectionObserver
    const sentinel = document.getElementById("feedSentinel");
    sentinelObserver = new IntersectionObserver((entries) => {
      if (entries.some(en => en.isIntersecting)) {
        appendNextFeedPage();
      }
    }, { root: document.getElementById("feedScroll"), rootMargin: "220px" });
    sentinelObserver.observe(sentinel);
  }

  /* -------------------- Bootstrap -------------------- */
  async function init() {
    state.theme = await getMeta("theme", "light");
    state.clientId = await getMeta("client_id", "");
    state.lastImportAt = await getMeta("last_import_at", "");
    state.lastDriveSyncAt = await getMeta("last_drive_sync_at", "");
    state.vocabCache = await getMeta("tag_vocabulary_cache", {});
    state.isSample = await getMeta("is_sample", true);
    applyTheme();

    const [storedEntries, storedEdits] = await Promise.all([
      idbGetAll(STORE_ENTRIES),
      idbGetAll(STORE_EDITS)
    ]);

    state.editsMap = new Map(storedEdits.map(p => [p.event_id, p]));
    if (storedEntries.length > 0) {
      state.rawEntries = storedEntries;
    } else {
      state.rawEntries = SAMPLE_EVENTS.map(normalizeEvent);
      await idbBulkPut(STORE_ENTRIES, state.rawEntries);
      state.isSample = true;
    }

    rebuildIndexes();
    bindEvents();
    renderFeed(true);
    updateStudioNav();
    document.getElementById("statusClock").textContent = currentTimeStr();
    setInterval(() => { document.getElementById("statusClock").textContent = currentTimeStr(); }, 30000);

    // Register Service Worker safely
    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
  }

  init().catch((err) => {
    console.error("Journal PWA init error:", err);
    state.rawEntries = SAMPLE_EVENTS.map(normalizeEvent);
    rebuildIndexes();
    bindEvents();
    renderFeed(true);
  });
})();
