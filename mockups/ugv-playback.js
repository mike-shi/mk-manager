/**
 * 无人车轨迹回放 · 设计稿交互脚本
 * ------------------------------------------------------------------
 * 说明：设计稿不依赖任何第三方库；3D 场景用 Canvas 2D 透视投影模拟
 * Three.js 场景的构图、光色与镜头运动。实装时由 WebGLRenderer 替换
 * draw* 系列函数，UI 层结构与交互逻辑可直接复用。
 */
(() => {
  'use strict';

  // ============================================================
  // 0. 基础工具
  // ============================================================
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  const smoothstep = (a, b, x) => (a === b ? (x >= b ? 1 : 0) : smooth((x - a) / (b - a)));
  const TAU = Math.PI * 2;

  function mulberry32(seed) {
    let a = seed | 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function fmtClock(sec) {
    const s = Math.floor(((sec % 86400) + 86400) % 86400);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  }
  function fmtDur(sec) {
    const s = Math.max(0, Math.round(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  const params = new URLSearchParams(location.search);
  const REDUCE_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ============================================================
  // 1. 路线与运动模型
  // ============================================================
  const DURATION = 200;          // 回放总时长（秒）
  const ROUTE_LEN = 720;         // 路线长度（米）
  const S_MIN = -30;             // 道路向起点外延伸
  const S_MAX = ROUTE_LEN + 80;  // 道路向终点外延伸

  const BASE_LAT = 22.5266;
  const BASE_LON = 113.9408;
  const START_CLOCK = 14 * 3600 + 32 * 60 + 8; // 2026-09-16 14:32:08

  // 速度曲线关键帧：[时间 s, 车速 km/h]
  const SPEED_KEYS = [
    [0, 0], [2.5, 5], [9, 17], [21, 18], [26, 9], [34, 9], [42, 20], [60, 20],
    [66, 13], [80, 12.5], [96, 15], [112, 15], [120, 19], [138, 19], [149, 21],
    [155, 7], [160, 0], [168.5, 0], [175, 11], [183, 21], [192, 21], [196.5, 6], [200, 0],
  ];
  function speedAt(t) {
    if (t <= 0) return 0;
    for (let i = 1; i < SPEED_KEYS.length; i++) {
      const [t1, v1] = SPEED_KEYS[i];
      const [t0, v0] = SPEED_KEYS[i - 1];
      if (t <= t1) return lerp(v0, v1, smooth((t - t0) / (t1 - t0)));
    }
    return 0;
  }

  // 对速度积分得到里程，再归一到路线长度，保证“车速读数”与“车辆位移”一致
  const STEP_T = 0.1;
  const N_STEPS = Math.round(DURATION / STEP_T);
  const distRaw = new Float64Array(N_STEPS + 1);
  {
    let acc = 0;
    for (let i = 1; i <= N_STEPS; i++) {
      acc += (speedAt((i - 0.5) * STEP_T) / 3.6) * STEP_T;
      distRaw[i] = acc;
    }
  }
  const RAW_TOTAL = distRaw[N_STEPS];
  const sTable = new Float64Array(N_STEPS + 1);
  for (let i = 0; i <= N_STEPS; i++) sTable[i] = (distRaw[i] / RAW_TOTAL) * ROUTE_LEN;

  function sAtTime(t) {
    const f = clamp(t, 0, DURATION) / STEP_T;
    const i = Math.min(N_STEPS - 1, Math.floor(f));
    const frac = f - i;
    return sTable[i] + (sTable[i + 1] - sTable[i]) * frac;
  }
  function timeAtS(s) {
    s = clamp(s, 0, ROUTE_LEN);
    let lo = 0, hi = N_STEPS;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (sTable[mid] < s) lo = mid + 1; else hi = mid;
    }
    if (lo === 0) return 0;
    const a = sTable[lo - 1], b = sTable[lo];
    const f = b > a ? (s - a) / (b - a) : 0;
    return (lo - 1 + f) * STEP_T;
  }

  // 车道几何：4 车道 · 路宽 14.6 m（中心双黄线 | 0.0 |，车道中心 ±1.75 / ±5.25，边线 ±6.85）
  const LANE_W = 3.5;
  const LANE_OUTER = 5.25;   // 右侧外侧车道（默认行驶车道）
  const LANE_INNER = 1.75;   // 右侧内侧车道（借道避让车道）

  function roadX(s) { return 24 * Math.sin(s / 135) + 5.5 * Math.sin(s / 57 + 1.0); }
  function roadDX(s) { return (24 / 135) * Math.cos(s / 135) + (5.5 / 57) * Math.cos(s / 57 + 1.0); }
  function centerAt(s) {
    const d = roadDX(s);
    const inv = 1 / Math.hypot(d, 1);
    const tx = d * inv, tz = -inv;
    return { x: roadX(s), z: -s, tx, tz, rx: -tz, rz: tx };
  }
  function groundPoint(s, lat, y = 0) {
    const c = centerAt(s);
    return [c.x + c.rx * lat, y, c.z + c.rz * lat];
  }
  // 路径起点（s=0 处车道中心）作为经纬度基准
  const P0 = (() => {
    const c = centerAt(0);
    return [c.x + c.rx * LANE_OUTER, 0, c.z + c.rz * LANE_OUTER];
  })();

  // 车道变化：借道避让施工锥桶
  const SHIFT_S0 = sAtTime(62);
  const SHIFT_S1 = SHIFT_S0 + 24;
  const CONE_S0 = SHIFT_S1 + 4;
  const CONE_S1 = CONE_S0 + 26;
  const BACK_S0 = CONE_S1 + 15;
  const BACK_S1 = BACK_S0 + 24;
  const BACK_T = timeAtS(BACK_S0);

  function laneLat(s) {
    const a = smoothstep(SHIFT_S0, SHIFT_S1, s);
    const b = smoothstep(BACK_S0, BACK_S1, s);
    return LANE_OUTER - (LANE_OUTER - LANE_INNER) * clamp(a - b, 0, 1);
  }
  function pathPoint(s, lat = laneLat(s)) { return groundPoint(s, lat, 0); }
  function vehiclePose(s) {
    const p = pathPoint(s);
    const a = pathPoint(Math.max(S_MIN, s - 0.8));
    const b = pathPoint(Math.min(ROUTE_LEN, s + 0.8));
    let tx = b[0] - a[0], tz = b[2] - a[2];
    const inv = 1 / (Math.hypot(tx, tz) || 1);
    tx *= inv; tz *= inv;
    return { pos: p, tx, tz, rx: -tz, rz: tx, s };
  }

  const S_CROSS1 = sAtTime(30);            // 第一处斑马线（通过）
  const S_STOP2 = sAtTime(160);            // 第二处斑马线前停车位置
  const S_CROSS2 = S_STOP2 + 6.6;          // 第二处斑马线中心
  const S_STOP_LINE = S_STOP2 + 2.6;       // 停止线
  const S_SIGNAL2 = S_STOP2 + 9.6;         // 礼让斑马线信号灯

  // ============================================================
  // 2. 事件模型
  // ============================================================
  const EVENTS = [
    { t: 0, kind: 'success', short: '发车', title: '任务开始 · 起点发车', desc: 'A 站点 · 车辆自检完成，L4 自动驾驶接管', s: 0, lat: 8.6 },
    { t: 27.5, kind: 'warning', short: '减速', title: '减速让行 · 通过斑马线', desc: '前方斑马线，车速 18 → 9 km/h', s: S_CROSS1, lat: 8.5 },
    { t: 62, kind: 'orange', short: '变道', title: '变道避让 · 借道内侧车道', desc: '右侧车道施工锥桶，向左变道绕行', s: SHIFT_S0 + 6, lat: 8.5 },
    { t: BACK_T, kind: 'info', short: '回正', title: '恢复车道 · 返回右侧车道', desc: '避让结束，开启右转向灯驶回原车道', s: BACK_S0 + 6, lat: 8.5 },
    { t: 160, kind: 'warning', short: '让行', title: '礼让行人 · 斑马线前停车', desc: '检测到行人横穿，停车等待 8.5 秒', s: S_STOP2 + 1.2, lat: 8.5 },
    { t: 200, kind: 'success', short: '到站', title: '到站停靠 · 任务完成', desc: 'B 站点 · 全程 720 m，耗时 3 分 20 秒', s: ROUTE_LEN, lat: 8.6 },
  ];
  const KIND_COLOR = { success: '#22C55E', warning: '#F59E0B', orange: '#FF8A1E', info: '#22D3EE' };
  const KIND_GLOW = {
    success: 'rgba(34,197,94,0.45)', warning: 'rgba(245,158,11,0.45)',
    orange: 'rgba(255,138,30,0.5)', info: 'rgba(34,211,238,0.45)',
  };

  // ============================================================
  // 3. 场景静态数据（确定性随机，保证每次渲染一致）
  // ============================================================

  // ---- 建筑 ----
  const WINDOW_COLORS = [
    [255, 196, 92], [255, 176, 80], [92, 208, 235], [200, 216, 238], [255, 138, 30],
  ];
  function pickWindowColor(rng) {
    const r = rng();
    if (r < 0.52) return WINDOW_COLORS[0];
    if (r < 0.72) return WINDOW_COLORS[1];
    if (r < 0.86) return WINDOW_COLORS[2];
    if (r < 0.95) return WINDOW_COLORS[3];
    return WINDOW_COLORS[4];
  }
  function shadeRGB(rgb, f) {
    return [Math.min(255, Math.round(rgb[0] * f)), Math.min(255, Math.round(rgb[1] * f)), Math.min(255, Math.round(rgb[2] * f))];
  }
  function centroid(pts) {
    let x = 0, y = 0, z = 0;
    for (const p of pts) { x += p[0]; y += p[1]; z += p[2]; }
    const n = pts.length;
    return [x / n, y / n, z / n];
  }
  function buildBuilding(side, s0, s1, inner, depth, h, baseRGB, seed) {
    const rng = mulberry32(seed);
    const lIn = side * inner;
    const lOut = side * (inner + depth);
    const faces = [];

    // 临街面（面向道路）
    {
      const corners = [groundPoint(s0, lIn, 0), groundPoint(s1, lIn, 0), groundPoint(s1, lIn, h), groundPoint(s0, lIn, h)];
      const c = centerAt((s0 + s1) / 2);
      const normal = [-side * c.rx, 0, -side * c.rz];
      const windows = [];
      for (let ws = s0 + 1.1; ws < s1 - 1.5; ws += 2.0) {
        for (let wy = 2.5; wy < h - 1.3; wy += 2.3) {
          if (rng() < 0.34) {
            const lat = lIn - side * 0.04;
            windows.push({
              pts: [groundPoint(ws, lat, wy), groundPoint(ws + 1.1, lat, wy), groundPoint(ws + 1.1, lat, wy + 1.15), groundPoint(ws, lat, wy + 1.15)],
              rgb: pickWindowColor(rng), alpha: 0.48 + rng() * 0.3,
            });
          }
        }
      }
      faces.push({ corners, normal, center: centroid(corners), rgb: baseRGB, windows });
    }

    // 端面（s0 朝向来路，s1 朝向去路）
    const endFace = (s, dir) => {
      const c = centerAt(s);
      const corners = [groundPoint(s, lIn, 0), groundPoint(s, lOut, 0), groundPoint(s, lOut, h), groundPoint(s, lIn, h)];
      const windows = [];
      for (let l = inner + 1.1; l < inner + depth - 1.5; l += 2.0) {
        for (let wy = 2.5; wy < h - 1.3; wy += 2.3) {
          if (rng() < 0.22) {
            const sOff = s + dir * 0.04;
            windows.push({
              pts: [groundPoint(sOff, side * l, wy), groundPoint(sOff, side * (l + 1.1), wy), groundPoint(sOff, side * (l + 1.1), wy + 1.15), groundPoint(sOff, side * l, wy + 1.15)],
              rgb: pickWindowColor(rng), alpha: 0.42 + rng() * 0.28,
            });
          }
        }
      }
      faces.push({
        corners, normal: [c.tx * dir, 0, c.tz * dir], center: centroid(corners),
        rgb: shadeRGB(baseRGB, 0.84), windows,
      });
    };
    endFace(s0, -1);
    endFace(s1, 1);

    // 屋顶
    {
      const corners = [groundPoint(s0, lIn, h), groundPoint(s0, lOut, h), groundPoint(s1, lOut, h), groundPoint(s1, lIn, h)];
      faces.push({ corners, normal: [0, 1, 0], center: centroid(corners), rgb: shadeRGB(baseRGB, 0.68), windows: [] });
    }

    const edges = [
      [groundPoint(s0, lIn, h), groundPoint(s1, lIn, h)],
      [groundPoint(s0, lIn, h), groundPoint(s0, lOut, h)],
    ];
    const beacon = h > 27 ? groundPoint(s0 + (s1 - s0) * 0.25, lIn, h + 1.3) : null;
    return { faces, edges, beacon, center: groundPoint((s0 + s1) / 2, side * (inner + depth / 2), h * 0.5) };
  }

  const buildings = [];
  {
    const rng = mulberry32(20261229);
    const bases = [[17, 26, 44], [14, 22, 38], [20, 29, 48], [12, 20, 34]];
    for (const side of [1, -1]) {
      let s = -26 + rng() * 12;
      while (s < S_MAX) {
        if (rng() < 0.13) { s += 13 + rng() * 13; continue; }
        const along = 9 + rng() * 12;
        const depth = 11 + rng() * 9;
        const inner = 13.6 + rng() * 3.2;
        const h = 10 + Math.pow(rng(), 1.7) * 36 + (side < 0 ? 2 : 0);
        const base = bases[(rng() * bases.length) | 0];
        const seed = (rng() * 1e9) | 0;
        buildings.push(buildBuilding(side, s, s + along, inner, depth, h, base, seed));
        s += along + 1.4 + rng() * 2.6;
      }
    }
  }

  // ---- 行道树 ----
  const trees = [];
  {
    const rng = mulberry32(8801);
    for (const side of [1, -1]) {
      for (let s = -8 + rng() * 9; s < S_MAX; s += 15 + rng() * 9) {
        const lat = side * (9.35 + rng() * 0.5);
        const p = groundPoint(s, lat, 0.12);
        trees.push({ s, x: p[0], z: p[2], h: 3.3 + rng() * 1.4, r: 1.55 + rng() * 0.65, tone: rng() });
      }
    }
  }

  // ---- 路灯 ----
  const lamps = [];
  for (let s = 6, i = 0; s < S_MAX; s += 34, i++) {
    const side = i % 2 === 0 ? 1 : -1;
    lamps.push({
      s, side,
      base: groundPoint(s, side * 8.45, 0.12),
      top: groundPoint(s, side * 8.45, 7.4),
      head: groundPoint(s, side * 6.85, 7.32),
      poolLat: side * 5.1,
    });
  }

  // ---- 施工锥桶与围挡 ----
  const cones = [];
  for (let i = 0; i < 5; i++) cones.push({ s: CONE_S0 + i * 5.4, lat: 5.12 + (i % 2) * 0.3 });
  const barrier = { s: CONE_S1 - 3.2, lat: 5.15 };

  // ---- 信号灯 ----
  const signals = [
    { s: S_CROSS1 + 4.2, side: 1, state: 'green' },
    { s: S_SIGNAL2, side: 1, state: 'red' },
  ];

  // ============================================================
  // 4. 状态与 DOM 引用
  // ============================================================
  const state = {
    t: 63.5,
    playing: false,
    rate: 1,
    ended: false,
    camMode: 'follow',
    zoom: 1,
    orbit: { yaw: 0.62, pitch: 0.24 },
    layers: { lanes: true, trajectory: true, perception: true, events: true, buildings: true, grid: false },
  };

  const CAM_LABELS = {
    follow: 'CAM 02 · 跟车视角',
    top: 'CAM 07 · 俯视全局',
    side: 'CAM 04 · 侧向观察',
    free: 'CAM 01 · 自由视角',
  };
  const ZOOM_RANGE = { follow: [0.62, 1.6], top: [0.7, 1.45], side: [0.7, 1.45], free: [0.72, 1.18] };

  const canvas = $('#scene');
  const ctx = canvas.getContext('2d');

  const carTagEl = $('#carTag');
  const carTagSpeedEl = $('#carTagSpeed');
  const pinLayerEl = $('#pinLayer');
  const pinEls = [];

  const hudCamLabel = $('#hudCamLabel');
  const hudCoords = $('#hudCoords');
  const hudAlt = $('#hudAlt');
  const hudHdg = $('#hudHdg');
  const hudFps = $('#hudFps');
  const compassDial = $('#compassDial');
  const orbitTipEl = $('#orbitTip');

  const vehStateEl = $('#vehState');
  const camBtns = $$('.cam-btn');
  const layerBtns = $$('.layer-row');

  const tSpeed = $('#tSpeed');
  const tSteer = $('#tSteer');
  const tHeading = $('#tHeading');
  const tAcc = $('#tAcc');
  const tBattery = $('#tBattery');
  const tMileage = $('#tMileage');
  const chartPlayhead = $('#chartPlayhead');
  const chartDot = $('#chartDot');
  const eventListEl = $('#eventList');
  const eventEls = [];

  const playBtnEl = $('#playBtn');
  const rateBtns = $$('.rate-btn');
  const curTimeEl = $('#curTime');
  const totalTimeEl = $('#totalTime');
  const pctText = $('#pctText');
  const remainText = $('#remainText');
  const tlTrack = $('#tlTrack');
  const tlRail = $('#tlRail');
  const tlFill = $('#tlFill');
  const tlKnob = $('#tlKnob');
  const tlBubble = $('#tlBubble');
  const tlEvents = $('#tlEvents');
  const tlTicks = $('#tlTicks');
  const tlEvEls = [];

  const toastEl = $('#toast');
  const leftPanel = $('#leftPanel');
  const rightPanel = $('#rightPanel');

  // ============================================================
  // 5. UI 构建
  // ============================================================
  function buildPins() {
    pinLayerEl.innerHTML = '';
    EVENTS.forEach((e, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ev-pin';
      b.dataset.i = i;
      b.dataset.kind = e.kind;
      b.setAttribute('aria-label', `跳转到 ${fmtClock(START_CLOCK + e.t)} ${e.title}`);
      b.innerHTML = `<span class="ev-pin-inner"><span class="pin-label"><span class="pl-time">${fmtClock(START_CLOCK + e.t).slice(0, 5)}</span><span class="pl-dot"></span>${e.short}</span><span class="pin-line"></span><span class="pin-foot"></span></span>`;
      b.addEventListener('click', () => jumpToEvent(i));
      pinLayerEl.appendChild(b);
      pinEls[i] = b;
    });
  }

  function buildEventList() {
    eventListEl.innerHTML = '';
    EVENTS.forEach((e, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ev-item';
      b.dataset.i = i;
      b.dataset.kind = e.kind;
      b.innerHTML = `
        <span class="ev-time mono">${fmtClock(START_CLOCK + e.t)}</span>
        <span class="ev-node" aria-hidden="true"><i></i></span>
        <span class="ev-body">
          <span class="ev-title">${e.title}</span>
          <span class="ev-desc">${e.desc}</span>
        </span>
        <svg class="ev-go" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>`;
      b.addEventListener('click', () => jumpToEvent(i));
      eventListEl.appendChild(b);
      eventEls[i] = b;
    });
    $('#evCount').textContent = String(EVENTS.length);
  }

  function buildTimeline() {
    tlEvents.innerHTML = '';
    EVENTS.forEach((e, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tl-ev';
      b.style.left = `${(e.t / DURATION) * 100}%`;
      b.dataset.i = i;
      b.style.setProperty('--k', KIND_COLOR[e.kind]);
      b.style.setProperty('--kglow', KIND_GLOW[e.kind]);
      b.setAttribute('aria-label', `跳转到 ${fmtClock(START_CLOCK + e.t)} ${e.title}`);
      b.innerHTML = `<span class="tl-ev-tip">${fmtClock(START_CLOCK + e.t)} · ${e.short}</span>`;
      b.addEventListener('click', (ev) => { ev.stopPropagation(); jumpToEvent(i); });
      tlEvents.appendChild(b);
      tlEvEls[i] = b;
    });

    tlTicks.innerHTML = '';
    const marks = [{ sec: START_CLOCK, label: fmtClock(START_CLOCK) }];
    let next = Math.ceil((START_CLOCK + 1) / 30) * 30;
    while (next < START_CLOCK + DURATION - 2) {
      marks.push({ sec: next, label: fmtClock(next) });
      next += 30;
    }
    marks.push({ sec: START_CLOCK + DURATION, label: fmtClock(START_CLOCK + DURATION) });
    marks.forEach((m, idx) => {
      const el = document.createElement('span');
      el.className = 'tl-tick';
      el.style.left = `${((m.sec - START_CLOCK) / DURATION) * 100}%`;
      if (idx === 0) el.style.transform = 'translateX(0)';
      if (idx === marks.length - 1) el.style.transform = 'translateX(-100%)';
      el.textContent = m.label;
      tlTicks.appendChild(el);
    });
  }

  function buildChart() {
    const pts = [];
    for (let t = 0; t <= DURATION; t += 2) {
      pts.push([(t / DURATION) * 288, 54 - (speedAt(t) / 22) * 50]);
    }
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
    $('#chartLine').setAttribute('d', line);
    $('#chartArea').setAttribute('d', `${line} L288 54 L0 54 Z`);
  }

  // ============================================================
  // 6. 播放 / 遥测 / UI 同步
  // ============================================================
  let dragging = false;
  let lastActiveEvt = -2;

  function updateEventStates() {
    const t = state.t;
    let active = -1;
    EVENTS.forEach((e, i) => {
      const done = t >= e.t - 0.001;
      const isActive = done && (i === EVENTS.length - 1 || t < EVENTS[i + 1].t);
      if (isActive) active = i;
      const evt = eventEls[i];
      evt.classList.toggle('done', done);
      evt.classList.toggle('active', isActive);
      const mark = tlEvEls[i];
      mark.classList.toggle('done', done && !isActive);
      mark.classList.toggle('active', isActive);
      const pin = pinEls[i];
      pin.classList.toggle('is-done', done && !isActive);
      pin.classList.toggle('is-active', isActive);
    });
    if (active !== lastActiveEvt) {
      lastActiveEvt = active;
      if (active >= 0) {
        const el = eventEls[active];
        const top = el.offsetTop, bottom = top + el.offsetHeight;
        if (top < eventListEl.scrollTop) eventListEl.scrollTop = Math.max(0, top - 4);
        else if (bottom > eventListEl.scrollTop + eventListEl.clientHeight) {
          eventListEl.scrollTop = bottom - eventListEl.clientHeight + 4;
        }
      }
    }
  }

  function updatePlayheadUI() {
    const t = state.t;
    const clockStr = fmtClock(START_CLOCK + t);
    curTimeEl.textContent = clockStr;
    tlBubble.textContent = clockStr;
    const pct = clamp((t / DURATION) * 100, 0, 100);
    tlFill.style.width = `${pct}%`;
    tlKnob.style.left = `${pct}%`;
    pctText.textContent = `${Math.round(pct)}%`;
    remainText.textContent = fmtDur(DURATION - t);
    tlTrack.setAttribute('aria-valuenow', t.toFixed(1));
    tlTrack.setAttribute('aria-valuetext', `${fmtDur(t)} / ${fmtDur(DURATION)}`);
    const cxChart = clamp((t / DURATION) * 288, 0, 288);
    chartPlayhead.setAttribute('x1', cxChart.toFixed(1));
    chartPlayhead.setAttribute('x2', cxChart.toFixed(1));
    const spd = speedAt(t);
    chartDot.setAttribute('cx', cxChart.toFixed(1));
    chartDot.setAttribute('cy', (54 - Math.min(1, spd / 22) * 50).toFixed(1));
    updateEventStates();
  }

  function curveSteer(s) {
    const c0 = centerAt(Math.max(0, s - 2));
    const c1 = centerAt(Math.min(ROUTE_LEN, s + 2));
    let d = Math.atan2(c1.tx, -c1.tz) - Math.atan2(c0.tx, -c0.tz);
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    return clamp(d * 57.3 * 1.4, -6, 6);
  }

  function updateTelemetry() {
    const t = state.t;
    const s = sAtTime(t);
    const pose = vehiclePose(s);
    const spd = speedAt(t);
    const acc = ((speedAt(Math.min(DURATION, t + 0.25)) - speedAt(Math.max(0, t - 0.25))) / 0.5) / 3.6;
    const heading = ((Math.atan2(pose.tx, -pose.tz) * 180) / Math.PI + 360) % 360;
    const dLat = (laneLat(Math.min(ROUTE_LEN, s + 1.2)) - laneLat(Math.max(0, s - 1.2))) / 2.4;
    const steer = clamp(Math.atan(dLat * 2.1) * 57.3 * 0.95 + curveSteer(s), -26, 26);

    tSpeed.textContent = spd.toFixed(1);
    carTagSpeedEl.textContent = `${spd.toFixed(1)} km/h`;
    tSteer.textContent = `${steer >= 0 ? '+' : '−'}${Math.abs(steer).toFixed(1)}°`;
    tHeading.textContent = `${String(Math.round(heading) % 360).padStart(3, '0')}°`;
    tAcc.textContent = `${acc >= 0 ? '+' : '−'}${Math.abs(acc).toFixed(1)} m/s²`;
    tBattery.textContent = `${(78 - 2 * (s / ROUTE_LEN)).toFixed(1)}%`;
    tMileage.textContent = `${(6.24 + s / 1000).toFixed(2)} km`;

    const dEast = pose.pos[0] - P0[0];
    const dNorth = -(pose.pos[2] - P0[2]);
    const lat = BASE_LAT + dNorth / 111320;
    const lon = BASE_LON + dEast / (111320 * Math.cos((BASE_LAT * Math.PI) / 180));
    hudCoords.textContent = `${lat.toFixed(6)}°N · ${lon.toFixed(6)}°E`;
    hudAlt.textContent = `${(12.4 + Math.sin(s / 36) * 0.18).toFixed(1)} m`;
    hudHdg.textContent = `${String(Math.round(heading) % 360).padStart(3, '0')}°`;
  }

  function syncTransport() {
    const st = state.ended ? 'ended' : state.playing ? 'playing' : 'paused';
    playBtnEl.dataset.state = st;
    playBtnEl.setAttribute('aria-label', st === 'playing' ? '暂停回放' : st === 'ended' ? '重新播放回放' : '播放回放');
    vehStateEl.className = `veh-chip${st === 'playing' ? '' : st === 'ended' ? ' ended' : ' paused'}`;
    vehStateEl.innerHTML = `<i></i>${st === 'playing' ? '回放中' : st === 'ended' ? '已完成' : '已暂停'}`;
  }

  function updateAllUI() {
    updatePlayheadUI();
    updateTelemetry();
    syncTransport();
  }

  // ============================================================
  // 7. 播放控制
  // ============================================================
  function seek(t) {
    const prevEnded = state.ended;
    state.t = clamp(t, 0, DURATION);
    state.ended = state.t >= DURATION - 0.001;
    if (state.ended) state.playing = false;
    else if (prevEnded) state.playing = false;
    updateAllUI();
  }

  function togglePlay() {
    if (state.ended) {
      state.ended = false;
      state.t = 0;
      state.playing = true;
    } else {
      state.playing = !state.playing;
    }
    updateAllUI();
  }

  function setRate(rate) {
    state.rate = rate;
    rateBtns.forEach((b) => {
      const on = Number(b.dataset.rate) === rate;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }

  function jumpToEvent(i) {
    const e = EVENTS[i];
    const prevEnded = state.ended;
    state.t = clamp(e.t, 0, DURATION);
    state.ended = state.t >= DURATION - 0.001;
    if (state.ended) state.playing = false;
    else if (prevEnded) state.playing = false;
    updateAllUI();
    toast(`已定位：${fmtClock(START_CLOCK + e.t)} ${e.short}`);
  }

  // ============================================================
  // 8. 相机
  // ============================================================
  const cam = { pos: [0, 4, 10], target: [0, 1, -10], fov: 0.9, ready: false };

  function desiredCamera() {
    const pose = vehiclePose(sAtTime(state.t));
    const P = pose.pos;
    const T = [pose.tx, 0, pose.tz];
    const R = [pose.rx, 0, pose.rz];
    const z = state.zoom;
    const mode = state.camMode;

    if (mode === 'follow') {
      const d = 12.6 * z;
      const h = 5.15 + (z - 1) * 3.2;
      return {
        pos: [P[0] - T[0] * d + R[0] * 0.45, h, P[2] - T[2] * d + R[2] * 0.45],
        target: [P[0] + T[0] * 14, 1.15, P[2] + T[2] * 14],
        fov: (52 * Math.PI) / 180,
      };
    }
    if (mode === 'top') {
      const d = 23 * z, h = 35 * z;
      return {
        pos: [P[0] - T[0] * d, h, P[2] - T[2] * d],
        target: [P[0] + T[0] * 6, 0, P[2] + T[2] * 6],
        fov: (44 * Math.PI) / 180,
      };
    }
    if (mode === 'side') {
      const d = 12.6 * z;
      const h = 3.9 + (z - 1) * 1.6;
      return {
        pos: [P[0] - R[0] * d - T[0] * 0.4, h, P[2] - R[2] * d - T[2] * 0.4],
        target: [P[0] + T[0] * 1.4, 1.1, P[2] + T[2] * 1.4],
        fov: (50 * Math.PI) / 180,
      };
    }
    // free orbit（以车辆为目标的环绕机位，保持在路幅内避免穿入建筑）
    const r = 10.2 * z;
    const yaw = state.orbit.yaw, pitch = state.orbit.pitch;
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const along = Math.cos(yaw) * cp * r;
    const aside = Math.sin(yaw) * cp * r;
    return {
      pos: [P[0] + T[0] * along + R[0] * aside, 1.1 + sp * r, P[2] + T[2] * along + R[2] * aside],
      target: [P[0], 1.15, P[2]],
      fov: (46 * Math.PI) / 180,
    };
  }

  function updateCamera(dt, snap = false) {
    const d = desiredCamera();
    if (!cam.ready || snap || REDUCE_MOTION) {
      cam.pos = d.pos.slice();
      cam.target = d.target.slice();
      cam.fov = d.fov;
      cam.ready = true;
      return;
    }
    const k = 1 - Math.exp(-Math.min(0.05, dt) * 6.5);
    for (let i = 0; i < 3; i++) {
      cam.pos[i] = lerp(cam.pos[i], d.pos[i], k);
      cam.target[i] = lerp(cam.target[i], d.target[i], k);
    }
    cam.fov = lerp(cam.fov, d.fov, k);
  }

  function setCamMode(mode) {
    state.camMode = mode;
    state.zoom = 1;
    camBtns.forEach((b) => {
      const on = b.dataset.cam === mode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    hudCamLabel.textContent = CAM_LABELS[mode];
    orbitTipEl.classList.toggle('show', mode === 'free');
    canvas.style.cursor = mode === 'free' ? 'grab' : 'default';
    if (mode === 'free') {
      state.orbit.yaw = 0.62;
      state.orbit.pitch = 0.24;
    }
  }

  function zoomBy(f) {
    const [mn, mx] = ZOOM_RANGE[state.camMode];
    state.zoom = clamp(state.zoom * f, mn, mx);
  }

  function resetView() {
    state.zoom = 1;
    if (state.camMode === 'free') {
      state.orbit.yaw = 0.62;
      state.orbit.pitch = 0.24;
    }
    toast('已重置当前视角');
  }

  function toggleLayer(btn) {
    const key = btn.dataset.layer;
    const on = btn.getAttribute('aria-checked') !== 'true';
    btn.setAttribute('aria-checked', String(on));
    state.layers[key] = on;
    if (key === 'events') pinLayerEl.style.display = on ? 'block' : 'none';
  }

  // ============================================================
  // 9. 透视投影与 Canvas 绘制工具
  // ============================================================
  const NEAR = 0.5;
  const RGB = {
    fog: [11, 18, 33],
    asphalt: [19, 27, 44],
    sidewalk: [27, 37, 57],
    curb: [48, 62, 88],
    line: [228, 236, 248],
    yellow: [246, 186, 74],
    cyan: [34, 211, 238],
    orange: [255, 138, 30],
    orangeBright: [255, 156, 52],
    tree: [20, 58, 48],
    treeHi: [36, 86, 68],
    trunk: [38, 36, 44],
    pole: [112, 132, 168],
  };

  let W = 0, H = 0, DPR = 1;
  let camP = [0, 0, 0], fwd = [0, 0, -1], camRight = [1, 0, 0], camUp = [0, 1, 0], focal = 800;
  let viewS0 = 0, viewS1 = 400;

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || window.innerWidth));
    const h = Math.max(1, Math.round(rect.height || window.innerHeight));
    if (w === W && h === H) return;
    W = w; H = h;
    DPR = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
  }

  function setupProjection(pos, target, fov) {
    camP = pos;
    let fx = target[0] - pos[0], fy = target[1] - pos[1], fz = target[2] - pos[2];
    const fl = 1 / (Math.hypot(fx, fy, fz) || 1);
    fx *= fl; fy *= fl; fz *= fl;
    fwd = [fx, fy, fz];
    const rl = 1 / (Math.hypot(fz, fx) || 1);
    camRight = [-fz * rl, 0, fx * rl];
    camUp = [
      camRight[1] * fwd[2] - camRight[2] * fwd[1],
      camRight[2] * fwd[0] - camRight[0] * fwd[2],
      camRight[0] * fwd[1] - camRight[1] * fwd[0],
    ];
    focal = (H / 2) / Math.tan(fov / 2);
  }

  function toCam(p) {
    const dx = p[0] - camP[0], dy = p[1] - camP[1], dz = p[2] - camP[2];
    return [
      dx * camRight[0] + dy * camRight[1] + dz * camRight[2],
      dx * camUp[0] + dy * camUp[1] + dz * camUp[2],
      dx * fwd[0] + dy * fwd[1] + dz * fwd[2],
    ];
  }

  function screenPos(p) {
    const c = toCam(p);
    if (c[2] <= NEAR) return null;
    const k = focal / c[2];
    return { x: W * 0.5 + c[0] * k, y: H * 0.5 - c[1] * k, z: c[2], k };
  }

  function distToCam(p) {
    return Math.hypot(p[0] - camP[0], p[1] - camP[1], p[2] - camP[2]);
  }

  function fogged(rgb, dist, start = 24, len = 230) {
    let f = 1 - Math.exp(-Math.max(0, dist - start) / len);
    if (f > 0.9) f = 0.9;
    const r = Math.round(rgb[0] + (RGB.fog[0] - rgb[0]) * f);
    const g = Math.round(rgb[1] + (RGB.fog[1] - rgb[1]) * f);
    const b = Math.round(rgb[2] + (RGB.fog[2] - rgb[2]) * f);
    return `rgb(${r},${g},${b})`;
  }
  function foggedA(rgb, dist, alpha, start = 24, len = 230) {
    let f = 1 - Math.exp(-Math.max(0, dist - start) / len);
    if (f > 0.9) f = 0.9;
    const r = Math.round(rgb[0] + (RGB.fog[0] - rgb[0]) * f);
    const g = Math.round(rgb[1] + (RGB.fog[1] - rgb[1]) * f);
    const b = Math.round(rgb[2] + (RGB.fog[2] - rgb[2]) * f);
    return `rgba(${r},${g},${b},${(alpha * (1 - f * 0.72)).toFixed(3)})`;
  }

  function clipPoly(cs) {
    let anyOut = false, allOut = true;
    for (let i = 0; i < cs.length; i++) {
      if (cs[i][2] < NEAR) anyOut = true; else allOut = false;
    }
    if (!anyOut) return cs;
    if (allOut) return [];
    const out = [];
    for (let i = 0; i < cs.length; i++) {
      const a = cs[i], b = cs[(i + 1) % cs.length];
      const ain = a[2] >= NEAR, bin = b[2] >= NEAR;
      if (ain) out.push(a);
      if (ain !== bin) {
        const t = (NEAR - a[2]) / (b[2] - a[2]);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]);
      }
    }
    return out;
  }

  function fillPoly(pts, style, strokeStyle, lineWidth = 1) {
    const cs = new Array(pts.length);
    for (let i = 0; i < pts.length; i++) cs[i] = toCam(pts[i]);
    const clipped = clipPoly(cs);
    if (clipped.length < 3) return;
    ctx.beginPath();
    for (let i = 0; i < clipped.length; i++) {
      const c = clipped[i];
      const k = focal / c[2];
      const x = W * 0.5 + c[0] * k, y = H * 0.5 - c[1] * k;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    if (style) { ctx.fillStyle = style; ctx.fill(); }
    if (strokeStyle) { ctx.strokeStyle = strokeStyle; ctx.lineWidth = lineWidth; ctx.stroke(); }
  }

  function strokeSeg(a, b, style, width = 1) {
    let ca = toCam(a), cb = toCam(b);
    if (ca[2] < NEAR && cb[2] < NEAR) return;
    if (ca[2] < NEAR) {
      const t = (NEAR - ca[2]) / (cb[2] - ca[2]);
      ca = [ca[0] + (cb[0] - ca[0]) * t, ca[1] + (cb[1] - ca[1]) * t, NEAR];
    } else if (cb[2] < NEAR) {
      const t = (NEAR - cb[2]) / (ca[2] - cb[2]);
      cb = [cb[0] + (ca[0] - cb[0]) * t, cb[1] + (ca[1] - cb[1]) * t, NEAR];
    }
    const ka = focal / ca[2], kb = focal / cb[2];
    ctx.beginPath();
    ctx.moveTo(W * 0.5 + ca[0] * ka, H * 0.5 - ca[1] * ka);
    ctx.lineTo(W * 0.5 + cb[0] * kb, H * 0.5 - cb[1] * kb);
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function roundRectPath(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // ============================================================
  // 10. 场景绘制
  // ============================================================
  function drawSky() {
    const hLen = Math.hypot(fwd[0], fwd[2]);
    if (hLen < 0.08) return;
    const fx = fwd[0] / hLen, fz = fwd[2] / hLen;
    const hp = screenPos([camP[0] + fx * 20000, 0, camP[2] + fz * 20000]);
    if (!hp) return;
    const hy = hp.y;
    if (hy <= 0) return;
    const yb = Math.min(hy, H);
    const g = ctx.createLinearGradient(0, 0, 0, yb);
    g.addColorStop(0, '#04070F');
    g.addColorStop(0.55, '#081120');
    g.addColorStop(1, '#16253C');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, yb);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, yb);
    ctx.clip();
    const rg = ctx.createRadialGradient(hp.x, yb, 0, hp.x, yb, Math.max(W, H) * 0.62);
    rg.addColorStop(0, 'rgba(255,150,60,0.30)');
    rg.addColorStop(0.26, 'rgba(255,138,30,0.12)');
    rg.addColorStop(0.6, 'rgba(34,211,238,0.05)');
    rg.addColorStop(1, 'rgba(8,14,28,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, yb);
    ctx.restore();
  }

  function drawRoad(s0, s1) {
    const step = 6;
    const segs = [];
    for (let s = s0; s < s1; s += step) segs.push([s, Math.min(s + step, s1)]);
    for (let i = segs.length - 1; i >= 0; i--) {
      const a = segs[i][0], b = segs[i][1];
      const mid = groundPoint((a + b) / 2, 0, 0);
      const d = distToCam(mid);
      // 人行道
      fillPoly([groundPoint(a, -10.6, 0.1), groundPoint(a, -7.3, 0.1), groundPoint(b, -7.3, 0.1), groundPoint(b, -10.6, 0.1)], fogged(RGB.sidewalk, d));
      fillPoly([groundPoint(a, 7.3, 0.1), groundPoint(a, 10.6, 0.1), groundPoint(b, 10.6, 0.1), groundPoint(b, 7.3, 0.1)], fogged(RGB.sidewalk, d));
      // 沥青路面
      fillPoly([groundPoint(a, -7.3, 0), groundPoint(a, 7.3, 0), groundPoint(b, 7.3, 0), groundPoint(b, -7.3, 0)], fogged(RGB.asphalt, d));
      // 路缘石
      fillPoly([groundPoint(a, -7.46, 0.12), groundPoint(a, -7.2, 0.12), groundPoint(b, -7.2, 0.12), groundPoint(b, -7.46, 0.12)], fogged(RGB.curb, d));
      fillPoly([groundPoint(a, 7.2, 0.12), groundPoint(a, 7.46, 0.12), groundPoint(b, 7.46, 0.12), groundPoint(b, 7.2, 0.12)], fogged(RGB.curb, d));
    }
  }

  function drawGrid(s0, s1) {
    const step = 14;
    for (let s = Math.ceil(s0 / step) * step; s <= s1; s += step) {
      for (let lat = -40; lat < 40; lat += 20) {
        strokeSeg(groundPoint(s, lat, 0.05), groundPoint(s, lat + 20, 0.05), 'rgba(34,211,238,0.10)', 1);
      }
    }
    for (let lat = -40; lat <= 40; lat += 10) {
      for (let s = Math.floor(s0 / step) * step; s < s1; s += step) {
        strokeSeg(groundPoint(s, lat, 0.05), groundPoint(Math.min(s + step, s1), lat, 0.05), 'rgba(34,211,238,0.08)', 1);
      }
    }
  }

  function drawLightPools(s0, s1) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const lamp of lamps) {
      if (lamp.s < s0 - 12 || lamp.s > s1 + 12) continue;
      const c = groundPoint(lamp.s, lamp.poolLat, 0.02);
      const a = groundPoint(lamp.s, lamp.poolLat + 7, 0.02);
      const b = groundPoint(lamp.s + 7, lamp.poolLat, 0.02);
      const pc = screenPos(c), pa = screenPos(a), pb = screenPos(b);
      if (!pc || !pa || !pb) continue;
      const rx = Math.hypot(pa.x - pc.x, pa.y - pc.y);
      const ry = Math.hypot(pb.x - pc.x, pb.y - pc.y);
      if (rx < 2 || rx > 430 || ry < 1) continue;
      const ang = Math.atan2(pb.y - pc.y, pb.x - pc.x);
      ctx.save();
      ctx.translate(pc.x, pc.y);
      ctx.rotate(ang);
      ctx.scale(1, Math.max(0.05, ry / rx));
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, 'rgba(255,190,110,0.11)');
      g.addColorStop(0.55, 'rgba(255,160,80,0.05)');
      g.addColorStop(1, 'rgba(255,140,60,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // ---- 车道标线 ----
  function latValue(latOrFn, s) {
    return typeof latOrFn === 'function' ? latOrFn(s) : latOrFn;
  }
  function groundRibbon(s0, s1, latOrFn, halfW, y, rgb, alpha, step = 4) {
    if (s1 <= s0) return;
    const segs = [];
    for (let s = s0; s < s1; s += step) segs.push([s, Math.min(s + step, s1)]);
    for (let i = segs.length - 1; i >= 0; i--) {
      const a = segs[i][0], b = segs[i][1];
      const la = latValue(latOrFn, a), lb = latValue(latOrFn, b);
      const pts = [
        groundPoint(a, la - halfW, y), groundPoint(a, la + halfW, y),
        groundPoint(b, lb + halfW, y), groundPoint(b, lb - halfW, y),
      ];
      const mid = groundPoint((a + b) / 2, (la + lb) / 2, y + 0.2);
      fillPoly(pts, foggedA(rgb, distToCam(mid), alpha));
    }
  }
  function drawMarkingQuad(sA, sB, latA, latB, y, alpha, rgb = RGB.line) {
    const pts = [groundPoint(sA, latA, y), groundPoint(sA, latB, y), groundPoint(sB, latB, y), groundPoint(sB, latA, y)];
    const mid = groundPoint((sA + sB) / 2, (latA + latB) / 2, y + 0.3);
    fillPoly(pts, foggedA(rgb, distToCam(mid), alpha));
  }
  function drawCrosswalk(sC, len) {
    for (let i = 11; i >= 0; i--) {
      const lat = -6.48 + i * 1.08;
      drawMarkingQuad(sC - len / 2, sC + len / 2, lat, lat + 0.52, 0.04, 0.82);
    }
  }
  function drawRoadArrow(sC, lat, dir) {
    const shaft = [
      groundPoint(sC - 2.2 * dir, lat - 0.13, 0.04), groundPoint(sC + 0.5 * dir, lat - 0.13, 0.04),
      groundPoint(sC + 0.5 * dir, lat + 0.13, 0.04), groundPoint(sC - 2.2 * dir, lat + 0.13, 0.04),
    ];
    const head = [
      groundPoint(sC + 0.5 * dir, lat - 0.52, 0.04), groundPoint(sC + 2.2 * dir, lat, 0.04),
      groundPoint(sC + 0.5 * dir, lat + 0.52, 0.04),
    ];
    const d = distToCam(groundPoint(sC, lat, 0.4));
    fillPoly(shaft, foggedA(RGB.line, d, 0.6));
    fillPoly(head, foggedA(RGB.line, d, 0.6));
  }
  function drawMarkings(s0, s1) {
    const lo = Math.max(s0, S_MIN), hi = Math.min(s1, S_MAX);
    if (hi <= lo) return;
    // 路缘实线
    groundRibbon(lo, hi, 6.85, 0.075, 0.03, RGB.line, 0.88, 10);
    groundRibbon(lo, hi, -6.85, 0.075, 0.03, RGB.line, 0.88, 10);
    // 中心双黄线
    groundRibbon(lo, hi, 0.17, 0.055, 0.03, RGB.yellow, 0.86, 8);
    groundRibbon(lo, hi, -0.17, 0.055, 0.03, RGB.yellow, 0.86, 8);
    // 车道分界虚线（4 m 实线 + 6 m 间隔）
    for (const lat of [3.55, -3.55]) {
      const first = Math.floor(lo / 10) * 10;
      const dashes = [];
      for (let d = first; d < hi; d += 10) {
        const a = Math.max(d, lo), b = Math.min(d + 4, hi);
        if (b > a) dashes.push([a, b]);
      }
      for (let i = dashes.length - 1; i >= 0; i--) {
        groundRibbon(dashes[i][0], dashes[i][1], lat, 0.07, 0.032, RGB.line, 0.82, 2);
      }
    }
    // 斑马线与停止线
    drawCrosswalk(S_CROSS1, 4.6);
    drawCrosswalk(S_CROSS2, 4.6);
    drawMarkingQuad(S_STOP_LINE, S_STOP_LINE + 0.4, 0.25, 6.8, 0.036, 0.86);
    // 导向箭头
    for (let s = 22; s < S_MAX - 16; s += 46) {
      if (Math.abs(s - S_CROSS1) < 12 || Math.abs(s - S_CROSS2) < 12) continue;
      if (s > CONE_S0 - 14 && s < CONE_S1 + 10) continue;
      if (s + 2.5 < s0 || s - 2.5 > s1) {
        // 仍保证对向车道偏移 20 m 的箭头在范围内
      }
      drawRoadArrow(s, 5.25, 1);
      drawRoadArrow(s, 1.75, 1);
      drawRoadArrow(s + 20, -1.75, -1);
      drawRoadArrow(s + 20, -5.25, -1);
    }
  }

  // ---- 感知扇区 ----
  function drawPerception(P, T, R) {
    const RANGE = 26;
    const HALF = (35 * Math.PI) / 180;
    const N = 14;
    const dirs = [];
    for (let i = 0; i <= N; i++) {
      const a = -HALF + (i / N) * HALF * 2;
      dirs.push([Math.cos(a), Math.sin(a)]);
    }
    const at = (r, i) => {
      const ca = dirs[i][0], sa = dirs[i][1];
      return [P[0] + (T[0] * ca + R[0] * sa) * r, 0.06, P[2] + (T[2] * ca + R[2] * sa) * r];
    };
    const poly = [[P[0], 0.06, P[2]]];
    for (let i = 0; i <= N; i++) poly.push(at(RANGE, i));
    fillPoly(poly, 'rgba(34,211,238,0.042)');

    for (const [r, alpha] of [[9, 0.12], [17, 0.12], [RANGE, 0.34]]) {
      for (let i = 0; i < N; i++) {
        strokeSeg(at(r, i), at(r, i + 1), `rgba(34,211,238,${alpha})`, r === RANGE ? 1.2 : 1);
      }
    }
    strokeSeg([P[0], 0.06, P[2]], at(RANGE, 0), 'rgba(34,211,238,0.26)', 1);
    strokeSeg([P[0], 0.06, P[2]], at(RANGE, N), 'rgba(34,211,238,0.26)', 1);
  }

  // ---- 城市建筑 ----
  function drawBuildings() {
    const order = buildings
      .map((b) => ({ b, d: (b.center[0] - camP[0]) ** 2 + (b.center[2] - camP[2]) ** 2 }))
      .sort((a, c) => c.d - a.d);
    for (const item of order) {
      const bd = Math.sqrt(item.d);
      if (bd > 580) continue;
      const b = item.b;
      for (const f of b.faces) {
        const vx = camP[0] - f.center[0], vy = camP[1] - f.center[1], vz = camP[2] - f.center[2];
        if (vx * f.normal[0] + vy * f.normal[1] + vz * f.normal[2] <= 0.01) continue;
        const d = Math.hypot(vx, vy, vz);
        fillPoly(f.corners, fogged(f.rgb, d, 30, 250));
        if (f.windows.length && d < 330) {
          for (const w of f.windows) fillPoly(w.pts, foggedA(w.rgb, d, w.alpha, 26, 250));
        }
      }
      for (const e of b.edges) {
        strokeSeg(e[0], e[1], `rgba(34,211,238,${(0.36 * Math.max(0.12, 1 - bd / 420)).toFixed(3)})`, 1.2);
      }
    }
  }

  function drawBeacons(now) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of buildings) {
      if (!b.beacon) continue;
      const sp = screenPos(b.beacon);
      if (!sp || sp.z > 520) continue;
      const blink = 0.62 + 0.38 * Math.sin(now * 2.2 + b.beacon[0] * 0.7);
      const alpha = clamp(1 - sp.z / 520, 0.15, 0.85) * blink;
      const rr = clamp(sp.k * 0.55, 2.5, 7);
      const g = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, rr);
      g.addColorStop(0, `rgba(255,80,80,${alpha.toFixed(3)})`);
      g.addColorStop(1, 'rgba(255,70,70,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, rr, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---- 行道树 ----
  function drawTrees() {
    const list = [];
    for (const tr of trees) {
      if (tr.s < viewS0 - 12 || tr.s > viewS1 + 12) continue;
      list.push({ tr, d: (tr.x - camP[0]) ** 2 + (tr.z - camP[2]) ** 2 });
    }
    list.sort((a, b) => b.d - a.d);
    for (const { tr } of list) {
      const base = [tr.x, 0.12, tr.z];
      const cp = [tr.x, 0.12 + tr.h * 0.64, tr.z];
      const sd = Math.hypot(cp[0] - camP[0], cp[1] - camP[1], cp[2] - camP[2]);
      if (sd > 300) continue;
      const sb = screenPos(base), sc = screenPos(cp);
      if (!sb || !sc) continue;
      const rad = tr.r * sc.k;
      if (rad < 1.2 || rad > 150) continue;
      // 树干
      ctx.strokeStyle = fogged(RGB.trunk, sd, 20, 190);
      ctx.lineWidth = Math.max(1, Math.min(10, sc.k * 0.17));
      ctx.beginPath();
      ctx.moveTo(sb.x, sb.y);
      ctx.lineTo(sc.x, sc.y + rad * 0.35);
      ctx.stroke();
      // 树冠
      ctx.fillStyle = fogged(tr.tone > 0.5 ? RGB.tree : [16, 48, 42], sd, 20, 190);
      ctx.beginPath(); ctx.arc(sc.x, sc.y, rad, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(sc.x - rad * 0.56, sc.y + rad * 0.24, rad * 0.72, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(sc.x + rad * 0.54, sc.y + rad * 0.22, rad * 0.68, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = fogged(RGB.treeHi, sd, 20, 190);
      ctx.beginPath(); ctx.arc(sc.x - rad * 0.26, sc.y - rad * 0.3, rad * 0.44, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  // ---- 路灯 ----
  function drawLamps() {
    const list = [];
    for (const l of lamps) {
      if (l.s < viewS0 - 6 || l.s > viewS1 + 6) continue;
      list.push({ l, d: (l.head[0] - camP[0]) ** 2 + (l.head[2] - camP[2]) ** 2 });
    }
    list.sort((a, b) => b.d - a.d);
    for (const { l } of list) {
      const sb = screenPos(l.base), st = screenPos(l.top), sh = screenPos(l.head);
      if (!sb || !st || !sh) continue;
      const sd = distToCam(l.head);
      if (sd > 360) continue;
      ctx.strokeStyle = fogged(RGB.pole, sd, 20, 250);
      ctx.lineWidth = clamp(st.k * 0.1, 1, 4);
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(sb.x, sb.y);
      ctx.lineTo(st.x, st.y);
      ctx.lineTo(sh.x, sh.y);
      ctx.stroke();

      const rr = clamp(sh.k * 2.0, 3, 50);
      if (sh.x < -rr || sh.x > W + rr || sh.y < -rr || sh.y > H + rr) continue;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(sh.x, sh.y, 0, sh.x, sh.y, rr);
      g.addColorStop(0, 'rgba(255,216,154,0.88)');
      g.addColorStop(0.22, 'rgba(255,180,98,0.4)');
      g.addColorStop(1, 'rgba(255,150,60,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sh.x, sh.y, rr, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  // ---- 轨迹 ----
  function drawTrajectory(sCar) {
    // 规划路径：青色虚线（前方待行驶）
    const planFrom = Math.min(ROUTE_LEN, sCar + 1.2);
    const planTo = Math.min(ROUTE_LEN, sCar + (state.camMode === 'free' ? 45 : state.camMode === 'side' ? 200 : 460));
    const kMax = Math.floor(planTo / 6);
    for (let k = kMax; k >= 0; k--) {
      const a = Math.max(k * 6, planFrom), b = Math.min(k * 6 + 3, planTo);
      if (b - a < 0.4) continue;
      groundRibbon(a, b, laneLat, 0.1, 0.065, RGB.cyan, 0.62, 1.5);
    }
    // 已行驶轨迹：发光橙色带
    const backSpan = state.camMode === 'free' ? 225 : 105;
    const tStart = Math.max(0, sCar - backSpan);
    if (sCar - tStart < 0.3) return;
    const step = 3;
    const segs = [];
    for (let s = tStart; s < sCar; s += step) segs.push([s, Math.min(s + step, sCar)]);
    for (let i = 0; i < segs.length; i++) {
      const [a, b] = segs[i];
      groundRibbon(a, b, laneLat, 0.52, 0.048, RGB.orange, 0.12, step);
      groundRibbon(a, b, laneLat, 0.16, 0.062, RGB.orangeBright, 0.95, step);
    }
    // 轨迹上的高亮节点（每 24 m 一颗，形成节奏）
    const firstDot = Math.ceil(tStart / 24) * 24;
    for (let s = firstDot; s <= sCar; s += 24) {
      const p = pathPoint(s);
      const sp = screenPos([p[0], 0.08, p[2]]);
      if (!sp) continue;
      const rr = clamp(sp.k * 0.12, 1.2, 4);
      ctx.fillStyle = 'rgba(255,226,186,0.9)';
      ctx.beginPath(); ctx.arc(sp.x, sp.y, rr, 0, TAU); ctx.fill();
    }
  }

  // ---- 路面道具：锥桶 / 围挡 / 信号灯 ----
  function drawCone(c) {
    const { s, lat } = c;
    const base = groundPoint(s, lat, 0.02);
    const apex = groundPoint(s, lat, 0.82);
    const lb = groundPoint(s, lat - 0.24, 0.02);
    const rb = groundPoint(s, lat + 0.24, 0.02);
    const sb = screenPos(base), sa = screenPos(apex), sl = screenPos(lb), sr = screenPos(rb);
    if (!sb || !sa || !sl || !sr) return;
    const d = distToCam(base);
    if (d > 220) return;
    // 阴影
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(sb.x, sb.y, Math.max(2, sb.k * 0.36), Math.max(1, sb.k * 0.11), 0, 0, TAU);
    ctx.fill();
    // 锥体
    ctx.beginPath();
    ctx.moveTo(sl.x, sl.y); ctx.lineTo(sa.x, sa.y); ctx.lineTo(sr.x, sr.y);
    ctx.closePath();
    ctx.fillStyle = fogged([255, 122, 26], d, 30, 300);
    ctx.fill();
    // 反光带
    fillPoly([
      groundPoint(s, lat - 0.17, 0.4), groundPoint(s, lat + 0.17, 0.4),
      groundPoint(s, lat + 0.125, 0.55), groundPoint(s, lat - 0.125, 0.55),
    ], 'rgba(245,247,251,0.92)');
    // 顶部警示灯
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rr = clamp(sa.k * 0.55, 3, 26);
    const g = ctx.createRadialGradient(sa.x, sa.y, 0, sa.x, sa.y, rr);
    g.addColorStop(0, 'rgba(255,176,88,0.85)');
    g.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(sa.x, sa.y, rr, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawBarrier(b) {
    const s = b.s, latC = b.lat, halfW = 0.95, y0 = 0.42, y1 = 1.08;
    strokeSeg(groundPoint(s, latC - 0.8, 0.06), groundPoint(s, latC - 0.8, y0), 'rgba(176,188,206,0.85)', 2);
    strokeSeg(groundPoint(s, latC + 0.8, 0.06), groundPoint(s, latC + 0.8, y0), 'rgba(176,188,206,0.85)', 2);
    fillPoly([
      groundPoint(s, latC - halfW, y0), groundPoint(s, latC + halfW, y0),
      groundPoint(s, latC + halfW, y1), groundPoint(s, latC - halfW, y1),
    ], '#F97316');
    for (let i = 0; i < 4; i++) {
      const l0 = latC - halfW + (i * 2 + 0.45) * ((halfW * 2) / 8);
      fillPoly([
        groundPoint(s, l0, y0), groundPoint(s, l0 + 0.2, y0),
        groundPoint(s, l0 + 0.36, y1), groundPoint(s, l0 + 0.16, y1),
      ], 'rgba(248,250,252,0.9)');
    }
  }

  function drawSignal(sig) {
    const { s, side, state: lightState } = sig;
    const poleTop = groundPoint(s, side * 8.7, 5.0);
    const headPos = groundPoint(s, side * 5.7, 4.85);
    const sb = screenPos(groundPoint(s, side * 8.7, 0.12));
    const st = screenPos(poleTop), sh = screenPos(headPos);
    if (!sb || !st || !sh) return;
    const d = distToCam(poleTop);
    if (d > 250) return;
    ctx.strokeStyle = fogged([104, 122, 156], d, 20, 230);
    ctx.lineWidth = clamp(st.k * 0.09, 1, 3.5);
    ctx.beginPath();
    ctx.moveTo(sb.x, sb.y); ctx.lineTo(st.x, st.y); ctx.lineTo(sh.x, sh.y);
    ctx.stroke();

    const k = sh.k;
    const w = clamp(k * 0.42, 5, 46), h = clamp(k * 1.18, 14, 130);
    const x = sh.x - w / 2, y = sh.y - h / 2;
    ctx.fillStyle = 'rgba(10,14,24,0.95)';
    roundRectPath(x, y, w, h, Math.max(2, w * 0.25));
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,160,220,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const colors = { red: ['#3A1414', '#EF4444'], amber: ['#3A2A12', '#F59E0B'], green: ['#0F2E1B', '#22C55E'] };
    const rr = Math.max(1.6, w * 0.23);
    ['red', 'amber', 'green'].forEach((c, i) => {
      const cy = y + h * (0.2 + i * 0.3);
      const on = c === lightState;
      ctx.fillStyle = on ? colors[c][1] : colors[c][0];
      ctx.beginPath(); ctx.arc(sh.x, cy, rr, 0, TAU); ctx.fill();
      if (on) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(sh.x, cy, 0, sh.x, cy, rr * 4.5);
        g.addColorStop(0, c === 'red' ? 'rgba(239,68,68,0.6)' : 'rgba(34,197,94,0.6)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(sh.x, cy, rr * 4.5, 0, TAU); ctx.fill();
        ctx.restore();
      }
    });
  }

  function drawRoadProps(s0, s1) {
    // 锥桶（远→近）
    const list = cones.filter((c) => c.s >= s0 - 4 && c.s <= s1 + 4).sort((a, b) => b.s - a.s);
    if (barrier.s >= s0 - 4 && barrier.s <= s1 + 4) drawBarrier(barrier);
    for (const c of list) drawCone(c);
    // 信号灯（远→近）
    signals
      .filter((s) => s.s >= s0 - 6 && s.s <= s1 + 6)
      .sort((a, b) => b.s - a.s)
      .forEach(drawSignal);
  }

  // ---- 车灯与阴影 ----
  function drawHeadlights(P, T, R) {
    const front = 2.15;
    const beam = (lat, len, spread, alpha) => {
      const pts = [
        [P[0] + T[0] * front + R[0] * lat, 0.036, P[2] + T[2] * front + R[2] * lat],
        [P[0] + T[0] * (front + len) + R[0] * (lat + spread), 0.036, P[2] + T[2] * (front + len) + R[2] * (lat + spread)],
        [P[0] + T[0] * (front + len) + R[0] * (lat - spread * 0.55), 0.036, P[2] + T[2] * (front + len) + R[2] * (lat - spread * 0.55)],
        [P[0] + T[0] * front + R[0] * (lat - 0.14), 0.036, P[2] + T[2] * front + R[2] * (lat - 0.14)],
      ];
      fillPoly(pts, `rgba(150,205,255,${alpha})`);
    };
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    beam(0.62, 13, 2.3, 0.05);
    beam(-0.62, 13, 2.3, 0.05);
    beam(0.62, 5, 1.2, 0.055);
    beam(-0.62, 5, 1.2, 0.055);
    ctx.restore();
  }

  function drawCarShadow(P, T, R) {
    const L = 2.32, Wd = 1.08;
    fillPoly([
      [P[0] + T[0] * L + R[0] * Wd, 0.044, P[2] + T[2] * L + R[2] * Wd],
      [P[0] - T[0] * L + R[0] * Wd, 0.044, P[2] - T[2] * L + R[2] * Wd],
      [P[0] - T[0] * L - R[0] * Wd, 0.044, P[2] - T[2] * L - R[2] * Wd],
      [P[0] + T[0] * L - R[0] * Wd, 0.044, P[2] + T[2] * L - R[2] * Wd],
    ], 'rgba(2,4,10,0.58)');
  }

  // ---- 车辆（低模无人配送车） ----
  const CAR_FACE_DEFS = [
    { n: [1, 0, 0], v: [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]] },
    { n: [-1, 0, 0], v: [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]] },
    { n: [0, 1, 0], v: [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]] },
    { n: [0, 0, 1], v: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]] },
    { n: [0, 0, -1], v: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]] },
  ];
  const CAR_COMPONENTS = [
    // [cx, cy, cz, hx, hy, hz, rgb, emissive]
    [0, 0.86, 0.0, 0.92, 0.44, 2.12, [204, 215, 230], false],   // 下车身
    [0, 0.22, 0.0, 0.95, 0.11, 2.02, [20, 26, 40], false],      // 底盘裙边
    [0, 1.52, -0.5, 0.84, 0.35, 1.5, [15, 34, 56], false],      // 座舱玻璃（后窗几乎贴合车尾）
    [0, 1.91, -0.5, 0.8, 0.05, 1.43, [226, 234, 245], false],   // 车顶
    [0, 2.02, 0.72, 0.16, 0.035, 0.16, [22, 30, 44], false],    // 激光雷达底座
    [0, 2.11, 0.72, 0.125, 0.07, 0.125, [40, 180, 215], true],  // 激光雷达
    [0, 0.48, -2.14, 0.9, 0.11, 0.05, [26, 34, 50], false],     // 后保险杠
    [0, 1.08, -2.16, 0.8, 0.05, 0.03, [255, 138, 30], true],    // 贯穿尾灯
    [0.62, 0.96, 2.14, 0.2, 0.065, 0.03, [190, 232, 255], true], // 前灯 R
    [-0.62, 0.96, 2.14, 0.2, 0.065, 0.03, [190, 232, 255], true], // 前灯 L
    [0, 2.0, -1.42, 0.075, 0.045, 0.075, [255, 138, 30], true], // 车顶警示灯
    [0.935, 1.02, 0.0, 0.02, 0.035, 1.86, [255, 138, 30], false], // 侧腰线 R
    [-0.935, 1.02, 0.0, 0.02, 0.035, 1.86, [255, 138, 30], false], // 侧腰线 L
    // 四轮
    [0.86, 0.36, 1.32, 0.14, 0.36, 0.38, [14, 18, 28], false],
    [-0.86, 0.36, 1.32, 0.14, 0.36, 0.38, [14, 18, 28], false],
    [0.86, 0.36, -1.32, 0.14, 0.36, 0.38, [14, 18, 28], false],
    [-0.86, 0.36, -1.32, 0.14, 0.36, 0.38, [14, 18, 28], false],
  ];
  const LIGHT_LOCAL = (() => {
    const v = [-0.42, 0.8, 0.44];
    const l = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / l, v[1] / l, v[2] / l];
  })();

  function carFaceColor(rgb, n, emissive) {
    if (emissive) return `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
    const dot = n[0] * LIGHT_LOCAL[0] + n[1] * LIGHT_LOCAL[1] + n[2] * LIGHT_LOCAL[2];
    const f = Math.min(1.08, 0.74 + 0.34 * Math.max(0, dot) + 0.1 * Math.max(0, n[1]));
    return `rgb(${Math.min(255, Math.round(rgb[0] * f))},${Math.min(255, Math.round(rgb[1] * f))},${Math.min(255, Math.round(rgb[2] * f))})`;
  }

  function addGlow(worldPt, radiusM, rgbStr, alpha) {
    const sp = screenPos(worldPt);
    if (!sp) return;
    const r = Math.min(260, radiusM * sp.k);
    if (r < 1) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, r);
    g.addColorStop(0, `rgba(${rgbStr},${alpha})`);
    g.addColorStop(0.4, `rgba(${rgbStr},${(alpha * 0.35).toFixed(3)})`);
    g.addColorStop(1, `rgba(${rgbStr},0)`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(sp.x, sp.y, r, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawCar(pose, now) {
    const P = pose.pos;
    const T = [pose.tx, 0, pose.tz];
    const R = [pose.rx, 0, pose.rz];
    const wx = (lx, ly, lz) => [P[0] + R[0] * lx + T[0] * lz, ly, P[2] + R[2] * lx + T[2] * lz];

    // 收集所有面并做深度排序
    const faces = [];
    for (const comp of CAR_COMPONENTS) {
      const [cx0, cy0, cz0, hx, hy, hz, rgb, emissive] = comp;
      for (const fd of CAR_FACE_DEFS) {
        const corners = fd.v.map((v) => wx(cx0 + v[0] * hx, cy0 + v[1] * hy, cz0 + v[2] * hz));
        let depth = 0;
        for (const c of corners) depth += toCam(c)[2];
        faces.push({ corners, depth: depth / 4, color: carFaceColor(rgb, fd.n, emissive) });
      }
    }
    faces.sort((a, b) => b.depth - a.depth);
    for (const f of faces) fillPoly(f.corners, f.color);

    // 灯光辉光
    const vx = camP[0] - P[0], vz = camP[2] - P[2];
    const frontVis = vx * T[0] + vz * T[2] > 0.4;
    const rearVis = vx * -T[0] + vz * -T[2] > 0.4;
    if (rearVis) {
      addGlow(wx(0, 1.08, -2.22), 0.72, '255,132,34', 0.35);
      addGlow(wx(0.58, 1.08, -2.22), 0.42, '255,80,40', 0.42);
      addGlow(wx(-0.58, 1.08, -2.22), 0.42, '255,80,40', 0.42);
    }
    if (frontVis) {
      addGlow(wx(0.62, 0.96, 2.22), 0.62, '170,220,255', 0.5);
      addGlow(wx(-0.62, 0.96, 2.22), 0.62, '170,220,255', 0.5);
    }

    // 激光雷达扫描环
    const lidarTop = wx(0, 2.2, 0.72);
    const sp = screenPos(lidarTop);
    if (sp && sp.k > 6) {
      const rr = Math.min(38, sp.k * 0.24);
      ctx.strokeStyle = 'rgba(34,211,238,0.62)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y, rr, rr * 0.5, 0, 0, TAU);
      ctx.stroke();
      const a = now * 3.4;
      strokeSeg(wx(0, 2.15, 0.72), wx(Math.cos(a) * 0.5, 2.15, 0.72 + Math.sin(a) * 0.5), 'rgba(34,211,238,0.62)', 1.2);
    }
  }

  // ---- 画布上的 HTML 标注 ----
  function updateOverlays(pose) {
    const P = pose.pos;
    const tagPos = screenPos([P[0], 2.85, P[2]]);
    if (tagPos && tagPos.z > 1 && tagPos.y > 56 && tagPos.y < H - 150) {
      carTagEl.style.display = 'flex';
      carTagEl.style.transform = `translate3d(${tagPos.x.toFixed(1)}px, ${tagPos.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
    } else {
      carTagEl.style.display = 'none';
    }

    if (state.layers.events) {
      for (let i = 0; i < EVENTS.length; i++) {
        const e = EVENTS[i];
        const el = pinEls[i];
        const base = groundPoint(e.s, e.lat, 0.15);
        const topPt = groundPoint(e.s, e.lat, 4.3);
        const sb = screenPos(base), st = screenPos(topPt);
        if (!sb || !st || st.z > 270 || sb.x < -60 || sb.x > W + 60 || sb.y < 70 || sb.y > H - 110) {
          el.style.display = 'none';
          continue;
        }
        el.style.display = 'block';
        const stem = clamp(sb.y - st.y, 10, 150);
        el.style.setProperty('--stem', `${stem.toFixed(0)}px`);
        el.style.transform = `translate3d(${sb.x.toFixed(1)}px, ${sb.y.toFixed(1)}px, 0)`;
        el.classList.toggle('is-far', st.z > 155);
      }
    }

    const viewHeading = (Math.atan2(fwd[0], -fwd[2]) * 180) / Math.PI;
    compassDial.style.transform = `rotate(${(-viewHeading).toFixed(1)}deg)`;
  }

  // ============================================================
  // 11. 主渲染
  // ============================================================
  function render(now) {
    if (!W || !H) return;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#0B1221';
    ctx.fillRect(0, 0, W, H);

    const t = state.t;
    const sCar = sAtTime(t);
    const pose = vehiclePose(sCar);
    const P = pose.pos;
    const T = [pose.tx, 0, pose.tz];
    const R = [pose.rx, 0, pose.rz];

    setupProjection(cam.pos, cam.target, cam.fov);
    drawSky();

    const mode = state.camMode;
    const lookBack = mode === 'free' ? 245 : mode === 'side' ? 150 : 26;
    const lookFwd = mode === 'free' ? 110 : mode === 'side' ? 200 : 470;
    const sNear = Math.max(S_MIN, sCar - lookBack);
    const sFar = Math.min(S_MAX, sCar + lookFwd);
    viewS0 = sNear;
    viewS1 = sFar;

    drawRoad(sNear, sFar);
    if (state.layers.grid) drawGrid(sNear, sFar);
    if (state.layers.buildings) drawLightPools(sNear, sFar);
    if (state.layers.lanes) drawMarkings(sNear, sFar);
    if (state.layers.perception) drawPerception(P, T, R);
    if (state.layers.buildings) {
      drawBuildings();
      drawBeacons(now);
      drawTrees();
      drawLamps();
    }
    if (state.layers.trajectory) drawTrajectory(sCar);
    drawRoadProps(sNear, sFar);
    drawHeadlights(P, T, R);
    drawCarShadow(P, T, R);
    drawCar(pose, now);
    updateOverlays(pose);
  }

  // ============================================================
  // 12. 循环
  // ============================================================
  let lastTs = 0;
  let fpsAcc = 0, fpsFrames = 0;
  let telemetryAcc = 0;

  function loop(ts) {
    if (!lastTs) lastTs = ts;
    const dtRaw = (ts - lastTs) / 1000;
    lastTs = ts;
    const dt = clamp(dtRaw, 0, 0.05);

    if (state.playing && !dragging) {
      state.t += dt * state.rate;
      if (state.t >= DURATION) {
        state.t = DURATION;
        state.playing = false;
        state.ended = true;
        syncTransport();
        updateTelemetry();
      }
      updatePlayheadUI();
      telemetryAcc += dt;
      if (telemetryAcc >= 0.08) {
        telemetryAcc = 0;
        updateTelemetry();
      }
    }

    updateCamera(dt);
    render(ts / 1000);

    fpsFrames++;
    fpsAcc += Math.min(dtRaw, 0.25);
    if (fpsAcc >= 0.5) {
      hudFps.textContent = `${Math.round(fpsFrames / fpsAcc)} fps`;
      fpsAcc = 0;
      fpsFrames = 0;
    }
    requestAnimationFrame(loop);
  }

  // ============================================================
  // 13. 交互事件
  // ============================================================
  let orbitDrag = null;
  let toastTimer = null;

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  function downloadBlob(blob, filename) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }

  function timeFromPointer(e) {
    const r = tlRail.getBoundingClientRect();
    return clamp((e.clientX - r.left) / r.width, 0, 1) * DURATION;
  }

  function bindEvents() {
    // —— 播放 / 倍速 / 跳转 ——
    playBtnEl.addEventListener('click', togglePlay);
    rateBtns.forEach((b) => b.addEventListener('click', () => setRate(Number(b.dataset.rate))));

    // —— 时间轴拖动 ——
    tlTrack.addEventListener('pointerdown', (e) => {
      if (e.target.closest && e.target.closest('.tl-ev')) return;
      if (e.button !== undefined && e.button !== 0) return;
      dragging = true;
      tlTrack.classList.add('scrubbing');
      try { tlTrack.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      seek(timeFromPointer(e));
      e.preventDefault();
    });
    tlTrack.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      seek(timeFromPointer(e));
    });
    const endScrub = (e) => {
      if (!dragging) return;
      dragging = false;
      tlTrack.classList.remove('scrubbing');
      try { tlTrack.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    };
    tlTrack.addEventListener('pointerup', endScrub);
    tlTrack.addEventListener('pointercancel', endScrub);

    tlTrack.addEventListener('keydown', (e) => {
      if (e.code === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); seek(state.t - (e.shiftKey ? 15 : 2)); }
      else if (e.code === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); seek(state.t + (e.shiftKey ? 15 : 2)); }
      else if (e.code === 'Home') { e.preventDefault(); e.stopPropagation(); seek(0); }
      else if (e.code === 'End') { e.preventDefault(); e.stopPropagation(); seek(DURATION); }
      else if (e.code === 'PageUp') { e.preventDefault(); e.stopPropagation(); seek(state.t + 15); }
      else if (e.code === 'PageDown') { e.preventDefault(); e.stopPropagation(); seek(state.t - 15); }
      else if (e.code === 'Space') { e.preventDefault(); e.stopPropagation(); togglePlay(); }
    });

    // —— 全局快捷键 ——
    window.addEventListener('keydown', (e) => {
      const tgt = e.target;
      const tag = (tgt && tgt.tagName ? tgt.tagName : '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || (tgt && tgt.isContentEditable)) return;
      if (e.code === 'Space') {
        if (tag === 'button' || tag === 'a') return;
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'ArrowLeft' && tgt !== tlTrack) {
        e.preventDefault();
        seek(state.t - (e.shiftKey ? 15 : 5));
      } else if (e.code === 'ArrowRight' && tgt !== tlTrack) {
        e.preventDefault();
        seek(state.t + (e.shiftKey ? 15 : 5));
      } else if (e.code === 'Home' && tgt !== tlTrack) {
        e.preventDefault();
        seek(0);
      } else if (e.code === 'End' && tgt !== tlTrack) {
        e.preventDefault();
        seek(DURATION);
      }
    });

    // —— 视角切换 ——
    camBtns.forEach((b) => b.addEventListener('click', () => setCamMode(b.dataset.cam)));

    // —— 图层开关 ——
    layerBtns.forEach((b) => b.addEventListener('click', () => toggleLayer(b)));

    // —— 视图工具 ——
    $('#zoomIn').addEventListener('click', () => zoomBy(0.88));
    $('#zoomOut').addEventListener('click', () => zoomBy(1 / 0.88));
    $('#resetView').addEventListener('click', resetView);
    $('#shotBtn').addEventListener('click', () => {
      if (canvas.toBlob) {
        canvas.toBlob((blob) => {
          if (!blob) { toast('当前环境不支持导出画面'); return; }
          downloadBlob(blob, `UGV-014_T-2048_${fmtClock(START_CLOCK + state.t).replace(/:/g, '')}.png`);
          toast('已导出当前视角 PNG');
        }, 'image/png');
      } else {
        toast('当前环境不支持导出画面');
      }
    });
    $('#fsBtn').addEventListener('click', () => {
      if (document.fullscreenElement) {
        document.exitFullscreen && document.exitFullscreen();
      } else if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => toast('当前环境不支持全屏'));
      } else {
        toast('当前环境不支持全屏');
      }
    });

    // —— 自由视角拖拽 ——
    canvas.addEventListener('pointerdown', (e) => {
      if (state.camMode !== 'free') return;
      orbitDrag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      canvas.style.cursor = 'grabbing';
      e.preventDefault();
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!orbitDrag || e.pointerId !== orbitDrag.id) return;
      const dx = e.clientX - orbitDrag.x, dy = e.clientY - orbitDrag.y;
      orbitDrag.x = e.clientX;
      orbitDrag.y = e.clientY;
      state.orbit.yaw -= dx * 0.006;
      state.orbit.pitch = clamp(state.orbit.pitch + dy * 0.004, 0.06, 1.05);
    });
    const endOrbit = (e) => {
      if (!orbitDrag || e.pointerId !== orbitDrag.id) return;
      orbitDrag = null;
      canvas.style.cursor = state.camMode === 'free' ? 'grab' : 'default';
    };
    canvas.addEventListener('pointerup', endOrbit);
    canvas.addEventListener('pointercancel', endOrbit);

    // —— 滚轮缩放 ——
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      zoomBy(e.deltaY > 0 ? 1.09 : 1 / 1.09);
    }, { passive: false });

    // —— 导出摘要 ——
    $('#exportBtn').addEventListener('click', () => {
      const summary = {
        task: 'T-2048',
        vehicle: 'UGV-014',
        route: '园区环线 A → B',
        date: '2026-09-16',
        durationSec: DURATION,
        routeLengthM: ROUTE_LEN,
        currentTimeSec: Number(state.t.toFixed(1)),
        events: EVENTS.map((e) => ({ time: fmtClock(START_CLOCK + e.t), title: e.title, desc: e.desc })),
      };
      downloadBlob(new Blob([JSON.stringify(summary, null, 2)], { type: 'application/json' }), 'UGV-014_T-2048_summary.json');
      toast('已导出回放摘要 JSON');
    });

    // —— 移动端抽屉 ——
    $('#toggleLeft').addEventListener('click', () => {
      const on = leftPanel.classList.toggle('open');
      rightPanel.classList.remove('open');
      $('#toggleLeft').setAttribute('aria-expanded', String(on));
    });
    $('#toggleRight').addEventListener('click', () => {
      const on = rightPanel.classList.toggle('open');
      leftPanel.classList.remove('open');
      $('#toggleRight').setAttribute('aria-expanded', String(on));
    });

    window.addEventListener('resize', resizeCanvas);
    if ('ResizeObserver' in window) new ResizeObserver(resizeCanvas).observe(canvas);
  }

  // ============================================================
  // 14. 启动
  // ============================================================
  function init() {
    buildPins();
    buildEventList();
    buildTimeline();
    buildChart();
    resizeCanvas();
    bindEvents();

    // 初始状态（支持 ?t=66&cam=top&paused=1 方便截图与走查）
    const qT = parseFloat(params.get('t'));
    if (Number.isFinite(qT)) state.t = clamp(qT, 0, DURATION);
    const qCam = params.get('cam');
    if (qCam && CAM_LABELS[qCam]) state.camMode = qCam;
    const qPaused = params.get('paused');
    if (qPaused === '1' || REDUCE_MOTION) state.playing = false;
    else if (qPaused === '0') state.playing = true;
    else state.playing = !REDUCE_MOTION;
    if (state.playing && state.t >= DURATION - 0.01) state.t = 0;

    totalTimeEl.textContent = fmtClock(START_CLOCK + DURATION);
    setCamMode(state.camMode);
    setRate(1);
    updateAllUI();
    updateCamera(0, true);

    requestAnimationFrame(loop);
  }

  init();
})();
