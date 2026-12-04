// 东京轨道交通（简化版线路图）：JR 山手线 / 中央・总武线，东京地铁 银座线 / 丸之内线 / 日比谷线 / 副都心线，都营浅草线
const S = {
  渋谷: [35.6580, 139.7016, 'Shibuya', 'shibuya'], 原宿: [35.6702, 139.7027, 'Harajuku', 'harajuku'], 代々木: [35.6830, 139.7020, 'Yoyogi'], 新宿: [35.6896, 139.7006, 'Shinjuku', 'shinjuku'],
  新大久保: [35.7013, 139.7000, 'Shin-Okubo'], 高田馬場: [35.7126, 139.7038, 'Takadanobaba'], 目白: [35.7212, 139.7066, 'Mejiro'], 池袋: [35.7295, 139.7109, 'Ikebukuro'],
  大塚: [35.7318, 139.7286, 'Otsuka'], 巣鴨: [35.7334, 139.7393, 'Sugamo'], 駒込: [35.7365, 139.7470, 'Komagome'], 田端: [35.7381, 139.7608, 'Tabata'],
  西日暮里: [35.7320, 139.7668, 'Nishi-Nippori'], 日暮里: [35.7278, 139.7710, 'Nippori'], 鶯谷: [35.7212, 139.7781, 'Uguisudani'], 上野: [35.7138, 139.7773, 'Ueno', 'ueno'],
  御徒町: [35.7075, 139.7746, 'Okachimachi'], 秋葉原: [35.6984, 139.7731, 'Akihabara', 'akihabara'], 神田: [35.6918, 139.7709, 'Kanda'], 東京: [35.6812, 139.7671, 'Tokyo'],
  有楽町: [35.6751, 139.7630, 'Yurakucho', 'ginza'], 新橋: [35.6663, 139.7583, 'Shimbashi'], 浜松町: [35.6555, 139.7570, 'Hamamatsucho'], 田町: [35.6457, 139.7476, 'Tamachi'],
  高輪ゲートウェイ: [35.6355, 139.7407, 'Takanawa Gateway'], 品川: [35.6285, 139.7388, 'Shinagawa'], 大崎: [35.6197, 139.7285, 'Osaki'], 五反田: [35.6262, 139.7236, 'Gotanda'],
  目黒: [35.6340, 139.7158, 'Meguro'], 恵比寿: [35.6467, 139.7101, 'Ebisu'],
  表参道: [35.6654, 139.7121, 'Omotesando'], 外苑前: [35.6705, 139.7178, 'Gaiemmae'], 青山一丁目: [35.6727, 139.7240, 'Aoyama-itchome'], 赤坂見附: [35.6770, 139.7370, 'Akasaka-mitsuke'],
  溜池山王: [35.6738, 139.7414, 'Tameike-sanno'], 虎ノ門: [35.6703, 139.7499, 'Toranomon'], 銀座: [35.6717, 139.7640, 'Ginza', 'ginza'], 京橋: [35.6767, 139.7701, 'Kyobashi'],
  日本橋: [35.6820, 139.7741, 'Nihombashi'], 三越前: [35.6853, 139.7731, 'Mitsukoshimae'], 末広町: [35.7027, 139.7718, 'Suehirocho', 'akihabara'], 上野広小路: [35.7075, 139.7729, 'Ueno-hirokoji'],
  稲荷町: [35.7113, 139.7826, 'Inaricho'], 田原町: [35.7097, 139.7906, 'Tawaramachi'], 浅草: [35.7106, 139.7976, 'Asakusa', 'asakusa'],
  新宿三丁目: [35.6909, 139.7054, 'Shinjuku-sanchome', 'shinjuku'], 新宿御苑前: [35.6886, 139.7106, 'Shinjuku-gyoemmae'], 四谷三丁目: [35.6880, 139.7203, 'Yotsuya-sanchome'], 四ツ谷: [35.6862, 139.7303, 'Yotsuya'],
  国会議事堂前: [35.6740, 139.7451, 'Kokkai-gijidomae'], 霞ケ関: [35.6734, 139.7509, 'Kasumigaseki'],
  広尾: [35.6516, 139.7222, 'Hiroo'], 六本木: [35.6628, 139.7314, 'Roppongi'], 神谷町: [35.6628, 139.7451, 'Kamiyacho'], 日比谷: [35.6750, 139.7598, 'Hibiya'], 東銀座: [35.6696, 139.7672, 'Higashi-ginza', 'ginza'],
  築地: [35.6680, 139.7723, 'Tsukiji'], 八丁堀: [35.6750, 139.7774, 'Hatchobori'], 茅場町: [35.6797, 139.7798, 'Kayabacho'], 人形町: [35.6862, 139.7823, 'Ningyocho'], 小伝馬町: [35.6909, 139.7782, 'Kodemmacho'], 仲御徒町: [35.7062, 139.7768, 'Naka-okachimachi'],
  明治神宮前: [35.6685, 139.7055, 'Meiji-jingumae', 'harajuku'], 北参道: [35.6783, 139.7051, 'Kita-sando'], 東新宿: [35.6979, 139.7075, 'Higashi-shinjuku'], 西早稲田: [35.7076, 139.7088, 'Nishi-waseda'], 雑司が谷: [35.7203, 139.7149, 'Zoshigaya'],
  千駄ケ谷: [35.6812, 139.7113, 'Sendagaya'], 信濃町: [35.6800, 139.7200, 'Shinanomachi'], 市ケ谷: [35.6915, 139.7357, 'Ichigaya'], 飯田橋: [35.7021, 139.7449, 'Iidabashi'], 水道橋: [35.7020, 139.7535, 'Suidobashi'], 御茶ノ水: [35.6996, 139.7651, 'Ochanomizu'],
  蔵前: [35.7037, 139.7909, 'Kuramae'], 浅草橋: [35.6974, 139.7859, 'Asakusabashi'], 東日本橋: [35.6922, 139.7848, 'Higashi-nihombashi'], 宝町: [35.6749, 139.7718, 'Takaracho'],
};
export const STATIONS = Object.fromEntries(Object.entries(S).map(([k, v]) => [k, { id: k, lat: v[0], lon: v[1], en: v[2], d: v[3] || null }]));
export const LINES = [
  { id: 'JY', zh: 'JR 山手线', ja: '山手線', col: '#80c241', op: 'JR', loop: true, st: '渋谷 原宿 代々木 新宿 新大久保 高田馬場 目白 池袋 大塚 巣鴨 駒込 田端 西日暮里 日暮里 鶯谷 上野 御徒町 秋葉原 神田 東京 有楽町 新橋 浜松町 田町 高輪ゲートウェイ 品川 大崎 五反田 目黒 恵比寿' },
  { id: 'JB', zh: 'JR 中央・总武线', ja: '中央・総武線', col: '#ffd400', op: 'JR', st: '新宿 代々木 千駄ケ谷 信濃町 四ツ谷 市ケ谷 飯田橋 水道橋 御茶ノ水 秋葉原 浅草橋' },
  { id: 'G', zh: '银座线', ja: '銀座線', col: '#ff9500', op: 'M', st: '渋谷 表参道 外苑前 青山一丁目 赤坂見附 溜池山王 虎ノ門 新橋 銀座 京橋 日本橋 三越前 神田 末広町 上野広小路 上野 稲荷町 田原町 浅草' },
  { id: 'M', zh: '丸之内线', ja: '丸ノ内線', col: '#f62e36', op: 'M', st: '新宿 新宿三丁目 新宿御苑前 四谷三丁目 四ツ谷 赤坂見附 国会議事堂前 霞ケ関 銀座 東京' },
  { id: 'H', zh: '日比谷线', ja: '日比谷線', col: '#9aa4ac', op: 'M', st: '恵比寿 広尾 六本木 神谷町 霞ケ関 日比谷 銀座 東銀座 築地 八丁堀 茅場町 人形町 小伝馬町 秋葉原 仲御徒町 上野' },
  { id: 'F', zh: '副都心线', ja: '副都心線', col: '#9c5e31', op: 'M', st: '渋谷 明治神宮前 北参道 新宿三丁目 東新宿 西早稲田 雑司が谷 池袋' },
  { id: 'A', zh: '都营浅草线', ja: '浅草線', col: '#e85298', op: 'T', st: '浅草 蔵前 浅草橋 東日本橋 人形町 日本橋 宝町 東銀座 新橋' },
];
for (const l of LINES) { l.st = l.st.split(' '); for (const s of l.st) (STATIONS[s].lines ||= []).push(l.id); }
const LBY = Object.fromEntries(LINES.map(l => [l.id, l]));
export const lineById = id => LBY[id];
const OPN = { JR: 'JR 东日本', M: '东京地铁', T: '都营地铁' };
const fareOf = (op, n) => op === 'JR' ? (n <= 3 ? 150 : n <= 7 ? 170 : n <= 12 ? 210 : 260) : op === 'M' ? (n <= 4 ? 180 : n <= 10 ? 210 : 260) : (n <= 4 ? 180 : n <= 9 ? 220 : 280);

// 以 (站, 线) 为节点的最短时间路线：每站 2 分钟，换乘 5 分钟
export function route(from, to) {
  if (from === to) return null;
  const dist = new Map(), prev = new Map(), Q = [];
  for (const l of STATIONS[from].lines) { const k = from + '|' + l; dist.set(k, 0); Q.push([0, from, l]); }
  while (Q.length) {
    Q.sort((a, b) => a[0] - b[0]); const [d, s, l] = Q.shift(), key = s + '|' + l; if (d > dist.get(key)) continue;
    if (s === to) {
      const legs = []; let k = key;
      while (k) { const [ss, ll] = k.split('|'); const p = prev.get(k); if (!legs.length || legs[0].line !== ll) legs.unshift({ line: ll, st: [ss] }); else legs[0].st.unshift(ss); k = p; }
      for (let i = 1; i < legs.length; i++) if (legs[i].st[0] !== legs[i - 1].st.at(-1)) legs[i].st.unshift(legs[i - 1].st.at(-1));
      const clean = legs.filter(g => g.st.length > 1); let fare = 0, run = null;
      for (const g of clean) { const op = LBY[g.line].op, n = g.st.length - 1; if (run && run.op === op) run.n += n; else { if (run) fare += fareOf(run.op, run.n); run = { op, n }; } }
      if (run) fare += fareOf(run.op, run.n);
      return { legs: clean, min: Math.round(d), fare, stops: clean.reduce((a, g) => a + g.st.length - 1, 0) };
    }
    const L = LBY[l], i = L.st.indexOf(s), nb = [];
    if (i > 0) nb.push(L.st[i - 1]); else if (L.loop) nb.push(L.st.at(-1));
    if (i < L.st.length - 1) nb.push(L.st[i + 1]); else if (L.loop) nb.push(L.st[0]);
    const step = (ns, nl, c) => { const k = ns + '|' + nl, nd = d + c; if (nd < (dist.get(k) ?? 1e9)) { dist.set(k, nd); prev.set(k, key); Q.push([nd, ns, nl]); } };
    for (const n of nb) step(n, l, 2.2);
    for (const ol of STATIONS[s].lines) if (ol !== l) step(s, ol, 5);
  }
  return null;
}
// 由车站 POI 名称推断站名（取最长匹配）
export function stationFor(name, district) {
  let best = null;
  for (const s of Object.values(STATIONS)) if (s.d === district && name && name.includes(s.id) && (!best || s.id.length > best.id.length)) best = s;
  return best || Object.values(STATIONS).find(s => s.d === district);
}
export const opName = op => OPN[op];

const $ = id => document.getElementById(id);
const PROJ = { lon0: 139.693, lat0: 35.7425, kx: 90.4, kz: 111 };
// P5 风格线路图选站
export class TransitUI {
  constructor(ui, sfx) { this.ui = ui; this.sfx = sfx; }
  open(cur, game, districts) {
    return new Promise(res => {
      const ui = this.ui, root = $('transit'), cv = $('tr-map'), list = $('tr-list'), info = $('tr-info');
      ui.modal++; ui.show('transit', true); this.sfx.swish?.();
      const W = cv.width = 1000, H = cv.height = 1080, g = cv.getContext('2d');
      const sc = Math.min(W / (0.112 * PROJ.kx), H / (0.125 * PROJ.kz)) * 0.98;
      const P = s => [24 + (s.lon - PROJ.lon0) * PROJ.kx * sc, 20 + (PROJ.lat0 - s.lat) * PROJ.kz * sc];
      const dests = Object.values(STATIONS).filter(s => s.d && s.id !== cur.id).map(s => ({ s, r: route(cur.id, s.id) })).filter(o => o.r);
      dests.sort((a, b) => (a.s.d === cur.d) - (b.s.d === cur.d) || a.r.min - b.r.min);
      const disc = game.s.suica ? 0.9 : 1, price = r => Math.round(r.fare * disc / 10) * 10;
      const extra = []; if (!game.s.suica) extra.push({ l: '购买 Suica 卡', sub: '¥500 · 此后车费 9 折', k: 'suica', off: game.s.money < 500 }); extra.push({ l: '回家休息', sub: '直接到次日上午', k: 'home' }, { l: '离开', k: 'exit' });
      const all = [...dests.map(o => ({ l: `${o.s.id}`, sub: `${districts[o.s.d].zh}${o.s.d === cur.d ? '（同区）' : ''} · ${o.r.min} 分 · ¥${price(o.r)}`, o, off: game.s.money < price(o.r) })), ...extra];
      let sel = 0;
      const draw = () => {
        g.clearRect(0, 0, W, H); g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, W, H);
        g.strokeStyle = 'rgba(0,0,0,.06)'; g.lineWidth = 1; for (let x = 0; x < W; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y < H; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
        const o = all[sel] && all[sel].o, hl = new Set(); if (o) for (const lg of o.r.legs) for (let i = 0; i < lg.st.length - 1; i++) hl.add(lg.line + lg.st[i] + lg.st[i + 1]);
        g.lineCap = g.lineJoin = 'round';
        LINES.forEach((L, li) => {
          const off = (li - 3) * 2.6, pts = L.st.map(s => P(STATIONS[s])); if (L.loop) pts.push(pts[0]);
          for (const pass of [0, 1]) for (let i = 0; i < pts.length - 1; i++) {
            const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * off, ny = dx / l * off;
            const sa = L.st[i], sb = L.st[(i + 1) % L.st.length], on = hl.has(L.id + sa + sb) || hl.has(L.id + sb + sa);
            if (pass === 0) { g.strokeStyle = '#111'; g.lineWidth = on ? 13 : 8; } else { g.strokeStyle = o && !on ? L.col + '66' : L.col; g.lineWidth = on ? 9 : 5; }
            g.beginPath(); g.moveTo(a[0] + nx, a[1] + ny); g.lineTo(b[0] + nx, b[1] + ny); g.stroke();
          }
        });
        g.textBaseline = 'middle';
        for (const s of Object.values(STATIONS)) {
          const [x, y] = P(s), big = !!s.d, me = s.id === cur.id, dst = o && o.s === s, tr = s.lines.length > 1;
          g.beginPath(); g.arc(x, y, big ? 8 : tr ? 5.5 : 3.6, 0, 7); g.fillStyle = me ? '#e60012' : dst ? '#ffd84a' : '#fff'; g.fill(); g.lineWidth = big ? 3.5 : 2; g.strokeStyle = '#000'; g.stroke();
          if (big || tr) {
            g.font = `900 ${big ? 19 : 12}px "Hiragino Sans","Noto Sans CJK JP","Noto Sans CJK SC","Microsoft YaHei",sans-serif`;
            const tw = g.measureText(s.id).width, tx = x + 11, ty = y - (big ? 15 : 9);
            if (big) { g.save(); g.translate(tx, ty); g.transform(1, 0, -0.2, 1, 0, 0); g.fillStyle = me ? '#e60012' : dst ? '#ffd84a' : '#000'; g.fillRect(-4, -13, tw + 12, 26); g.restore(); g.fillStyle = dst ? '#000' : '#fff'; g.fillText(s.id, tx + 2, ty); }
            else { g.fillStyle = '#333'; g.fillText(s.id, tx, ty); }
          }
        }
        g.fillStyle = '#e60012'; g.font = '900 13px sans-serif'; g.fillText('▲ 当前位置', P(cur)[0] - 30, P(cur)[1] + 22);
        // 图例
        LINES.forEach((L, i) => { const y = H - 26 - i * 24; g.fillStyle = L.col; g.fillRect(W - 220, y - 6, 34, 12); g.strokeStyle = '#000'; g.lineWidth = 2; g.strokeRect(W - 220, y - 6, 34, 12); g.fillStyle = '#111'; g.font = '700 15px sans-serif'; g.fillText(L.zh, W - 178, y); });
        if (o) {
          info.innerHTML = `<b>${cur.id} → ${o.s.id}</b><small>${o.r.min} 分钟 · ${o.r.stops} 站 · ¥${price(o.r)}${disc < 1 ? '（Suica 9 折）' : ''}</small>` + o.r.legs.map((lg, i) => `<div class="leg"><i style="background:${LBY[lg.line].col}">${lg.line}</i>${LBY[lg.line].zh}　${lg.st[0]} → ${lg.st.at(-1)}<em>${lg.st.length - 1} 站${i ? ' · 换乘' : ''}</em></div>`).join('');
        } else info.innerHTML = `<b>${cur.id}駅</b><small>${cur.lines.map(l => LBY[l].zh).join(' / ')}</small>`;
      };
      list.innerHTML = '';
      const els = all.map((o, k) => {
        const d = document.createElement('div'); d.className = 'mi' + (o.off ? ' off' : ''); d.style.setProperty('--i', Math.min(k, 12));
        d.innerHTML = `<span><i>${k < 9 ? k + 1 : '·'}</i>${o.l}</span>` + (o.sub ? `<small>${o.sub}</small>` : '');
        d.addEventListener('click', e => { e.stopPropagation(); sel = k; paint(); pick(); }); d.addEventListener('mouseenter', () => { sel = k; paint(); });
        list.appendChild(d); return d;
      });
      cv.onclick = e => {
        const r = cv.getBoundingClientRect(), mx = (e.clientX - r.left) / r.width * W, my = (e.clientY - r.top) / r.height * H;
        let best = -1, bd = 22; all.forEach((o, k) => { if (!o.o) return; const [x, y] = P(o.o.s), d = Math.hypot(x - mx, y - my); if (d < bd) { bd = d; best = k; } });
        if (best >= 0) { if (best === sel) pick(); else { sel = best; paint(); this.sfx.blip(); } }
      };
      const paint = () => { els.forEach((e, k) => e.classList.toggle('sel', k === sel)); els[sel]?.scrollIntoView({ block: 'nearest' }); draw(); };
      const done = v => { ui._menu = null; ui.show('transit', false, 250); ui.modal--; this.sfx.click(); res(v); };
      const pick = () => { const o = all[sel]; if (o.off) { this.sfx.deny(); return; } if (o.o) done({ to: o.o.s, r: o.o.r, fare: price(o.o.r) }); else done(o.k === 'exit' ? null : { k: o.k }); };
      ui._menu = code => {
        if (code === 'ArrowDown' || code === 'KeyS') { sel = (sel + 1) % all.length; paint(); this.sfx.blip(); }
        else if (code === 'ArrowUp' || code === 'KeyW') { sel = (sel + all.length - 1) % all.length; paint(); this.sfx.blip(); }
        else if (code === 'Enter' || code === 'KeyE' || code === 'Space') pick();
        else if (code === 'Escape' || code === 'Tab') done(null);
        else if (/^Digit[1-9]$/.test(code)) { const k = +code.slice(5) - 1; if (all[k]) { sel = k; pick(); } }
      };
      $('tr-title').innerHTML = `<b>${cur.id}駅</b><small>${cur.en} Station · 选择目的地</small>`;
      paint();
    });
  }
  // 乘车过场：车门上方的 LCD 显示
  ride(cur, r, sfx) {
    return new Promise(res => {
      const ui = this.ui, lcd = $('ride'); ui.modal++; ui.show('ride', true);
      const seq = []; r.legs.forEach((lg, li) => lg.st.forEach((s, i) => { if (i || !li) seq.push({ s, line: lg.line, xfer: li > 0 && i === 0 }); }));
      let k = 0, skip = false; const per = Math.max(0.35, Math.min(1.1, 7 / seq.length));
      const show = () => {
        const it = seq[k], L = LBY[it.line], nx = seq[Math.min(k + 1, seq.length - 1)], last = k === seq.length - 1;
        $('rd-line').style.background = L.col; $('rd-line').textContent = `${L.ja}  ${L.zh}`;
        $('rd-next').innerHTML = last ? `<small>まもなく · 终点</small>${it.s}<em>${STATIONS[it.s].en}</em>` : `<small>${k === 0 ? '本次列车开往' : '次は · 下一站'}</small>${nx.s}<em>${STATIONS[nx.s].en}</em>`;
        const lg = r.legs.find(g => g.line === it.line && g.st.includes(it.s)) || r.legs[0];
        $('rd-dots').innerHTML = lg.st.map(s => `<span class="${s === it.s ? 'on' : lg.st.indexOf(s) < lg.st.indexOf(it.s) ? 'past' : ''}" style="--c:${L.col}"><b></b>${s}</span>`).join('');
        $('rd-xfer').textContent = nx && nx.xfer && !last ? `在 ${it.s} 换乘 ${LBY[nx.line].zh}` : '';
        const n = $('rd-next'); n.classList.remove('flip'); void n.offsetWidth; n.classList.add('flip');
      };
      sfx.melody?.(); show();
      const tick = () => { if (skip) return; k++; if (k >= seq.length) { fin(); return; } show(); if (seq[k].xfer) sfx.chime?.(); timer = setTimeout(tick, per * 1000 * (seq[k].xfer ? 1.8 : 1)); };
      let timer = setTimeout(tick, 1300);
      const fin = () => { clearTimeout(timer); skip = true; ui._adv = null; sfx.chime?.(); setTimeout(() => { ui.show('ride', false, 250); ui.modal--; res(); }, 450); };
      ui._adv = () => { if (!skip) fin(); };
    });
  }
}
