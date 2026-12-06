// OSM 类别 -> 游戏内店铺类型
const K = (zh, col, act) => ({ zh, col, act });
export const KINDS = {
  convenience: K('便利店', '#19a0e6', 'conv'), supermarket: K('超市', '#19a0e6', 'conv'),
  cafe: K('咖啡馆', '#b9773a', 'cafe'), restaurant: K('餐厅', '#e6541c', 'eat'), fast_food: K('快餐', '#f0a000', 'fast'),
  food_court: K('美食广场', '#f0a000', 'fast'), ice_cream: K('甜品', '#ff7fb0', 'cafe'), bakery: K('面包店', '#d59b4a', 'cafe'),
  confectionery: K('点心铺', '#ff7fb0', 'cafe'), pastry: K('点心铺', '#ff7fb0', 'cafe'), tea: K('茶铺', '#6a9a3a', 'cafe'),
  books: K('书店', '#3f8f5a', 'book'), library: K('图书馆', '#3f8f5a', 'book'),
  karaoke_box: K('卡拉OK', '#d81b8c', 'karaoke'), cinema: K('电影院', '#8a2be2', 'cinema'), theatre: K('剧场', '#8a2be2', 'cinema'),
  amusement_arcade: K('游戏厅', '#00b3a4', 'arcade'), video_games: K('游戏店', '#00b3a4', 'figure'), games: K('游戏店', '#00b3a4', 'figure'),
  anime: K('动漫店', '#ff4f9a', 'figure'), hobby: K('模型店', '#ff4f9a', 'figure'), toys: K('玩具店', '#ff4f9a', 'figure'),
  electronics: K('电器店', '#2f6fe0', 'figure'), computer: K('电脑店', '#2f6fe0', 'figure'), collector: K('中古店', '#ff4f9a', 'figure'), second_hand: K('二手店', '#a1887f', 'sell'), pawnbroker: K('当铺', '#a1887f', 'sell'),
  bicycle_rental: K('共享单车', '#e53935', 'rent'), bicycle: K('自行车店', '#43a047', 'bike'), taxi: K('出租车站', '#f9a825', 'taxi'), gacha: K('扭蛋机', '#ff4f9a', 'gacha'),
  crepe: K('可丽饼摊', '#ff7fb0', 'crepe'), stall: K('小吃摊', '#e6541c', 'stall'),
  clothes: K('服装店', '#c2185b', 'fashion'), shoes: K('鞋店', '#c2185b', 'fashion'), cosmetics: K('美妆', '#e667a8', 'fashion'),
  hairdresser: K('理发店', '#e667a8', 'fashion'), beauty: K('美容', '#e667a8', 'fashion'), jewelry: K('首饰', '#c9a227', 'fashion'),
  bag: K('箱包', '#c2185b', 'fashion'), fashion_accessories: K('饰品', '#c2185b', 'fashion'), optician: K('眼镜店', '#5577aa', 'fashion'),
  mall: K('商场', '#e60012', 'dept'), department_store: K('百货', '#e60012', 'dept'), variety_store: K('杂货', '#e68a00', 'conv'),
  gift: K('礼品店', '#e68a00', 'gift'), sports: K('运动用品', '#2e9e4f', 'sport'), fitness_centre: K('健身房', '#2e9e4f', 'sport'),
  florist: K('花店', '#57b85a', 'flower'), pharmacy: K('药店', '#2aa198', 'med'), chemist: K('药妆店', '#2aa198', 'med'),
  doctors: K('诊所', '#2aa198', 'med'), clinic: K('诊所', '#2aa198', 'med'), dentist: K('牙科', '#2aa198', 'look'),
  bar: K('酒吧', '#7b3fa0', 'bar'), pub: K('居酒屋', '#b5532a', 'bar'), nightclub: K('夜店', '#7b3fa0', 'bar'),
  bank: K('银行', '#44546a', 'bank'), atm: K('ATM', '#44546a', 'bank'), massage: K('按摩', '#8d6e63', 'relax'),
  music: K('唱片店', '#e6b800', 'music'), musical_instrument: K('乐器店', '#e6b800', 'music'),
  place_of_worship: K('寺社', '#c0392b', 'shrine'), station: K('车站', '#e60012', 'station'), subway_entrance: K('地铁口', '#e60012', 'station'),
  vending_machine: K('自动贩卖机', '#d32f2f', 'vend'), hotel: K('酒店', '#607d8b', 'look'),
  artwork: K('雕塑', '#c9a227', 'art'), attraction: K('景点', '#c9a227', 'art'), museum: K('博物馆', '#c9a227', 'art'),
  viewpoint: K('观景点', '#c9a227', 'art'), information: K('问讯处', '#607d8b', 'look'), gallery: K('画廊', '#c9a227', 'art'),
  gambling: K('弹珠店', '#9e9e9e', 'pachinko'), police: K('交番', '#3f51b5', 'look'), post_office: K('邮局', '#e53935', 'look'),
};
export const kindOf = k => KINDS[k] || K('店铺', '#777', 'look');
export const LANDMARK_KINDS = new Set(['artwork', 'attraction', 'museum', 'viewpoint', 'place_of_worship', 'mall', 'department_store', 'theatre', 'cinema', 'gallery', 'station']);
KINDS.shrine = KINDS.temple = KINDS.place_of_worship;
KINDS.train_station = KINDS.station;
KINDS.home = K('自宅', '#ff3b30', 'home');
