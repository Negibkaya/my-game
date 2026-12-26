# Сквозная проверка: игра в sandbox-iframe (как в предпросмотре), настоящие события клавиатуры
from playwright.sync_api import sync_playwright
import sys, time
ok = True
def chk(n, c, x=''):
    global ok; ok &= bool(c); print('OK  ' if c else 'FAIL', n, x)
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={'width':1100,'height':700}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    html = open(__file__.rsplit('/', 2)[0] + '/dist/index.html', encoding='utf8').read()
    pg.route('http://t.local/**', lambda r: r.fulfill(content_type='text/html; charset=utf-8', body=html if r.request.url.endswith('g.html') else '<body style="margin:0"><button id=o>снаружи</button><iframe id=f sandbox="allow-scripts" src="/g.html" style="width:1100px;height:640px;border:0"></iframe>'))
    pg.goto('http://t.local/'); f = next(x for x in pg.frames if x.url.endswith('g.html')); f.wait_for_selector('#menu', timeout=90000); f.click('.mbtn[data-a=bots]'); f.wait_for_selector('#lobby'); f.evaluate("__g.hold=true")
    J = f.evaluate; run = lambda s: J("s=>__g.run(s)", s); S = lambda: J("(()=>{const m=__g.me;return {x:m.x,z:m.z,cd:{...m.cd},st:__g.state,dead:m.dead}})()")
    calm = "(()=>{for(const u of __g.w.units){u.bot=null;u.mx=u.mz=0} const m=__g.me; m.x=m.z=0; __g.w.props.forEach(p=>p.x=40); __g.w.units.filter(u=>u!==m).forEach((u,i)=>{u.x=7+i;u.z=5})})()"
    def key(k, code, down=True): J("([t,k,c])=>window.dispatchEvent(new KeyboardEvent(t,{key:k,code:c,bubbles:true,cancelable:true}))", ['keydown' if down else 'keyup', k, code])
    for sch in ('wasd',):
        f.click('.hc[data-h=silfa]'); f.click('.go'); run(4); chk(sch + ': бой начался', S()['st'] == 'fight'); J(calm); pg.mouse.move(400, 250)
        if sch == 'wasd':
            for k, sx, sz in (('w', -1, -1), ('s', 1, 1), ('a', -1, 1), ('d', 1, -1)):
                a = S(); pg.keyboard.down(k); run(.4); pg.keyboard.up(k); c = S(); chk('  бег ' + k.upper(), (c['x']-a['x'])*sx > .8 and (c['z']-a['z'])*sz > .8)
            a = S(); key('ц', 'KeyW'); run(.4); key('ц', 'KeyW', False); chk('  бег Ц (рус. раскладка)', S()['x'] < a['x'] - .8)
            a = S(); key('ц', ''); run(.4); key('ц', '', False); chk('  бег Ц без event.code', S()['x'] < a['x'] - .8)
        J(calm); a = S(); pg.mouse.click(700, 300, button='right'); run(.7); c = S(); chk('  бег ПКМ', abs(c['x']-a['x']) + abs(c['z']-a['z']) > 1)
        binds = dict(Q='q', E='e', F='f', B=' ') if sch == 'wasd' else dict(Q='q', E='w', F='e', B='d'); pg.mouse.move(560, 220)
        for s, k in binds.items(): run(1); J(calm); pg.keyboard.press('Space' if k == ' ' else k); run(.35); chk(f'  способность {s} клавишей «{k}»', S()['cd'][s] > 1)
        run(3); pg.mouse.click(560,220); run(.1); chk('  атака коротким кликом ЛКМ', S()['cd']['A'] > 0)
        J("(()=>{__g.w.time=30;for(const k in __g.me.cd)__g.me.cd[k]=0})()"); run(.5); J(calm); pg.keyboard.press('r'); run(.4); chk('  ульта R', S()['cd']['R'] > 1); run(2)
        J("__g.me.cd.Q=0"); f.click('.sl.Q'); pg.mouse.click(560, 220); run(.8); chk('  способность кликом по иконке', S()['cd']['Q'] > 1)
        if sch == 'wasd':
            pg.click('#o'); time.sleep(.3); chk('  потеря фокуса видна', f.query_selector('#foc')); pg.mouse.click(500, 400); time.sleep(.3); chk('  клик возвращает фокус', not f.query_selector('#foc')); J(calm); a = S(); pg.keyboard.down('d'); run(.4); pg.keyboard.up('d'); chk('  клавиши живы после возврата', S()['x'] > a['x'] + .5)
            J("(()=>{const m=__g.me;m.cd.B=0;const w=__g.w;w.arena.damage(m.x,m.z,1.2,2)})()"); run(.75); fell = J("__g.me.falling"); pg.keyboard.press('Space'); run(.3); chk('  Скачок спасает из падения', fell and not J("__g.me.falling") and not S()['dead'])
        pg.keyboard.press('Escape'); chk('  пауза', f.query_selector('#cover')); f.click('#cover .sec'); chk('  выход в меню', f.query_selector('#menu'))
    # полный матч: игрок управляется ботом
    f.click('.mbtn[data-a=bots]'); f.wait_for_selector('#lobby')
    f.click('.opt[data-k=goal] button[data-v="10"]'); f.click('.go'); r = 0
    while r < 12:
        r += 1; run(3.8); J("(()=>{const u=__g.me,o=__g.w.units.find(x=>x.bot);u.bot=new o.bot.constructor(u,__g.w,'hard')})()")
        for _ in range(48):
            run(5)
            if S()['st'] == 'result': break
        sc = J("__g.M.players.map(p=>p.score)"); fin = J("__g.M.final"); print('  раунд', r, 'очки', sc, 'осталось плиток %', J("Math.round(__g.w.arena.tiles.filter(t=>t.state==='solid').length/__g.w.arena.total*100)")); 
        f.click('#cover .go')
        if fin: break
        chk('  выбор героя между раундами', f.query_selector('#lobby .scores')); f.click('.go')
    chk('матч доигран до победителя', fin); chk('нет ошибок в консоли', not errs, errs[:4]); b.close()
print('ИТОГ:', 'всё работает' if ok else 'есть ошибки'); sys.exit(not ok)
