"""Publish a self-contained, offline review album from the project's own captures.
Run scripts/check-offline.py first, using --captures dist-apk/previews32.
Optional detailed captures go under dist-apk/review32. The soundtrack pairs
are the final WAV and corresponding MP3 exports in previews32/soundtrack/.
"""
from pathlib import Path
from html import escape as esc
from shutil import copyfile
import json, wave

root = Path(__file__).resolve().parents[2]
review = root/"dist-apk/review32"
album = root/"dist-apk/previews32"
home = Path(__file__).parent
art = album/"art"
art.mkdir(parents=True, exist_ok=True)
calls = album/"calls"
calls.mkdir(exist_ok=True)
for img in ['field-shore','field-maple','field-camp','squad','blaster','flap','ranger','watch','mascot']+[f'birds-{i}' for i in range(12)]:
    copyfile(root/'public/art'/f'{img}.webp',art/f'{img}.webp')
copyfile(root/'public/icons/icon-192.png',art/'icon.png')
for path in (root/'public/calls').glob('*'):
    if path.suffix in ('.mp3','.json'):
        copyfile(path, calls/path.name)
for file in ['album.css','music.js','gallery.js']:
    copyfile(home/file,album/file)


def page(title, content, music=False):
    links = [('index.html','游戏画册'),('music.html','原声与鸟鸣')]
    nav = ''
    for i,(file,caption) in enumerate(links):
        active=' aria-current="page"' if i == int(music) else ''
        nav+=f'<a href="{file}"{active}>{caption}</a>'
    name='music' if music else 'gallery'
    html=f"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#faf5e7">
<title>羽趣乐园 · {title}</title>
<link rel="icon" href="art/icon.png">
<link rel="stylesheet" href="album.css">
<script src="{name}.js" defer></script>
</head>
<body class="{name}">
<header><div class="wrap"><a class="brand" href="index.html"><img src="art/icon.png" alt="">羽趣<em>乐园</em></a>
<nav>{nav}</nav></div></header>
<main class="wrap">
{content}
</main>
<footer class="wrap"><span>羽趣乐园　3.2</span><a href="#top">回到页首 ↑</a></footer>
</body></html>"""
    (album/links[int(music)][0]).write_text(html,encoding='utf8')


def soundtrack():
    pieces = [
        ('Marsh','芦花问早','大厅 · 林间快门','field-shore','笛声在钢琴的空拍里探出头，给第一声鸟鸣留一点位置。'),
        ('Trail','树影行踪','羽林远征 · 四人红五','ranger','短促的拨弦一问一答，跟着落牌的节奏往林子深处走。'),
        ('Flight','乘风护送','护羽行动 · 扑扑飞鸟','squad','轻快的节拍一路向前，跟着鸟群冲过栈道。'),
        ('Orbit','逐星八哥','八哥突围 · 经典 UNO','blaster','电子节奏带着俏皮的高音，陪八哥穿过星港。'),
        ('Wings','近羽掠过','音效彩蛋 · 振翅','flap','一阵近在耳边的翅膀声，由近及远。'),
        ('Drops','水面来信','音效彩蛋 · 水滴','watch','短短几声水响，像夜鹭轻点水面。'),
    ]
    music=['''<section class="horizon listening" id="top"><div><small>羽趣乐园　／　声音手记</small>
    <h1>听见林间</h1><p>四首配乐、两段音效，还有七十二位可以点名的鸟友。</p>
    <a class="pill" href="#calls">去听鸟鸣 ↓</a></div></section>
    <section class="blurb"><div><small>01　／　游戏原声</small><h2>从芦苇荡飞到星港</h2></div>
    <p>配乐和两段音效由 OpenAI Sound 为游戏原创。配乐按乐句剪接，处理循环接缝并调整响度，音效保留自然尾声。可在这里收听和保存成品。安装包内使用压缩版。</p></section><div class="tracks">''']
    for i,(stem,name,where,scene,caption) in enumerate(pieces):
        f='soundtrack/'+stem
        with wave.open(str(album/(f+'.wav')), 'rb') as w:
            s=w.getnframes()/w.getframerate()
        duration=f'{round(s)//60:02}:{round(s)%60:02}' if i < 4 else f'{s:.1f} 秒'
        if not (album/(f+'.mp3')).exists(): raise FileNotFoundError(f+'.mp3')
        music.append(f"""<article class="track">
        <div class="art"><img src="art/{scene}.webp" alt=""><b>{i+1:02}</b><time>{duration}</time></div>
        <div class="copy"><small>{where}</small><h3>{name}</h3><p>{caption}</p>
        <audio controls preload="none" src="{f}.wav" aria-label="播放{name}"></audio>
        <div class="get"><a download="{name}.wav" href="{f}.wav">WAV 下载 ↓</a>
        <a download="{name}.mp3" href="{f}.mp3">MP3 下载 ↓</a>
        <button class="loop" type="button" aria-pressed="false" aria-label="循环播放{name}">↻ 循环</button></div></div>
        </article>""")
    music.append('''</div>
    <section class="blurb" id="calls"><div><small>02　／　鸟鸣图鉴</small><h2>点一只鸟，听它回应</h2></div>
    <p>62 段野外实录经节选、滤噪、调平、淡入淡出和转码，片段沿用原许可。其余 10 段为游戏拟声。野外请戴耳机，避免用外放诱鸟。</p></section>
    <section class="call-box"><div class="search"><input id="filter" aria-label="按鸟名或学名查找" type="search" placeholder="查找鸟名或学名">
    <button data-kind="" aria-pressed="true">全部</button>
    <button data-kind="recording" aria-pressed="false">实录</button>
    <button data-kind="foley" aria-pressed="false">拟声</button>
    <output id="matches">72 种</output></div>
    <div class="deck"><div id="playing" aria-live="polite">选择一位鸟友</div>
    <audio id="voice" aria-label="鸟鸣" preload="none" controls></audio></div></section>
    <div class="aviary">''')
    book=json.loads((calls/'credits.json').read_text(encoding='utf8'))
    assert len(book)==72
    for n,rec in enumerate(book):
        assert n==rec['id'] and (calls/f'{n:02}.mp3').exists()
        kind=rec['kind']
        x,y=n%3*50,(n//3)%2*100
        name=esc(rec['bird'])
        latin=esc(rec['species'])
        label='实录' if kind=='recording' else '拟声'
        rights='游戏拟声，不能用于野外辨声。'
        if kind=='recording':
            links=[('source',rec['title']),('licenseUrl',rec['license'])]
            if rec.get('observation') and rec.get('observation')!=rec['source']:
                links.append(('observation','观察记录'))
            rights=esc(rec['creator'])+'　'+' · '.join(
              f'<a href="{esc(rec[key])}" target="_blank" rel="noopener noreferrer">{esc(text)}</a>'
              for key,text in links if rec.get(key,'').startswith('https://'))
        badge=f"background-image:url('art/birds-{n//6}.webp');background-position:{x}% {y}%"
        music.append(f"""<button class="species" data-kind="{kind}" data-name="{name} {latin}" data-audio="calls/{n:02}.mp3" aria-pressed="false" aria-label="听{name}叫 · {label}">
        <i style="{badge}" aria-hidden="true"></i><strong>{name}</strong><small>{label}　▷</small>
        <template><b>{name}</b> <em>{latin}</em><div>{rights}</div></template></button>""")
    page('原声与鸟鸣',''.join(music)+'''</div><div class="empty" hidden>没有找到。试试“夜鹭”或“八哥”。</div>''',True)

soundtrack()

def gallery():
    shots=album/'screens'
    shots.mkdir(exist_ok=True)
    entries=[]
    buttons=[]
    def item(game,title,category,note,*extra,hero=0):
        frames=[]
        def add(label,src,credit):
            frames.append(dict(label=label,src=src,credit=credit))
        if (album/(game+'.png')).exists():
            add('开始画面' if game!='lobby' else '全部游戏', game+'.png', '离线浏览器 · 触屏')
        for path,label in extra:
            p=review/(path+'.png')
            if not p.is_file():continue
            out=f'screens/{game}-{len(frames):02}.png'
            copyfile(p,album/out)
            add(label, out, 'Android 15 模拟器' if path.startswith('native/') else '浏览器 · 触屏')
        if not frames:return
        if hero>=len(frames):hero=0
        number=len(entries)
        key='观鸟手记' if category=='导览' else f'{number-1:02}'
        entries.append(dict(game=game,name=title,category=category,note=note,frames=frames,hero=hero))
        if game=='lobby':return
        portrait=' tall' if game=='squad' else ''
        buttons.append(f"""<button class="thumb{portrait}" data-open="{number}" data-category="{category}" aria-label="查看{title}">
         <div class="photo"><img src="{frames[hero]['src']}" loading="lazy" alt="{title}"><small class="badge">{len(frames)} 张</small></div>
         <div class="summary"><small>{category}　·　{key}</small><h3>{title}</h3><p>{note}</p></div>
        </button>""")
    item('lobby','羽趣乐园','导览','18 款游戏各记各的连胜。有连胜时封面会亮起火苗，点奖杯能查最高纪录和最近对局。',
        ('native/finalCards','两款游戏同时连胜'),('native/finalStreaks','各游戏独立计数'),('native/finalHistory','分数与积分'),
        ('newprod/all1024','平板大厅'),('newprod/all568','小屏大厅'),('newprod/cards','棋牌'),
        ('newprod/puzzle','益智'),('newprod/party','休闲'),('newprod/action','街机'))
    item('guide','鸟友图鉴与护鸟指南','导览','点鸟像听鸣声。错过加载提示时，打开护鸟指南就能接着看，还能查到声音来源。',
        ('voicebprod/start','鸟友图鉴'),('voicebprod/夜鹭credit','夜鹭的录音来源'),('voicebprod/红耳鹎','红耳鹎实录'),
        ('voicebprod/八哥','八哥'),('tipsprod/loading','游戏加载'),('tipsprod/note568','小屏手册'),('tipsprod/note393','竖屏手册'))
    item('squad','护羽行动','街机','横移队伍，开笼救鸟。带着夜鹭过倍率门，搭配鸟技和信物，最后带 72 种鸟归林。',
        ('roostprod/390challenge','五档难度'),('roostprod/390page0','修缮护鸟站'),('roostprod/390page1','信物与升星'),
        ('sqcheckprod/390equip','鸟类装备'),('sqcheckprod/390effect','信物加成'),('sqcheckprod/390chip','选择增益'),
        ('sqcheckprod/390swap','编队与合鸣'),('sqcheckprod/390trail','领航鸟与分岔路'),('sqcheckprod/390finalroute','最后一段迁徙'),
        ('roostprod/resume','恢复长线挑战'),hero=6)
    item('ranger','羽林远征','棋牌','三十六位飞羽队长各有专长、初始牌组与遗物。点牌预览双方意图，让八哥复刻出招，或给夜鹭强化反击。',
        ('rgprod/844attack','出牌前预告'),('rgprod/844boss','双方头顶的意图'),('rgprod/844sing','打出红耳鹎'),
        ('rgprod/844echo','八哥复唱连击'),('rgprod/844new','月下的回信'),('rgprod/844tuned','升级预览'),
        ('rgprod/568boss','小屏首领战'),hero=2)
    item('redfive','四人红五','棋牌','和对家自动组队，两副牌从 A 打到 K。拿到一对其他花色的级牌就能反主，两张红桃 5 始终最大。',
        ('rfprod/sorted844','花色分组与金色主牌'),('rfprod/counterA844','首局反主换庄'),('flowprod/bury','选八张扣底'),
        ('rfprod/bury568','小屏上的 33 张手牌'),('flowprod/ruby','只剩主牌和梅花，红五可毙'),('flowprod/win','红五捡 15 分'),
        ('native/resumeRF','继续第一墩，保留选牌'),('native/rfLedger','亮主与逐墩捡分记录'),
        ('native/rfResult','105 分换庄'),('native/secondHand','第二局恢复到亮主前'),('native/secondPlay','同花双张加固'),
        ('native/secondEnd','打过 A，守庄两连胜'),('native/thirdStart','下一局打 2'),('native/thirdEnd','守住 2，按分连升两级'),
        ('rfprod/complete844','守住 K 过关'),hero=1)
    item('blaster','八哥突围','街机','选一只领队和僚鸟，瞄准鸟笼开锁。救下的鸟立刻出招，第九波决战星港。',
        ('airprod/air568','小屏选鸟'),('airprod/air1024','平板选鸟'),('airprod/blastShot','开火'),('airprod/blastBox','救出伙伴'),
        ('airprod/blastChoice','鸟技和装备'),('airprod/blastW2','弹幕变化'),('airprod/blastBoss2','迎战首领'),hero=0)
    item('doudizhu','智斗鸟贼','棋牌','经典斗地主规则。三位护鸟人分别担任领队和搭档，每局轮换鸟头像，双方都为救鸟而战。',
        ('ddzprod/role0','领队与搭档'),('ddzprod/role1','再发一局'),('ddzprod/win1','本局连胜'),('ddzprod/win2','历史最高连胜'),hero=1)
    item('spider','蜘蛛纸牌','益智','十列窄牌按 5∶7 显示。把同花色的牌降序衔接，收齐 K 到 A 即可放飞一只鸟。',
        ('native/spiderTable','安卓牌桌'),('native/spiderMove','把 9 拖到 10 下方'),('newprod/spider568','小屏牌面'),('native/spiderEnd','收齐八组'),hero=1)
    item('trio','鸟了个鸟','益智','在七格托盘里凑齐三只同种鸟。游戏会核对剩余解法，避免把局面走死。',('newprod/trio568','小屏棋盘'))
    item('watch','林间快门','休闲','在六处栖息地寻找鸟儿。按住跟焦、松手抓拍，相册为每种鸟留一张最好的照片。',('newprod/watch568','小屏选鸟'))
    item('flap','扑扑飞鸟','街机','轻点振翅，从树干与捕鸟网之间飞过。夜鹭慢落，红耳鹎高跳，八哥吃金羽得双倍分。',('newprod/flap568','小屏选鸟'))
    item('mahjong','经典麻将','棋牌','四人牌桌配有入门教学，可以逐步练习摸牌、吃碰、听牌与和牌。',('newprod/mahjong568','小屏牌桌'))
    item('uno','经典 UNO','棋牌','跟出同色、同数字或同类功能牌，用逆转和跳过安排下一手。',('newprod/uno568','小屏牌桌'))
    item('xiangqi','中国象棋','棋牌','六档棋力。点棋子查看能走的位置，可以请求提示或悔棋。',('newprod/xiangqi568','小屏棋盘'))
    item('match3','翠鸟寻宝','益智','把相邻的宝石换位，连出横扫、爆破和彩虹球，攒分放飞伙伴。',('newprod/match3568','小屏棋盘'))
    item('lianliankan','百鸟连连看','益智','同种鸟两两配对，连线最多转两次弯。三册鸟群合起来可遇见全部 72 种。',('newprod/lianliankan568','小屏棋盘'))
    item('ludo','候鸟飞行棋','休闲','掷骰起飞，抓住跳格和飞跃的机会，让四只夜鹭平安越冬。',('newprod/ludo568','小屏棋盘'))
    item('monopoly','湿地大亨','休闲','认护湿地，建设巡护站和保护区，最后一轮结算总资产。',('newprod/monopoly568','小屏地图'))
    item('slice','护鸟食堂','街机','切开五份水果装一盘。顺势划过几颗水果可以连击，记得避开炸弹。',('newprod/slice568','小屏操作区'))
    item('tower','鸟屋叠叠乐','街机','瞄准屋顶点一下。造一间新鸟屋，迎接一位小住客，连续精准落位还会补回宽度。',('newprod/tower568','小屏建造'))
    assert len(entries)==20
    counts=sum(len(e['frames']) for e in entries)
    labels=['全部','导览','棋牌','益智','休闲','街机']
    tabs=''.join(f'<button aria-pressed="{str(i==0).lower()}" data-filter="{name}">{name}</button>' for i,name in enumerate(labels))
    data=json.dumps(entries,ensure_ascii=False).replace('<','&lt;')
    page('游戏画册',f'''<section class="welcome" id="top">
      <div><small>羽趣乐园 3.2　／　游戏画册</small>
      <h1>和鸟儿一起玩</h1><p>18 款离线游戏，72 种鸟。沿栈道护送鸟群，在林中收集卡牌，或和对家联手打过红五的 K。</p>
      <div class="actions"><button class="pill" data-open="0">放大看大厅 ↗</button><a href="music.html">听原声与鸟鸣 →</a></div></div>
      <button class="hero" data-open="0" aria-label="查看大厅截图"><img src="lobby.png" alt="羽趣乐园 3.2 大厅"></button>
    </section>
    <section class="blurb frames"><div><small>游戏与图鉴　／　{counts} 张实测截图</small><h2>选一款看细节</h2></div>
      <div class="filters" aria-label="按分类筛选">{tabs}</div></section>
    <div class="tiles">{''.join(buttons)}</div>
    <p class="method">截图来自 Android 15 模拟器和浏览器触屏测试，部分战斗与牌局使用测试存档和游戏内修改器。每次开局的鸟种、手牌和奖励会变化。</p>
    <dialog aria-label="查看截图"><div class="reader">
      <div class="readhead"><h2 id="name"></h2><span id="meter"></span><button aria-label="关闭" class="close">×</button></div>
      <div class="stage"><button class="turn" aria-label="上一张" id="prev">‹</button>
        <img id="print" alt=""><button class="turn" aria-label="下一张" id="next">›</button></div>
      <div class="legend"><b id="label" aria-live="polite"></b><small id="source"></small><a id="save" download>原图 ↓</a></div>
      <div id="steps"></div>
    </div></dialog>
    <script id="library" type="application/json">{data}</script>''')
    print('18 games,',counts,'screenshots, 6 audio pairs, 72 calls')
gallery()
