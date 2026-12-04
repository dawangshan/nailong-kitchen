// 奶龙厨房通用引擎：移动、取食材、出餐、顾客耐心、计时与判分
// registerLevel(cfg) 由各关卡页面调用
function registerLevel(cfg) {
  const cv = document.getElementById('game');
  const ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const keys = makeInput();
  const $ = id => document.getElementById(id);

  // ── 游戏状态 ──
  let state = 'ready';           // ready | playing | won | lost
  let score = 0, timeLeft = cfg.duration;
  let tray = [];                 // 托盘：可同时拿多种食材（最多 4 样）
  const TRAY_MAX = 4;
  let order = null;              // 当前订单
  let patience = 0, patienceMax = 1;
  let lastTs = 0;
  const player = { x: W/2, y: 470, speed: 3.2, vx: 0 };
  const STATIONS = cfg.stations;

  // ── 订单 ──
  function newOrder() {
    const d = cfg.dishes[Math.floor(Math.random()*cfg.dishes.length)];
    order = d;
    patienceMax = patience = 30 + d.recipe.length*10; // 越复杂的菜耐心越长
    $('orderName').textContent = d.name + '（' + d.recipe.map(k =>
      cfg.ingredients.find(i=>i.key===k).emoji).join('') + '）';
  }
  function complete(dishOk) {
    if (dishOk) {
      score += 20 + order.recipe.length*10;
      floatText('+' + (20 + order.recipe.length*10) + ' ⭐', W/2, 120, '#2e8b3d');
    } else {
      score = Math.max(0, score - 10);
      floatText('-10', W/2, 120, '#c0392b');
    }
    newOrder();
  }
  function near(s) {
    const px = player.x, py = player.y;
    return px > s.x-40 && px < s.x+s.w+40 && py > s.y-60 && py < s.y+s.h+50;
  }

  // ── 浮动文字 ──
  let floats = [];
  function floatText(txt, x, y, color) { floats.push({txt,x,y,color,life:1}); }

  // ── 关卡特色机制（第二关老鼠 / 第三关油渍）由 perLevel 钩子提供 ──
  const hook = cfg.perLevel ? cfg.perLevel({ getHeld:()=>tray[tray.length-1]||null,
    setHeld:v=>{ if(v===null) tray.pop(); else tray.push(v); },
    stealRandom:()=>{ tray.splice(Math.floor(Math.random()*tray.length),1); },
    floatText, getPlayer:()=>player }) : {};

  // ── 主循环 ──
  function step(dt) {
    if (state !== 'playing') return;
    timeLeft -= dt;
    if (timeLeft <= 0) { timeLeft = 0; state = score >= cfg.targetScore ? 'won' : 'lost'; }
    $('time').textContent = Math.ceil(timeLeft);
    $('score').textContent = score;

    // 移动
    let dx = 0, dy = 0;
    if (keys.ArrowLeft||keys.KeyA) dx-=1;
    if (keys.ArrowRight||keys.KeyD) dx+=1;
    if (keys.ArrowUp||keys.KeyW) dy-=1;
    if (keys.ArrowDown||keys.KeyS) dy+=1;
    if (dx&&dy) { dx*=0.707; dy*=0.707; }
    player.x = Math.max(40, Math.min(W-40, player.x + dx*player.speed));
    player.y = Math.max(120, Math.min(H-30, player.y + dy*player.speed));
    if (dx!==0) player.facing = dx>0 ? 1 : -1;
    if (dx===0 && dy===0) player.vx = 0; else player.vx = 1;
    if (hook.update) hook.update(dt);

    // 耐心
    if (order) {
      patience -= dt;
      if (patience <= 0) {
        score = Math.max(0, score-15);
        floatText('客人等急了！-15', W/2, 150, '#c0392b');
        newOrder();
      }
    }

    // 交互（托盘制：可连续抓多种食材，一次出餐）
    if (keys.Space) {
      keys.Space = false;
      let acted = false;
      for (const s of STATIONS) {
        if (!near(s)) continue;
        if (s.type === 'station') {
          if (tray.length >= TRAY_MAX) { floatText('托盘满了！先去出餐或丢弃', player.x, player.y-80, '#e67e22'); }
          else if (tray.includes(s.item)) { floatText('托盘里已经有' + cfg.ingredients.find(i=>i.key===s.item).label + '了', player.x, player.y-80, '#e67e22'); }
          else {
            tray.push(s.item);
            floatText('放到托盘 ' + tray.length + '/' + TRAY_MAX, player.x, player.y-80, '#2e8b3d');
            if (hook.onGrab) hook.onGrab(s.item);
          }
          acted = true;
        }
        else if (s.type === 'trash') {
          if (tray.length) { tray = []; floatText('托盘清空了', player.x, player.y-80, '#888'); }
          else floatText('托盘是空的', player.x, player.y-80, '#999');
          acted = true;
        }
        else if (s.type === 'serve') {
          if (!tray.length) { floatText('托盘是空的，先去拿食材', player.x, player.y-80, '#999'); acted = true; }
          else if (order) {
            order._done = order._done || [];
            let right = 0, wrong = 0;
            for (const item of tray) {
              if (order.recipe.includes(item) && !order._done.includes(item)) {
                order._done.push(item); right++;
              } else wrong++;
            }
            tray = [];
            if (wrong > 0 && right === 0) {
              // 全放错：扣分换新订单
              complete(false);
            } else {
              if (wrong > 0) floatText('有 ' + wrong + ' 样放错了…', player.x, player.y-100, '#e67e22');
              floatText('对了 ' + order._done.length + '/' + order.recipe.length, player.x, player.y-80, '#2e8b3d');
              if (order._done.length === order.recipe.length) complete(true);
              else if (wrong > 0) score = Math.max(0, score - wrong*5);
            }
            acted = true;
          }
        }
      }
      if (!acted) floatText('这里没东西可拿', player.x, player.y-80, '#999');
    }

    floats = floats.filter(f => (f.life -= dt*0.9) > 0);
    floats.forEach(f => f.y -= 30*dt);
  }

  // ── 绘制 ──
  function draw(t) {
    // 厨房背景
    const g = ctx.createLinearGradient(0,0,0,H);
    g.addColorStop(0,'#fdeec4'); g.addColorStop(1,'#f7d98e');
    ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
    // 砖纹墙裙
    ctx.fillStyle = '#eecf8f';
    ctx.fillRect(0, 360, W, H-360);
    ctx.strokeStyle = 'rgba(180,140,60,.35)'; ctx.lineWidth = 1;
    for (let y=380; y<H; y+=28) { ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(W,y); ctx.stroke(); }

    // 耐心条
    if (order && state==='playing') {
      const w = 220, x = W/2 - w/2, y = 44;
      ctx.fillStyle = '#0002'; ctx.fillRect(x-2, y-2, w+4, 16);
      const p = patience/patienceMax;
      ctx.fillStyle = p>0.5 ? '#7ec97e' : p>0.25 ? '#f0b429' : '#e05c4b';
      ctx.fillRect(x, y, w*p, 12);
      ctx.fillStyle = '#5a4413'; ctx.font='13px sans-serif'; ctx.textAlign='center';
      ctx.fillText('客人耐心', W/2, y-4);
    }

    // 站台
    for (const s of STATIONS) {
      ctx.save();
      if (s.type === 'station') {
        ctx.fillStyle = '#c9a15f'; roundRect(s.x, s.y, s.w, s.h, 10); ctx.fill();
        ctx.fillStyle = '#fff6dd'; roundRect(s.x+6, s.y+6, s.w-12, s.h-30, 8); ctx.fill();
        ctx.font = '30px serif'; ctx.textAlign='center';
        ctx.fillText(cfg.ingredients.find(i=>i.key===s.item).emoji, s.x+s.w/2, s.y+s.h/2+2);
        ctx.fillStyle = '#6b5218'; ctx.font='12px sans-serif';
        ctx.fillText(cfg.ingredients.find(i=>i.key===s.item).label, s.x+s.w/2, s.y+s.h-8);
      } else if (s.type === 'trash') {
        ctx.fillStyle = '#9aa3ab'; roundRect(s.x, s.y, s.w, s.h, 10); ctx.fill();
        ctx.font='30px serif'; ctx.textAlign='center';
        ctx.fillText('🗑️', s.x+s.w/2, s.y+s.h/2+6);
        ctx.fillStyle='#4c545b'; ctx.font='12px sans-serif';
        ctx.fillText('丢弃', s.x+s.w/2, s.y+s.h-8);
      } else if (s.type === 'serve') {
        ctx.fillStyle = s.pulse? '#ffb3a0' : '#7ec97e'; roundRect(s.x, s.y, s.w, s.h, 14); ctx.fill();
        ctx.font='32px serif'; ctx.textAlign='center';
        ctx.fillText('🔔', s.x+s.w/2, s.y+s.h/2+4);
        ctx.fillStyle='#2c5a2f'; ctx.font='12px sans-serif';
        ctx.fillText('出餐口（整托出）' , s.x+s.w/2, s.y+s.h-8);
        // 顾客小人
        drawCustomer(s.x + s.w/2, s.y - 26, t);
      }
      ctx.restore();
    }

    // 机制物
    if (hook.draw) hook.draw(ctx, t);

    // 浮动文字
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life);
      ctx.fillStyle = f.color; ctx.font='bold 16px sans-serif'; ctx.textAlign='center';
      ctx.fillText(f.txt, f.x, f.y);
      ctx.globalAlpha = 1;
    }

    // 奶龙 + 头顶托盘（托盘上堆叠所有已抓食材）
    drawNailong(ctx, player.x, player.y, 1.15, t, tray.length ? null : (player.facing===-1?'knife':'fork'));
    if (tray.length) {
      const px = player.x, py = player.y;
      // 托盘底盘
      ctx.fillStyle = '#a9713a';
      ctx.beginPath(); ctx.ellipse(px, py-128, 30, 8, 0, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#c98d4e';
      ctx.beginPath(); ctx.ellipse(px, py-132, 30, 8, 0, 0, Math.PI*2); ctx.fill();
      // 食材堆叠（斜排，最多 4 样）
      tray.forEach((k, i) => {
        const ox = (i - (tray.length-1)/2) * 16;
        ctx.font = '20px serif'; ctx.textAlign = 'center';
        ctx.fillText(cfg.ingredients.find(x=>x.key===k).emoji, px + ox, py - 138 - i*6);
      });
    }

    if (state !== 'playing') showOverlay(ctx, W, H, state, score, t);
    requestAnimationFrame(ts => { step((ts-lastTs)/1000 || 0); lastTs = ts; draw(ts); });
  }

  function drawCustomer(x, y, t) {
    ctx.fillStyle = cfg.customerColor || '#8fd3ff';
    ctx.beginPath(); ctx.arc(x, y-10+Math.sin(t/500)*2, 13, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#1d2b1f';
    ctx.beginPath(); ctx.arc(x-4, y-12, 2.2, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(x+4, y-12, 2.2, 0, Math.PI*2); ctx.fill();
    ctx.strokeStyle='#1d2b1f'; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.arc(x, y-8, 4, 0.1*Math.PI, 0.9*Math.PI); ctx.stroke();
  }

  function roundRect(x,y,w,h,r) {
    ctx.beginPath();
    ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r);
    ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath();
  }

  // ── 开始 / 重来（键盘与触屏按钮共用）──
  function startGame() {
    state = 'playing';
    keys.Space = false;
    newOrder();
  }
  function restartGame() {
    score = 0; timeLeft = cfg.duration; tray = []; floats = [];
    state = 'playing';
    keys.Space = false;
    newOrder();
    if (hook.reset) hook.reset();
  }
  window.addEventListener('keydown', e => {
    if (e.code==='Space' && state==='ready') startGame();
    if (e.code==='KeyR' && (state==='won'||state==='lost')) restartGame();
  });

  // 手机端虚拟按键：动作键在 ready 时负责开局，其余情况由 keys.Space 驱动交互
  createTouchControls(keys, {
    action() { if (state === 'ready') startGame(); },
    restart() { if (state === 'won' || state === 'lost') restartGame(); },
  });

  requestAnimationFrame(ts => { lastTs = ts; draw(ts); });

  // 调试接口（不影响正常玩法）
  window.__nl = {
    teleport(x, y) { player.x = x; player.y = y; },
    press(code) { keys[code] = true; setTimeout(() => keys[code] = false, 50); },
    info() { return { state, score, tray: [...tray], order: order && order.name, patience }; },
  };
}
