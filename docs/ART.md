# 羽趣乐园的图像制作记录

成品在 `public/art/`、`public/icons/` 和 `android/app/src/main/res/`。普通构建直接使用仓库里的素材。手机端不需要生成模型、外部图库、摄像头或联网服务。

## 鸟种与角色

- `src/games/birds/species.ts` 的下标是存档、相册和鸟牌共用的编号。前 24 种沿用旧号，扩展至 72 种时在末尾追加。每张透明图集按 3 列、2 行排列，单格 288 × 288。重新裁图后需校正 `watch/scene.ts` 里对应的足点。
- 三只领队的外形参考香港观鸟会的 [夜鹭](https://avifauna.hkbws.org.hk/species/0170/022700)、[红耳鹎](https://avifauna.hkbws.org.hk/species/0290/036000) 和 [八哥](https://avifauna.hkbws.org.hk/species/0380/045000) 物种资料。技能和数值属于游戏设定。六处观鸟地将不同地区的鸟类按场景归在一起，不能用于推断真实分布或体型比例。
- 鸟种、人物、武器、封面和场景用 ImageGen 创作。[原始提示词](ART-prompts.md) 按下表的编号保存。[早期图像记录](ART-archive.md) 留有沿用的棋牌、宝石、果盘等素材及已停用的旧主题。换装和旧场景由 `scripts/build-offline.mjs` 在构建时排除。
- `scripts/squad-models.mjs` 建立队员、车辆、盗猎者和鸟的关节模型，`scripts/render-squad.mjs` 离线渲染动作图集。栈道的透视变换、敌群、武器、碰撞、奔跑动画和粒子由 Canvas 在运行时绘制。

## 3.1.1 美术与声音

手绘封面、头像和场景由 ImageGen 创作。普通构建直接读压缩成品。本机原稿位于 `dist-apk/review31/art`，不随应用分发。用 FFmpeg 重建时按以下顺序执行。

~~~powershell
node scripts/pack-covers.mjs
node scripts/pack-portraits.mjs
node scripts/pack-birdscapes.mjs
~~~

- 三组封面图集为 `atlasA/B/C.png`。红五和八哥突围使用独立的 `redfive.png` 与 `blaster.png`。新版忽略 C 图集中的旧八哥和弹球，单独输出 1088 × 544 的八哥图供大厅和选鸟页共用。`brand31.png` 同时输出应用图标。
- `peopleA/B`、`plumage`、`orbit31`、`sky`、`habitats` 分别提供对战头像、装备、星港场景、游戏图块和护鸟指南的背景。`grounds`、`meadows` 和 `prizes` 用于六处背景、宝石与奖杯。
- OpenAI Sound 为游戏生成四首配乐和两段音效。配乐按乐句裁剪，处理循环和响度，成品在 `public/audio`。野外鸟鸣的作者、来源与许可按编号保存在 [credits.json](../public/calls/credits.json)。用 `scripts/field-calls.py` 处理录音时需本地的 `selection.json`、`raw/`、NumPy 与 FFmpeg。十段拟声在界面单独标记。
- 以下旧版索引保留早期素材来源。重跑早期制作脚本时，最后再执行上述三条命令，避免旧版覆盖封面。

## 3.0 素材索引

本次使用的原图目录为 `C:\Users\root\.codex\generated_images\01a2b5b2-9e9b-7963-9dd3-048bfb892382`。下表只记录本机原图的文件名，APK 只带运行时使用的切图。源文件可从别的目录传入。

| 编号 | 用途 | 原图 |
| --- | --- | --- |
| birdsA | 鸟类图集 1 至 6 | `exec-bf03d948-43e8-4602-86b3-d2a86443a317.png` |
| birdsB | 鸟类图集 7 至 12 | `exec-5d76822f-2ad4-4a3e-899f-7a72f9eeb933.png` |
| birdsC | 鸟类图集 13 至 18 | `exec-59fe27bb-d2e9-42a3-8950-88642e7f008f.png` |
| birdsD | 鸟类图集 19 至 24 | `exec-52e52b93-6284-4211-9b56-0282e94f9938.png` |
| rescueCover | 护羽行动封面 | `exec-ee0768d3-1dd9-4572-b907-2eff23ec33f1.png` |
| armory | 六件装备 | `exec-7374b934-c00d-4b95-bcbe-e34169a85966.png` |
| wild | 三处栈道环境 | `exec-663257f4-b39c-449c-9d66-37b9de9e85c2.png` |
| birdcovers | 鸟了个鸟、羽林远征、扑扑飞鸟封面 | `exec-6b9ce405-aec6-4fe4-aeb4-8a3267fc4535.png` |
| warden | 巡护员及对手 | `exec-cfa073c9-f3f2-4df8-be83-96226aceb9a7.png` |
| poachers | 盗猎与诱拍团伙 | `exec-62d4a757-b012-4271-8a21-66355ea240b8.png` |
| coversOne | 棋牌和益智封面 | `exec-383a47bd-52ca-42ab-93f9-cab3fb9ed7e8.png` |
| coversTwo | 街机封面、吉祥物、奖杯 | `exec-577c7474-9545-4ad1-8147-51ebdcd0cb56.png` |
| habitats | 远征和三消背景 | `exec-888183b5-43be-4e0d-afc9-c999940c1424.png` |
| spaceBird | 八哥与无人机 | `exec-09bea575-f58a-40ca-b97d-ab7340f8872e.png` |
| bough | 鸟屋前景枝叶 | `exec-ba56dd96-f34b-410e-b8df-33eb1276796f.png` |
| atlas4 | 鸟类图集 25 至 30 | `exec-67b5a31c-e3e6-49e8-89b1-3dec673a8430.png` |
| atlas5 | 鸟类图集 31 至 36 | `exec-554b1bae-c7fe-46ec-8540-59b3d31c6f08.png` |
| atlas6 | 鸟类图集 37 至 42 | `exec-594751ef-ee9c-48bc-98e4-90303fe7ce14.png` |
| atlas7 | 鸟类图集 43 至 48 | `exec-24afbe2f-378c-45f7-9290-3ab5201a46e9.png` |
| atlas8 | 鸟类图集 49 至 54 | `exec-36cfbc1b-bb62-4e58-aaee-f7da7cb57f9c.png` |
| atlas9 | 鸟类图集 55 至 60 | `exec-8961be8c-8895-44bd-a42b-9f7a8dfd84c5.png` |
| atlas10 | 鸟类图集 61 至 66 | `exec-3f306bfc-5578-4e6e-bcb5-addf7cfdb77f.png` |
| atlas11 | 鸟类图集 67 至 72 | `exec-8c4ddd8b-fd86-46c0-a129-f7b83ecf6aff.png` |
| shutterCover | 林间快门封面 | `exec-91d41e6c-104e-4d3d-b9f5-c837e49d69aa.png` |
| vistas0 | 林园和浅滩 | `exec-9c536b70-f482-49d8-9931-64863fdad6db.png` |
| vistas1 | 山林和雨林 | `exec-915d2e55-16d0-49ef-b2d2-4011f8e44222.png` |
| vistas2 | 海岸和旷野 | `exec-2ec4ef0c-05e1-435e-99a3-f052e10fbfd7.png` |
| twigs | 栖枝 | `exec-f85e8a66-064a-44de-90b8-ebb4d2cb2346.png` |
| rocks | 岩台 | `exec-75d26e8d-a847-42db-818d-056fccc037b9.png` |

## 重新生成图集

在项目根目录执行，要求 Node.js 20 和带 libwebp 的 FFmpeg。下列命令使用 PowerShell，变量 `$art` 可改指向另一份原图目录。

~~~powershell
$art='C:\Users\root\.codex\generated_images\01a2b5b2-9e9b-7963-9dd3-048bfb892382'
$birdsA = Join-Path $art 'exec-bf03d948-43e8-4602-86b3-d2a86443a317.png'
$birdsB = Join-Path $art 'exec-5d76822f-2ad4-4a3e-899f-7a72f9eeb933.png'
$birdsC = Join-Path $art 'exec-59fe27bb-d2e9-42a3-8950-88642e7f008f.png'
$birdsD = Join-Path $art 'exec-52e52b93-6284-4211-9b56-0282e94f9938.png'
$rescueCover = Join-Path $art 'exec-ee0768d3-1dd9-4572-b907-2eff23ec33f1.png'
$armory = Join-Path $art 'exec-7374b934-c00d-4b95-bcbe-e34169a85966.png'
$wild = Join-Path $art 'exec-663257f4-b39c-449c-9d66-37b9de9e85c2.png'
$birdcovers = Join-Path $art 'exec-6b9ce405-aec6-4fe4-aeb4-8a3267fc4535.png'
$warden = Join-Path $art 'exec-cfa073c9-f3f2-4df8-be83-96226aceb9a7.png'
$poachers = Join-Path $art 'exec-62d4a757-b012-4271-8a21-66355ea240b8.png'
$coversOne = Join-Path $art 'exec-383a47bd-52ca-42ab-93f9-cab3fb9ed7e8.png'
$coversTwo = Join-Path $art 'exec-577c7474-9545-4ad1-8147-51ebdcd0cb56.png'
$habitats = Join-Path $art 'exec-888183b5-43be-4e0d-afc9-c999940c1424.png'
$spaceBird = Join-Path $art 'exec-09bea575-f58a-40ca-b97d-ab7340f8872e.png'
$bough = Join-Path $art 'exec-ba56dd96-f34b-410e-b8df-33eb1276796f.png'
$atlas4 = Join-Path $art 'exec-67b5a31c-e3e6-49e8-89b1-3dec673a8430.png'
$atlas5 = Join-Path $art 'exec-554b1bae-c7fe-46ec-8540-59b3d31c6f08.png'
$atlas6 = Join-Path $art 'exec-594751ef-ee9c-48bc-98e4-90303fe7ce14.png'
$atlas7 = Join-Path $art 'exec-24afbe2f-378c-45f7-9290-3ab5201a46e9.png'
$atlas8 = Join-Path $art 'exec-36cfbc1b-bb62-4e58-aaee-f7da7cb57f9c.png'
$atlas9 = Join-Path $art 'exec-8961be8c-8895-44bd-a42b-9f7a8dfd84c5.png'
$atlas10 = Join-Path $art 'exec-3f306bfc-5578-4e6e-bcb5-addf7cfdb77f.png'
$atlas11 = Join-Path $art 'exec-8c4ddd8b-fd86-46c0-a129-f7b83ecf6aff.png'
$shutterCover = Join-Path $art 'exec-91d41e6c-104e-4d3d-b9f5-c837e49d69aa.png'
$vistas0 = Join-Path $art 'exec-9c536b70-f482-49d8-9931-64863fdad6db.png'
$vistas1 = Join-Path $art 'exec-915d2e55-16d0-49ef-b2d2-4011f8e44222.png'
$vistas2 = Join-Path $art 'exec-2ec4ef0c-05e1-435e-99a3-f052e10fbfd7.png'
$twigs = Join-Path $art 'exec-f85e8a66-064a-44de-90b8-ebb4d2cb2346.png'
$rocks = Join-Path $art 'exec-75d26e8d-a847-42db-818d-056fccc037b9.png'
node scripts/export-birds.mjs $birdsA $birdsB $birdsC $birdsD
node scripts/export-squad.mjs $rescueCover $armory $wild
node scripts/export-sanctuary.mjs $birdcovers $warden $coversOne $coversTwo $poachers
node scripts/export-areas.mjs $habitats
node scripts/export-orbit.mjs $spaceBird
node scripts/export-icons.mjs
node scripts/export-watch.mjs $atlas4 $atlas5 $atlas6 $atlas7 $atlas8 $atlas9 $atlas10 $atlas11 $shutterCover $vistas0 $vistas1 $vistas2 $twigs $rocks
ffmpeg -v error -y -i $bough -vf scale=1296:-2:flags=lanczos -c:v libwebp -quality 85 -compression_level 6 public/art/bough.webp
~~~

重建关节动画时另需本机 Chrome，三维库只装在被 Git 忽略的临时目录中。

~~~powershell
npm install --prefix dist-apk/review/render --ignore-scripts three@0.175.0 playwright-core@1.55.0
node scripts/render-squad.mjs
~~~

重建后执行 `npm run build`，以便生成与新资源匹配的离线缓存版本。
