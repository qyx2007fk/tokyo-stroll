# tokyo-stroll · 东京漫步

第三人称 3D 东京开放世界探索游戏（Three.js），街景互动玩法参考《女神异闻录5 皇家版》。

街区基于 OpenStreetMap 实景数据生成：**涩谷、新宿、秋叶原、浅草**（真实的建筑轮廓、道路、铁路、店铺与地标位置）。

## 运行

无需构建，只需一个静态 HTTP 服务器（不能直接双击 `index.html`）：

```sh
python3 -m http.server 8080
# 浏览器打开 http://localhost:8080
```

## 操作

| 操作 | 键位 |
| --- | --- |
| 移动 | WASD / 方向键 |
| 奔跑 | Shift |
| 跳跃 | 空格 |
| 视角 | 鼠标 |
| 互动 / 推进对话 | E |
| 菜单（属性、协助人、手帐、物品） | Tab |
| 地图 | M |

触屏设备会显示虚拟摇杆和按钮。

帧率过低时会自动降低渲染分辨率；也可在地址后加 `?gfx=low`（低画质）或 `?gfx=high`（固定高画质）。

## 玩法

- 逛真实店铺：便利店、咖啡馆、餐厅、书店、游戏厅、卡拉 OK 等，购物、打工、提升五维属性（知识、胆量、灵巧、温柔、魅力）
- 行动会消耗时间，日期与时段随之推进；时钟在时段内连续流动，太阳、天空、阴影、路灯和窗灯随之变化
- 四位协助人（Confidant），各自有逐级解锁的剧情
- 发现并打卡地标，记录到手帐
- 从车站 / 地铁入口乘车前往其他街区
- 进度自动保存在浏览器 localStorage

## 重新生成地图数据

```sh
mkdir osm && cd osm && python3 ../tools/fetch_osm.py shibuya   # 下载 OSM 原始数据到 osm/shibuya/
cd .. && python3 tools/build_map.py osm/shibuya shibuya data/shibuya.json
```

区域名可用 `shibuya`、`shinjuku`、`akihabara`、`asakusa`。

## 许可

地图数据 © OpenStreetMap contributors，依据 [ODbL](https://www.openstreetmap.org/copyright) 授权。渲染使用 [Three.js](https://threejs.org/)（MIT）。
