// 游戏状态、日程、店铺活动、协助人剧情
export const STATS = { know: '知识', guts: '胆量', dex: '灵巧', kind: '温柔', charm: '魅力' };
const LV = [0, 5, 12, 22, 35];
export const PERIODS = ['上午', '下午', '傍晚', '夜晚'];
const WD = ['日', '一', '二', '三', '四', '五', '六'];
export const ITEMS = { onigiri: '饭团', coffee: '罐装咖啡', figure: '限定手办', omamori: '御守', sweets: '人形烧', medicine: '感冒药', flower: '花束', cd: '爵士唱片', book: '文库本' };

export const DISTRICTS = {
  shibuya: { zh: '涩谷', ja: '渋谷', en: 'SHIBUYA', spawn: [8, 44], fare: 0, desc: '全向十字路口与忠犬八公',
    chat: ['今天的十字路口人也太多了吧……', '在八公像前等人，结果找不到人。', '听说中央街新开了一家可丽饼店。', '109 的打折季要开始了！', '好想去看电影啊。', '期末考试完全没复习……', '那个戴眼镜的学生，包里是不是有只猫？', '宫下公园晚上的夜景不错哦。'] },
  shinjuku: { zh: '新宿', ja: '新宿', en: 'SHINJUKU', spawn: [-120, 20], fare: 170, desc: '不夜城歌舞伎町与东口商圈',
    chat: ['歌舞伎町的霓虹灯晃得眼睛疼。', '新宿站我已经迷路第三次了。', '那边的占卜师据说很准。', '末班电车是几点来着？', '今晚去黄金街喝一杯吧。', '哥斯拉头像在哪边？', '伊势丹地下的便当超好吃。', '东口的大屏幕猫好可爱。'] },
  akihabara: { zh: '秋叶原', ja: '秋葉原', en: 'AKIHABARA', spawn: [150, 110], fare: 200, desc: '电器街与御宅圣地',
    chat: ['新番的手办已经开订了！', '扭蛋又抽到重复的……', '女仆咖啡厅的传单拿了五张。', '这台中古主机才三千日元？', '无线电会馆的十楼去过吗？', '今天中央大道是步行者天国。', '显卡又涨价了。', '街机厅的音游大佬太强了。'] },
  asakusa: { zh: '浅草', ja: '浅草', en: 'ASAKUSA', spawn: [-10, 170], fare: 220, desc: '雷门、仲见世与浅草寺',
    chat: ['雷门的大灯笼好壮观！', '仲见世的人形烧刚出炉。', '我抽到了凶签……', '穿和服散步真不错。', '从这里能看到晴空塔呢。', '浅草寺的香火好旺。', '坐一次人力车要多少钱？', '炸肉饼排了好长的队。'] },
};

export const CONFIDANTS = [
  { id: 'kanade', name: '奏', title: '街头音乐人', district: 'shibuya', at: [14, 52], look: { top: 0x6a3fa0, bottom: 0x22232b, hair: 0xc9a26b, long: true, accent: 0xffd84a }, arcana: '星',
    ranks: [
      { lines: ['……啊，你停下来听了？谢谢。', '我叫奏，每天在八公前唱歌。虽然没什么人听就是了。', '你要是常来涩谷，就再来听听吧。'], reward: { charm: 1 } },
      { req: { stat: ['charm', 2] }, hint: '需要 魅力 Lv2', lines: ['你今天看起来很有精神呢，连路人都在回头。', '其实我下周有个 Live House 的试音……有点害怕。', '有你这样的观众在，感觉能唱下去。'], reward: { guts: 2 } },
      { req: { item: 'coffee' }, hint: '带一罐 罐装咖啡 给她', lines: ['咖啡？给我的？……好暖。', '试音通过了！虽然只是暖场。', '下次，我想写一首关于这条街的歌。'], reward: { charm: 2 } },
      { req: { lm: ['shibuya', 6] }, hint: '在涩谷打卡 6 处地标', lines: ['你把涩谷逛了个遍啊，比我这个本地人还熟。', '新歌写好了，名字叫《Scramble》。', '第一个听众，必须是你。'], reward: { charm: 3, money: 5000 } },
    ] },
  { id: 'mizuki', name: '美月', title: '占卜师', district: 'shinjuku', at: [-60, -20], look: { top: 0x1f2a5a, bottom: 0x1b1b22, hair: 0x101018, long: true, accent: 0x9b59ff, hat: 0x2a1d4a }, arcana: '命运',
    ranks: [
      { lines: ['要占卜吗，年轻人？第一次免费。', '……有趣。你的命运线，连着整个东京。', '有空再来新宿找我。'], reward: { know: 1 } },
      { req: { stat: ['guts', 2] }, hint: '需要 胆量 Lv2', lines: ['敢在夜晚的新宿独自走动，胆子不小。', '占卜只是给人迈步的勇气，路还得自己走。', '你似乎早就明白这一点了。'], reward: { know: 2 } },
      { req: { flag: 'prayed' }, hint: '去寺社参拜一次（浅草寺等）', lines: ['你身上有香火的味道。去参拜过了吧。', '神明与牌，都只是镜子。', '镜子里映出的你，比上次更清晰了。'], reward: { kind: 2 } },
      { req: { stat: ['know', 3] }, hint: '需要 知识 Lv3', lines: ['你已经能自己读懂牌面了。', '最后一张牌——「世界」。旅程的终点，也是起点。', '去吧，这座城市在等你。'], reward: { guts: 3, money: 5000 } },
    ] },
  { id: 'toru', name: '阿彻', title: '游戏宅', district: 'akihabara', at: [120, 100], look: { top: 0x2e7d32, bottom: 0x3a4a6a, hair: 0x2a1d16, glasses: true, accent: 0xffffff }, arcana: '隐者',
    ranks: [
      { lines: ['……你、你也是来排限定版的？', '不是啊。那、那你要不要看看我的通关记录？', '秋叶原的事问我就对了。'], reward: { dex: 1 } },
      { req: { stat: ['dex', 2] }, hint: '需要 灵巧 Lv2', lines: ['你的手速……练过？', '来对战一局！……输了。完全输了。', '你、你是我认可的对手了。'], reward: { dex: 2 } },
      { req: { item: 'figure' }, hint: '带一个 限定手办 给他（模型/动漫店有售）', lines: ['这、这是！！限定版！！', '我排了三次都没买到……你是神吗。', '作为回礼，教你我的独门连招。'], reward: { dex: 2, know: 1 } },
      { req: { stat: ['dex', 3] }, hint: '需要 灵巧 Lv3', lines: ['我决定了，要去参加全国大赛。', '以前只敢躲在屏幕后面，是你把我拉出来的。', '等我拿了冠军，请你吃最贵的拉面！'], reward: { dex: 3, money: 5000 } },
    ] },
  { id: 'daigo', name: '大吾', title: '人力车夫', district: 'asakusa', at: [-4, 176], look: { top: 0x1b2a44, bottom: 0x111111, hair: 0x15151a, accent: 0xe60012, skin: 0xd9a47e, hat: 0x222222 }, arcana: '战车',
    ranks: [
      { lines: ['小哥，坐车吗？浅草一圈，包你满意！', '学生啊？那算了，陪我聊聊天也行。', '我叫大吾，拉车十年了。'], reward: { guts: 1 } },
      { req: { stat: ['kind', 2] }, hint: '需要 温柔 Lv2', lines: ['刚才看你给游客指路了，心肠不错。', '这行最重要的不是脚力，是待客之心。', '你要是想打工，随时来找我。'], reward: { kind: 2 } },
      { req: { item: 'onigiri' }, hint: '带一个 饭团 给他', lines: ['饭团！正好饿了，谢啦。', '我老爹也是车夫。他说，路是拉出来的。', '最近我在想，要不要带个徒弟。'], reward: { guts: 2 } },
      { req: { lmAll: 14 }, hint: '在东京累计打卡 14 处地标', lines: ['听说你把东京逛了个遍？了不起。', '这座城市啊，走得越多越喜欢。', '以后浅草的路，我免费拉你。'], reward: { kind: 3, money: 5000 } },
    ] },
];

const A = (l, o) => ({ l, ...o });
// 各类店铺的可选行动：cost 花费, time 消耗时段, st 属性, item 获得物品, earn 打工收入
export const ACTS = {
  conv: { intro: '欢迎光临——', opts: [A('买饭团', { cost: 150, item: 'onigiri' }), A('买罐装咖啡', { cost: 130, item: 'coffee' }), A('在这里打工', { earn: 3200, time: 1, st: { kind: 1 }, msg: '收银、补货、微笑服务……辛苦的一班结束了。' })] },
  vend: { intro: '自动贩卖机嗡嗡作响。', opts: [A('买罐装咖啡', { cost: 130, item: 'coffee' })] },
  cafe: { intro: '店里飘着咖啡的香气。', opts: [A('点杯咖啡自习', { cost: 500, time: 1, st: { know: 2 }, msg: '在咖啡香里，书上的内容格外好懂。' }), A('点份甜点发呆', { cost: 700, time: 1, st: { kind: 1, charm: 1 }, msg: '看着窗外的人流，心情平静了下来。' })] },
  eat: { intro: '请问几位？', opts: [A('吃一顿正餐', { cost: 1200, time: 1, st: { charm: 1, guts: 1 }, msg: '吃得很满足。' }), A('挑战特大份', { cost: 1800, time: 1, st: { guts: 3 }, msg: '……总算全吃完了。胃在抗议，但很有成就感。' })] },
  fast: { intro: '欢迎光临！请问要点什么？', opts: [A('大胃王汉堡挑战', { cost: 800, time: 1, st: { guts: 2 }, msg: '硬着头皮吃完了。' }), A('随便吃点', { cost: 500, st: { kind: 0 }, msg: '填饱了肚子。' })] },
  book: { intro: '安静的店内摆满了书。', opts: [A('买本文库本读一读', { cost: 800, time: 1, st: { know: 3 }, item: 'book', msg: '读完了一本书，长了见识。' })] },
  karaoke: { intro: '请问需要几小时的包厢？', opts: [A('一个人唱个痛快', { cost: 900, time: 1, st: { charm: 2, guts: 1 }, msg: '唱到嗓子都哑了，痛快！' })] },
  cinema: { intro: '今日上映中。', opts: [A('看一场电影', { cost: 1500, time: 1, rnd: 3, msg: '电影很精彩，深受触动。' })] },
  arcade: { intro: '游戏机的声音此起彼伏。', opts: [A('打街机练手速', { cost: 300, time: 1, st: { dex: 2 }, msg: '手指越来越灵活了。' }), A('抓娃娃', { cost: 500, st: { dex: 1 }, msg: '差一点点……不过摸到诀窍了。' })] },
  figure: { intro: '货架上琳琅满目。', opts: [A('买限定手办', { cost: 2500, item: 'figure' }), A('研究展示的模型', { time: 1, st: { dex: 2 }, msg: '仔细观察了涂装与结构，学到了。' })] },
  fashion: { intro: '欢迎光临～ 请随意看看。', opts: [A('置办一身行头', { cost: 3000, time: 1, st: { charm: 3 }, msg: '镜子里的自己焕然一新。' }), A('只是逛逛', { st: { charm: 0 }, msg: '逛了一圈，了解了最近的流行。' })] },
  gift: { intro: '这里有各种伴手礼。', opts: [A('买人形烧', { cost: 600, item: 'sweets' })] },
  sport: { intro: '来锻炼一下吗？', opts: [A('挥汗锻炼', { cost: 500, time: 1, st: { guts: 2 }, msg: '出了一身汗，身心都结实了。' })] },
  flower: { intro: '店里开满了鲜花。', opts: [A('在花店打工', { earn: 3000, time: 1, st: { kind: 2 }, msg: '为客人搭配了花束，被道谢了。' }), A('买一束花', { cost: 1000, item: 'flower' })] },
  med: { intro: '身体哪里不舒服吗？', opts: [A('买感冒药', { cost: 700, item: 'medicine' })] },
  bar: { intro: '……学生？', night: true, need: ['guts', 3], deny: '「这里不是高中生该来的地方。」（需要 胆量 Lv3）', opts: [A('点无酒精饮料听大人聊天', { cost: 1000, time: 1, st: { charm: 2, know: 1 }, msg: '听了许多大人世界的故事。' })] },
  bank: { intro: 'ATM 屏幕亮着。', opts: [A('查询余额', { msg: '余额和钱包里的一样多。' })] },
  relax: { intro: '欢迎，要放松一下吗？', opts: [A('按摩放松', { cost: 2000, time: 1, st: { kind: 1, guts: 1 }, msg: '全身的疲劳一扫而空。' })] },
  music: { intro: '店里放着爵士乐。', opts: [A('试听唱片', { time: 1, st: { charm: 1, dex: 1 }, msg: '沉浸在音乐里，节奏感变好了。' }), A('买爵士唱片', { cost: 1800, item: 'cd' })] },
  shrine: { intro: '庄严的气氛让人不由得挺直了背。', opts: [A('投币参拜', { cost: 100, flag: 'prayed', st: { kind: 1 }, msg: '双手合十，许了个愿。' }), A('抽签', { cost: 100, omikuji: true }), A('求御守', { cost: 800, item: 'omamori' })] },
  pachinko: { intro: '震耳欲聋的钢珠声。', deny: '「未成年人禁止入内。」', need: ['guts', 99], opts: [] },
  art: { intro: '', opts: [A('仔细欣赏', { st: { know: 0 }, msg: '驻足欣赏了一会儿。' })] },
  look: { intro: '', opts: [A('从外面看看', { msg: '看了看，没什么特别要办的事。' })] },
};

export class Game {
  constructor() { this.reset(); }
  reset() { this.s = { day: 0, period: 1, money: 6000, stats: { know: 0, guts: 0, dex: 0, kind: 0, charm: 0 }, items: {}, found: [], ranks: {}, flags: {}, district: 'shibuya', pos: null, steps: 0, music: true }; this.found = new Set(); }
  load() { try { const j = JSON.parse(localStorage.getItem('tokyo-stroll-save')); if (j && j.stats) { this.s = Object.assign(this.s, j); this.found = new Set(this.s.found); return true; } } catch (e) { } return false; }
  hasSave() { try { return !!localStorage.getItem('tokyo-stroll-save'); } catch (e) { return false; } }
  save() { this.s.found = [...this.found]; try { localStorage.setItem('tokyo-stroll-save', JSON.stringify(this.s)); } catch (e) { } }
  lv(k) { let l = 1; for (let i = 1; i < LV.length; i++) if (this.s.stats[k] >= LV[i]) l = i + 1; return l; }
  lvProgress(k) { const l = this.lv(k); if (l >= 5) return 1; return (this.s.stats[k] - LV[l - 1]) / (LV[l] - LV[l - 1]); }
  date() { const d = new Date(2016, 3, 9 + this.s.day); return { m: d.getMonth() + 1, d: d.getDate(), wd: WD[d.getDay()] }; }
  rank(id) { return this.s.ranks[id] || 0; }
  lmCount(d) { let n = 0; for (const f of this.found) if (!d || f.startsWith(d + ':')) n++; return n; }
  addStats(st) { const ups = []; for (const k in st) { if (!st[k]) continue; const b = this.lv(k); this.s.stats[k] += st[k]; ups.push({ k, n: st[k], up: this.lv(k) > b }); } return ups; }
  reqOk(r) {
    if (!r) return true;
    if (r.stat) return this.lv(r.stat[0]) >= r.stat[1];
    if (r.item) return (this.s.items[r.item] || 0) > 0;
    if (r.flag) return !!this.s.flags[r.flag];
    if (r.lm) return this.lmCount(r.lm[0]) >= r.lm[1];
    if (r.lmAll) return this.found.size >= r.lmAll;
    return true;
  }
  advance(n) { let newDay = false; for (let i = 0; i < n; i++) { this.s.period++; if (this.s.period > 3) { this.s.period = 0; this.s.day++; newDay = true; } } return newDay; }
}
