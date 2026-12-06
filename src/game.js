// 游戏状态、日程、店铺活动、协助人剧情
export const STATS = { know: '知识', guts: '胆量', dex: '灵巧', kind: '温柔', charm: '魅力' };
const LV = [0, 5, 12, 22, 35];
// 五维等级称号（Lv1–5）与被动效果
export const TITLES = { know: ['平凡', '有学识', '博学', '智者', '百科全书'], guts: ['腼腆', '有胆量', '坚强', '勇猛', '狮子之心'], dex: ['笨拙', '灵巧', '熟练', '能工巧匠', '神之手'], kind: ['冷淡', '和善', '体贴', '慈爱', '天使'], charm: ['普通', '有品位', '迷人', '有魅力', '万人迷'] };
export const PERKS = {
  know: l => `学习类活动知识 +${Math.floor((l - 1) / 2)} · 地标打卡奖励 ¥${(l - 1) * 100}`,
  guts: l => `二手收购价 +${(l - 1) * 10}%${l >= 3 ? ' · 可进入酒吧' : ''}`,
  dex: l => `打工收入 +${(l - 1) * 5}% · 抓娃娃成功率 +${(l - 1) * 7}%`,
  kind: l => `送礼好感 +${l >= 3 ? 1 : 0} · 协助人升级额外 ¥${(l - 1) * 300}`,
  charm: l => `购物折扣 ${(l - 1) * 3}%`,
};
export const STAT_DESC = { know: '读书、自习、看展', guts: '挑战、夜晚活动、大胃王', dex: '街机、手工、打工', kind: '帮忙、送礼、照顾花草', charm: '打扮、唱歌、美食' };
export const PERIODS = ['上午', '下午', '傍晚', '夜晚'];
const WD = ['日', '一', '二', '三', '四', '五', '六'];
export const ITEMS = { onigiri: '饭团', coffee: '罐装咖啡', figure: '限定手办', omamori: '御守', sweets: '人形烧', medicine: '感冒药', flower: '花束', cd: '爵士唱片', book: '文库本', crepe: '可丽饼', taiyaki: '鲷鱼烧',
  p_cat: '黑猫布偶', p_panda: '熊猫布偶', p_dog: '八公布偶', p_kaiju: '怪兽布偶', p_dango: '团子布偶' };
export const PLUSH = ['p_cat', 'p_panda', 'p_dog', 'p_kaiju', 'p_dango'];
// 服装：look 覆盖到主角模型；charm 为首次购入奖励
export const OUTFITS = {
  school: { zh: '秀尽学园制服', price: 0, charm: 0, look: {} },
  hoodie: { zh: '灰色连帽卫衣', price: 3800, charm: 1, look: { top: 0x8a8d93, bottom: 0x2a3a5a, accent: 0xffffff } },
  sport: { zh: '蓝色运动服', price: 4500, charm: 1, shop: 'sport', look: { top: 0x1e5bd8, bottom: 0x1e5bd8, accent: 0xffffff, shoe: 0xf2f2f2 } },
  harajuku: { zh: '原宿系彩色套装', price: 5800, charm: 2, district: 'harajuku', look: { top: 0xff8fc8, bottom: 0x6ad1e3, accent: 0xfff25a, hat: 0xfff25a } },
  street: { zh: '黄黑街头潮牌', price: 6800, charm: 2, look: { top: 0xf0c419, bottom: 0x111111, accent: 0x111111, hat: 0x111111 } },
  yukata: { zh: '藏青浴衣', price: 9800, charm: 3, district: 'asakusa', look: { top: 0x1d3b6e, bottom: 0x1d3b6e, accent: 0xd4a017, shoe: 0x8a5a34 } },
  suit: { zh: '炭灰西装', price: 12000, charm: 3, look: { top: 0x2b2f3a, bottom: 0x2b2f3a, accent: 0x8a1a2a } },
  baseball: { zh: '复古棒球夹克', price: 7800, charm: 2, shop: 'net', look: { top: 0x1d3b6e, bottom: 0x22232b, accent: 0xf2f2ee, hat: 0x1d3b6e } },
  pastel: { zh: '粉彩针织开衫', price: 5200, charm: 1, shop: 'net', look: { top: 0xf7c6d9, bottom: 0xe8e0d0, accent: 0xffffff } },
  phantom: { zh: '怪盗风长大衣', price: 25000, charm: 5, shop: 'dept', look: { top: 0x0c0c0e, bottom: 0x0c0c0e, accent: 0xe60012, shoe: 0x6a0a10 } },
};
// 网购：商品与家具（包裹送到家，拆开后生效）
export const NET_ITEMS = [['book', 700], ['cd', 1600], ['figure', 2800], ['p_cat', 1800], ['p_dog', 1800], ['p_panda', 1800], ['sweets', 650], ['medicine', 650]];
export const DECO = { plant: { zh: '观叶植物（龟背竹）', price: 2400, fx: '每天浇水 温柔↑' }, poster: { zh: '怪盗团海报', price: 1200, fx: '魅力↑', st: { charm: 1 } }, lamp: { zh: '间接照明落地灯', price: 4800, fx: '睡觉时 魅力↑' },
  sofa: { zh: '懒人沙发', price: 8800, fx: '沙发看书 · 睡觉时 温柔↑' }, aquarium: { zh: '热带鱼缸', price: 12000, fx: '看鱼 知识/温柔↑' }, console: { zh: '家用游戏机 + 电视', price: 29800, fx: '在家打游戏 灵巧/胆量↑' } };
// 扭蛋「东京名物」系列，w 为权重
export const GACHA = [
  ['八公', 10], ['雷门灯笼', 10], ['招财猫', 10], ['达摩', 10], ['山手线电车', 9], ['熊猫', 9], ['人形烧', 9], ['可丽饼', 8], ['和光钟楼', 6], ['怪兽头像', 5], ['东京塔', 3], ['晴空塔', 1.5],
];
export const CUISINE = { ramen: '拉面', sushi: '寿司', japanese: '和食', chinese: '中华料理', italian: '意大利菜', korean: '韩国料理', curry: '咖喱', yakiniku: '烤肉', udon: '乌冬面', soba: '荞麦面', burger: '汉堡', coffee_shop: '咖啡', tempura: '天妇罗',
  tonkatsu: '炸猪排', okonomiyaki: '大阪烧', takoyaki: '章鱼烧', yakitori: '烤鸡串', french: '法国菜', indian: '印度菜', thai: '泰国菜', pizza: '披萨', crepe: '可丽饼', donburi: '盖饭', beef_bowl: '牛丼', gyudon: '牛丼',
  sandwich: '三明治', chicken: '炸鸡', seafood: '海鲜', steak_house: '牛排', vietnamese: '越南菜', cake: '蛋糕', donut: '甜甜圈', ice_cream: '冰淇淋', noodle: '面食', dumpling: '饺子', bagel: '贝果', tea: '茶', fish: '鱼料理', monjayaki: '文字烧', unagi: '鳗鱼饭', kaiseki: '怀石料理', sukiyaki: '寿喜烧', shabu_shabu: '涮锅', izakaya: '居酒屋料理' };
// 协助人喜欢的礼物
export const LIKES = { kanade: ['cd', 'flower', 'coffee', 'crepe'], mizuki: ['omamori', 'flower', 'sweets', 'taiyaki'], toru: ['figure', 'p_kaiju', 'p_cat', 'coffee'], daigo: ['onigiri', 'sweets', 'p_dog', 'taiyaki'] };

export const DISTRICTS = {
  shibuya: { zh: '涩谷', ja: '渋谷', en: 'SHIBUYA', ll: [35.65950, 139.70055], spawn: [8, 44], fare: 0, desc: '全向十字路口与忠犬八公',
    chat: ['今天的十字路口人也太多了吧……', '在八公像前等人，结果找不到人。', '听说中央街新开了一家可丽饼店。', '109 的打折季要开始了！', '好想去看电影啊。', '期末考试完全没复习……', '那个戴眼镜的学生，包里是不是有只猫？', '宫下公园晚上的夜景不错哦。'] },
  shinjuku: { zh: '新宿', ja: '新宿', en: 'SHINJUKU', ll: [35.6925, 139.7025], spawn: [-120, 20], fare: 170, desc: '不夜城歌舞伎町与东口商圈',
    chat: ['歌舞伎町的霓虹灯晃得眼睛疼。', '新宿站我已经迷路第三次了。', '那边的占卜师据说很准。', '末班电车是几点来着？', '今晚去黄金街喝一杯吧。', '哥斯拉头像在哪边？', '伊势丹地下的便当超好吃。', '东口的大屏幕猫好可爱。'] },
  akihabara: { zh: '秋叶原', ja: '秋葉原', en: 'AKIHABARA', ll: [35.6995, 139.7715], spawn: [150, 110], fare: 200, desc: '电器街与御宅圣地',
    chat: ['新番的手办已经开订了！', '扭蛋又抽到重复的……', '女仆咖啡厅的传单拿了五张。', '这台中古主机才三千日元？', '无线电会馆的十楼去过吗？', '今天中央大道是步行者天国。', '显卡又涨价了。', '街机厅的音游大佬太强了。'] },
  asakusa: { zh: '浅草', ja: '浅草', en: 'ASAKUSA', ll: [35.7125, 139.7965], spawn: [-10, 170], fare: 220, desc: '雷门、仲见世与浅草寺',
    chat: ['雷门的大灯笼好壮观！', '仲见世的人形烧刚出炉。', '我抽到了凶签……', '穿和服散步真不错。', '从这里能看到晴空塔呢。', '浅草寺的香火好旺。', '坐一次人力车要多少钱？', '炸肉饼排了好长的队。'] },
  ueno: { zh: '上野', ja: '上野', en: 'UENO', ll: [35.7120, 139.7740], spawn: [170, 40], desc: '上野恩赐公园、不忍池与阿美横丁',
    chat: ['阿美横的海鲜好便宜！', '今天动物园的熊猫出来了吗？', '不忍池的莲花还没开呢。', '西乡隆盛的铜像比想象中矮。', '博物馆的特展排了一个小时。', '上野站的公园口好挤。', '买了一大袋巧克力，才一千日元。', '樱花季的时候这里全是人。'] },
  harajuku: { zh: '原宿', ja: '原宿', en: 'HARAJUKU', ll: [35.6700, 139.7050], spawn: [-195, -20], desc: '竹下通、表参道与明治神宫',
    chat: ['竹下通的可丽饼必须吃！', '这身打扮会不会太夸张了？', '明治神宫的大鸟居好壮观。', '表参道的榉树好漂亮。', '刚被星探搭讪了！……骗你的。', '彩虹棉花糖拍照超好看。', '原宿站的旧站舍好怀念。', '去 Laforet 逛逛吧。'] },
  ginza: { zh: '银座', ja: '銀座', en: 'GINZA', ll: [35.6715, 139.7650], spawn: [12, 30], desc: '和光钟楼、步行者天国与歌舞伎座',
    chat: ['和光的钟声响了。', '周末中央通是步行者天国哦。', '歌舞伎座的一幕见席好便宜。', '银座的寿司……一贯就要好几千。', '这条街连路灯都很高级。', '买了个包，这个月要吃土了。', 'GINZA SIX 的屋顶花园很安静。', '有乐町的高架下有好多居酒屋。'] },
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
  conv: { intro: '欢迎光临——', opts: [A('买饭团', { cost: 150, item: 'onigiri' }), A('买罐装咖啡', { cost: 130, item: 'coffee' }), A('买一张刮刮乐', { cost: 200, sp: 'lottery' }), A('值夜班（傍晚以后）', { need: ['guts', 2], night: true, earn: 4800, time: 1, st: { guts: 1, kind: 1 }, msg: '深夜的便利店来了各种各样的客人……总算熬到了交班。' }), A('在这里打工', { earn: 3200, time: 1, st: { kind: 1 }, msg: '收银、补货、微笑服务……辛苦的一班结束了。' })] },
  vend: { intro: '自动贩卖机嗡嗡作响。', opts: [A('买罐装咖啡', { cost: 130, item: 'coffee' })] },
  cafe: { intro: '店里飘着咖啡的香气。', meal: true, opts: [A('点杯咖啡自习', { cost: 500, time: 1, st: { know: 2 }, msg: '在咖啡香里，书上的内容格外好懂。' }), A('帮店长翻译英文菜单', { need: ['know', 3], earn: 5000, time: 1, st: { know: 2 }, msg: '把菜单翻译得又准又地道，店长连连道谢。' }), A('点份甜点发呆', { cost: 700, time: 1, st: { kind: 1, charm: 1 }, msg: '看着窗外的人流，心情平静了下来。' }), A('在这里打工（咖啡师）', { earn: 3000, time: 1, st: { dex: 1 }, msg: '拉花终于拉出了心形。' })] },
  eat: { intro: '请问几位？', meal: true, opts: [A('吃一顿正餐', { cost: 1200, time: 1, st: { charm: 1, guts: 1 }, msg: '吃得很满足。' }), A('激辛拉面挑战（成功免单还有奖金）', { need: ['guts', 2], earn: 2000, time: 1, st: { guts: 4 }, msg: '辣到失去知觉……但你吃完了！墙上贴上了你的照片。' }), A('挑战特大份', { cost: 1800, time: 1, st: { guts: 3 }, msg: '……总算全吃完了。胃在抗议，但很有成就感。' }), A('在后厨打工', { earn: 3800, time: 1, st: { guts: 1, kind: 1 }, msg: '洗了一整晚的碗，店长塞给你一份员工餐。' })] },
  fast: { intro: '欢迎光临！请问要点什么？', meal: true, opts: [A('大胃王汉堡挑战', { cost: 800, time: 1, st: { guts: 2 }, msg: '硬着头皮吃完了。' }), A('随便吃点', { cost: 500, st: { kind: 0 }, msg: '填饱了肚子。' })] },
  book: { intro: '安静的店内摆满了书。', opts: [A('啃一本专业书', { need: ['know', 2], cost: 2400, time: 1, st: { know: 5 }, msg: '艰深的内容在脑中慢慢串了起来。' }), A('买本文库本读一读', { cost: 800, time: 1, st: { know: 3 }, item: 'book', msg: '读完了一本书，长了见识。' })] },
  karaoke: { intro: '请问需要几小时的包厢？', opts: [A('在包厢开个人演唱会', { need: ['charm', 3], cost: 1500, time: 1, st: { charm: 3, guts: 2 }, msg: '隔壁包厢的人都跑来听了。' }), A('一个人唱个痛快', { cost: 900, time: 1, st: { charm: 2, guts: 1 }, msg: '唱到嗓子都哑了，痛快！' })] },
  cinema: { intro: '今日上映中。', opts: [A('看一场电影', { cost: 1500, time: 1, rnd: 3, msg: '电影很精彩，深受触动。' })] },
  arcade: { intro: '游戏机的声音此起彼伏。', opts: [A('打街机练手速', { cost: 300, time: 1, st: { dex: 2 }, msg: '手指越来越灵活了。' }), A('抓娃娃机', { cost: 200, sp: 'ufo' }), A('参加音游大赛', { need: ['dex', 3], cost: 500, time: 1, earn: 4000, st: { dex: 3 }, msg: '全连！拿下了大赛冠军和奖金。' }), A('在游戏厅打工', { earn: 3400, time: 1, st: { dex: 1 }, msg: '换了一晚上的零钱，还修好了一台卡币的机器。' })] },
  figure: { intro: '货架上琳琅满目。', opts: [A('买限定手办', { cost: 2500, item: 'figure' }), A('扭一次扭蛋', { cost: 300, sp: 'gacha' }), A('卖掉收藏品', { sp: 'sell' }), A('代客组装模型', { need: ['dex', 2], earn: 4200, time: 1, st: { dex: 2 }, msg: '漂亮地组装好了限定模型，店长很满意。' }), A('研究展示的模型', { time: 1, st: { dex: 2 }, msg: '仔细观察了涂装与结构，学到了。' })] },
  fashion: { intro: '欢迎光临～ 请随意看看。', opts: [A('看看新衣服', { sp: 'outfit' }), A('试穿搭配', { time: 1, st: { charm: 1 }, msg: '在试衣间里研究了好久的搭配。' }), A('当街拍模特', { need: ['charm', 4], earn: 9000, time: 1, st: { charm: 2, guts: 1 }, msg: '摄影师说你很上镜，照片会登在下期杂志上。' }), A('只是逛逛', { st: { charm: 0 }, msg: '逛了一圈，了解了最近的流行。' })] },
  gift: { intro: '这里有各种伴手礼。', opts: [A('买人形烧', { cost: 600, item: 'sweets' }), A('买鲷鱼烧', { cost: 300, item: 'taiyaki' }), A('看看和服/浴衣', { sp: 'outfit' })] },
  sport: { intro: '来锻炼一下吗？', opts: [A('看看运动服', { sp: 'outfit' }), A('挥汗锻炼', { cost: 500, time: 1, st: { guts: 2 }, msg: '出了一身汗，身心都结实了。' }), A('担任健身教练助理', { need: ['guts', 4], earn: 6000, time: 1, st: { guts: 2, kind: 1 }, msg: '带着大叔们练完了一整套。' })] },
  flower: { intro: '店里开满了鲜花。', opts: [A('在花店打工', { earn: 3000, time: 1, st: { kind: 2 }, msg: '为客人搭配了花束，被道谢了。' }), A('为婚礼会场布置花艺', { need: ['kind', 3], earn: 6500, time: 1, st: { kind: 3 }, msg: '新娘看到会场时哭了。你也有点想哭。' }), A('买一束花', { cost: 1000, item: 'flower' })] },
  med: { intro: '身体哪里不舒服吗？', opts: [A('买感冒药', { cost: 700, item: 'medicine' })] },
  bar: { intro: '……学生？', night: true, need: ['guts', 3], deny: '「这里不是高中生该来的地方。」（需要 胆量 Lv3）', opts: [A('点无酒精饮料听大人聊天', { cost: 1000, time: 1, st: { charm: 2, know: 1 }, msg: '听了许多大人世界的故事。' })] },
  bank: { intro: 'ATM 屏幕亮着。', opts: [A('查询余额', { msg: '余额和钱包里的一样多。' })] },
  relax: { intro: '欢迎，要放松一下吗？', opts: [A('按摩放松', { cost: 2000, time: 1, st: { kind: 1, guts: 1 }, msg: '全身的疲劳一扫而空。' })] },
  music: { intro: '店里放着爵士乐。', opts: [A('试听唱片', { time: 1, st: { charm: 1, dex: 1 }, msg: '沉浸在音乐里，节奏感变好了。' }), A('买爵士唱片', { cost: 1800, item: 'cd' })] },
  shrine: { intro: '庄严的气氛让人不由得挺直了背。', opts: [A('投币参拜', { cost: 100, flag: 'prayed', st: { kind: 1 }, msg: '双手合十，许了个愿。' }), A('抽签', { cost: 100, omikuji: true }), A('帮忙打扫神社', { need: ['kind', 2], time: 1, st: { kind: 3 }, money: 1000, msg: '扫完落叶，神主塞给你一个红包。' }), A('求御守', { cost: 800, item: 'omamori' })] },
  gacha: { intro: '一排扭蛋机闪闪发光。', opts: [A('扭一次（东京名物系列）', { cost: 300, sp: 'gacha' })] },
  sell: { intro: '高价收购中古商品！', opts: [A('卖掉收藏品', { sp: 'sell' })] },
  rent: { intro: 'docomo 共享单车停车点。', opts: [A('租一辆共享单车', { cost: 165, sp: 'rent' })] },
  bike: { intro: '各种自行车整齐地排着。', opts: [A('买一辆买菜车（ママチャリ）', { cost: 15800, sp: 'buybike' })] },
  taxi: { intro: '出租车停靠点。', opts: [A('叫一辆出租车', { sp: 'taxi' })] },
  crepe: { intro: '甜甜的香味飘了过来。', meal: true, opts: [A('买可丽饼', { cost: 550, item: 'crepe', st: { charm: 1 }, msg: '草莓奶油可丽饼，拍照也好看。' })] },
  stall: { intro: '「来来来，刚出锅的！」', meal: true, opts: [A('吃点小吃', { cost: 500, st: { guts: 1 }, msg: '站着吃完，热乎乎的。' }), A('买鲷鱼烧', { cost: 300, item: 'taiyaki' })] },
  pachinko: { intro: '震耳欲聋的钢珠声。', deny: '「未成年人禁止入内。」', need: ['guts', 99], opts: [] },
  art: { intro: '', opts: [A('仔细欣赏', { st: { know: 1 }, msg: '驻足欣赏了一会儿，若有所悟。' })] },
  home: { intro: '我回来了。', opts: [A('睡觉（到次日上午）', { sp: 'sleep' }), A('在书桌前自习', { time: 1, st: { know: 2 }, msg: '安静的房间里效率很高。' }), A('用电脑网购', { sp: 'shop' }), A('拆包裹', { sp: 'unbox' }), A('换衣服', { sp: 'outfit' }), A('自己做饭', { cost: 300, time: 1, st: { kind: 1, dex: 1 }, msg: '用超市买的食材做了一份咖喱，味道还不错。' }),
    A('打游戏', { deco: 'console', time: 1, st: { dex: 2, guts: 1 }, msg: '一口气打通了一个关卡。' }), A('给植物浇水', { deco: 'plant', daily: 'water', st: { kind: 1 }, msg: '龟背竹的新叶子舒展开了。' }), A('看鱼缸发呆', { deco: 'aquarium', time: 1, st: { know: 1, kind: 1 }, msg: '看着热带鱼游来游去，脑袋放空了。' }), A('窝在懒人沙发里看书', { deco: 'sofa', time: 1, st: { know: 2, charm: 1 }, msg: '舒服得差点睡着，但书看完了。' })] },
  look: { intro: '', opts: [A('从外面看看', { msg: '看了看，没什么特别要办的事。' })] },
  dept: { intro: '欢迎光临。', opts: [A('逛逛服装楼层', { sp: 'outfit' }), A('买伴手礼点心', { cost: 600, item: 'sweets' }), A('在屋顶花园休息', { time: 1, st: { kind: 1, know: 1 }, msg: '在屋顶眺望东京的街景。' })] },
};

export class Game {
  constructor() { this.reset(); }
  reset() { this.s = { day: 0, period: 1, money: 6000, stats: { know: 0, guts: 0, dex: 0, kind: 0, charm: 0 }, items: {}, found: [], ranks: {}, flags: {}, district: 'shibuya', pos: null, steps: 0, music: true, outfits: ['school'], outfit: 'school', gacha: {}, gourmet: [], aff: {}, bike: false, suica: false, parcels: [], deco: [] }; this.found = new Set(); }
  load() { try { const j = JSON.parse(localStorage.getItem('tokyo-stroll-save')); if (j && j.stats) { this.s = Object.assign(this.s, j); this.found = new Set(this.s.found); return true; } } catch (e) { } return false; }
  hasSave() { try { return !!localStorage.getItem('tokyo-stroll-save'); } catch (e) { return false; } }
  save() { this.s.found = [...this.found]; try { localStorage.setItem('tokyo-stroll-save', JSON.stringify(this.s)); } catch (e) { } }
  lv(k) { let l = 1; for (let i = 1; i < LV.length; i++) if (this.s.stats[k] >= LV[i]) l = i + 1; return l; }
  lvProgress(k) { const l = this.lv(k); if (l >= 5) return 1; return (this.s.stats[k] - LV[l - 1]) / (LV[l] - LV[l - 1]); }
  date() { const d = new Date(2016, 3, 9 + this.s.day); return { m: d.getMonth() + 1, d: d.getDate(), wd: WD[d.getDay()] }; }
  rank(id) { return this.s.ranks[id] || 0; }
  lmCount(d) { let n = 0; for (const f of this.found) if (!d || f.startsWith(d + ':')) n++; return n; }
  title(k) { return TITLES[k][this.lv(k) - 1]; }
  // 每天有一项属性是加成日（获得量 ×2）
  bonusStat(day = this.s.day) { const ks = Object.keys(STATS); return ks[(day * 7 + 3 + (day >> 2)) % ks.length]; }
  addStats(st) { const ups = [], bk = this.bonusStat(); for (const k in st) { if (!st[k]) continue; const b = this.lv(k), n = st[k] * (k === bk ? 2 : 1); this.s.stats[k] += n; ups.push({ k, n, bonus: k === bk, up: this.lv(k) > b, lv: this.lv(k) }); } return ups; }
  disc(cost) { return Math.round(cost * (1 - (this.lv('charm') - 1) * 0.03) / 10) * 10; }
  wage(n) { return Math.round(n * (1 + (this.lv('dex') - 1) * 0.05) / 10) * 10; }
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
