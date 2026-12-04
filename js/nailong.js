// 奶龙角色绘制模块（Canvas，所有关卡共用）
// 形象：直接使用用户提供的四张奶龙原图（assets/*.png），保留原始抽象搞怪风格
const NAILONG_IMGS = {};
const OUTFIT_IMGS = {
  chef:      'assets/nailong-chef.png',
  drumstick: 'assets/nailong-drumstick.png',
  fries:     'assets/nailong-fries.png',
  burger:    'assets/nailong-burger.png',
};
// 关卡页位于子目录，统一加上相对前缀
const _base = location.pathname.includes('/level') ? '../' : '';
for (const k in OUTFIT_IMGS) OUTFIT_IMGS[k] = _base + OUTFIT_IMGS[k];
let _imgsReady = false;
function preloadNailong() {
  let n = 0;
  const keys = Object.keys(OUTFIT_IMGS);
  keys.forEach(k => {
    const im = new Image();
    im.onload = () => { if (++n === keys.length) _imgsReady = true; };
    im.src = OUTFIT_IMGS[k];
    NAILONG_IMGS[k] = im;
  });
}
preloadNailong();

function drawNailong(ctx, x, y, scale, t, held) {
  ctx.save();
  ctx.translate(x, y);
  const outfit = getOutfit();
  const im = NAILONG_IMGS[outfit];
  const wob = Math.sin(t / 300) * 2;

  // 影子
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath(); ctx.ellipse(0, 6, 34*scale, 8*scale, 0, 0, Math.PI*2); ctx.fill();

  if (_imgsReady && im && im.complete && im.naturalWidth) {
    // 原图绘制：轻微呼吸缩放 + 摇摆，保持抽象搞怪风格
    const breathe = 1 + Math.sin(t/500)*0.02;
    const tilt = Math.sin(t/900)*0.05;
    const h = 105*scale, w = h * im.naturalWidth/im.naturalHeight;
    ctx.translate(wob*0.4, 0);
    ctx.rotate(tilt);
    ctx.scale(breathe, breathe);
    ctx.drawImage(im, -w/2, -h, w, h);
    ctx.rotate(-tilt);
    ctx.scale(1/breathe, 1/breathe);
    // 手里的厨具（图片版角色不自带，游戏性需要时叠加小图标）
    if (held === 'knife') {
      ctx.font = `${Math.round(16*scale)}px serif`;
      ctx.fillText('🔪', 26*scale, -40*scale);
    } else if (held === 'fork') {
      ctx.font = `${Math.round(16*scale)}px serif`;
      ctx.fillText('🍴', 26*scale, -40*scale);
    }
  } else {
    // 图片未加载时的矢量兜底（极简奶龙）
    ctx.scale(scale, scale);
    const bodyGrad = ctx.createRadialGradient(-8, -34, 8, 0, -28, 46);
    bodyGrad.addColorStop(0, '#ffe97a'); bodyGrad.addColorStop(1, '#ffd83d');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-30, -2);
    ctx.bezierCurveTo(-36, -40, -26, -62, 0, -62 + wob*0.3);
    ctx.bezierCurveTo(26, -62, 36, -40, 30, -2);
    ctx.bezierCurveTo(20, 4, -20, 4, -30, -2);
    ctx.fill();
    for (const ex of [-12, 12]) {
      ctx.fillStyle = '#1d2b1f';
      ctx.beginPath(); ctx.arc(ex, -44, 5.5, 0, Math.PI*2); ctx.fill();
    }
  }
  ctx.restore();
}

// ── 换装系统：记忆玩家选择的服装 ──
const OUTFITS = ['chef', 'drumstick', 'fries', 'burger'];
const OUTFIT_NAMES = { chef:'厨师帽', drumstick:'炸鸡腿', fries:'薯条', burger:'汉堡' };
function getOutfit() {
  try { return localStorage.getItem('nailong-outfit') || 'chef'; } catch(e){ return 'chef'; }
}
function setOutfit(o) {
  try { localStorage.setItem('nailong-outfit', o); } catch(e){}
}

// 通用 UI：开始 / 结束 / 重来 覆盖层
function showOverlay(ctx, W, H, state, score, t) {
  ctx.save();
  ctx.fillStyle = 'rgba(30,20,5,0.65)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  if (state === 'ready') {
    ctx.fillStyle = '#fff'; ctx.font = 'bold 40px sans-serif';
    ctx.fillText('🍳 奶龙厨房', W/2, H/2 - 40);
    ctx.font = '20px sans-serif';
    ctx.fillText('按 空格（手机点下方按钮）开始这一关', W/2, H/2 + 10);
    ctx.fillText('←↑→↓ / WASD 移动，空格 取食材 / 出餐', W/2, H/2 + 45);
  } else if (state === 'won') {
    ctx.fillStyle = '#ffe97a'; ctx.font = 'bold 44px sans-serif';
    ctx.fillText('🎉 闯关成功！', W/2, H/2 - 40);
    ctx.fillStyle = '#fff'; ctx.font = '22px sans-serif';
    ctx.fillText('最终得分：' + score, W/2, H/2);
    ctx.fillText('按 R（手机点 ↻）重玩本关', W/2, H/2 + 40);
  } else if (state === 'lost') {
    ctx.fillStyle = '#ff9c8f'; ctx.font = 'bold 44px sans-serif';
    ctx.fillText('😿 时间到！', W/2, H/2 - 40);
    ctx.fillStyle = '#fff'; ctx.font = '22px sans-serif';
    ctx.fillText('得分：' + score + '，差一点点，再来一次！', W/2, H/2);
    ctx.fillText('按 R（手机点 ↻）重来', W/2, H/2 + 40);
  }
  ctx.restore();
}

// 通用键盘输入
function makeInput() {
  const keys = {};
  window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', e => { keys[e.code] = false; });
  return keys;
}

// 移动端触屏虚拟按键：左下十字方向键，右下动作（空格）+ 重开（R）
// 仅在触屏设备上创建；桌面端不受影响
function createTouchControls(keys, hooks) {
  const isTouch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches
    || 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  if (!isTouch) return null;

  const pad = document.createElement('div');
  pad.className = 'touch-pad';
  pad.innerHTML =
    '<div class="tp-dpad">' +
      '<button type="button" class="tp-btn tp-up" data-code="ArrowUp" aria-label="向上">▲</button>' +
      '<button type="button" class="tp-btn tp-left" data-code="ArrowLeft" aria-label="向左">◀</button>' +
      '<button type="button" class="tp-btn tp-down" data-code="ArrowDown" aria-label="向下">▼</button>' +
      '<button type="button" class="tp-btn tp-right" data-code="ArrowRight" aria-label="向右">▶</button>' +
    '</div>' +
    '<div class="tp-actions">' +
      '<button type="button" class="tp-btn tp-restart" data-act="restart" aria-label="重开本关">↻</button>' +
      '<button type="button" class="tp-btn tp-space" data-act="space" aria-label="空格 取食材出餐">空格</button>' +
    '</div>';
  document.body.appendChild(pad);
  document.body.classList.add('has-touch-pad');

  const bind = btn => {
    const press = on => {
      if (btn.dataset.code) keys[btn.dataset.code] = on;
      if (btn.dataset.act === 'space') keys.Space = on;
      btn.classList.toggle('pressed', on);
    };
    const onDown = e => {
      e.preventDefault();
      press(true);
      if (btn.dataset.act === 'space' && hooks.action) hooks.action();
      if (btn.dataset.act === 'restart' && hooks.restart) hooks.restart();
    };
    const onUp = e => {
      e.preventDefault();
      btn.classList.remove('pressed');
      if (btn.dataset.code) keys[btn.dataset.code] = false;
      if (btn.dataset.act === 'space') {
        // 延迟两帧再清除，保证快速轻点时引擎轮询能消费到
        requestAnimationFrame(() => requestAnimationFrame(() => { keys.Space = false; }));
      }
    };
    btn.addEventListener('touchstart', onDown, { passive: false });
    btn.addEventListener('touchend', onUp, { passive: false });
    btn.addEventListener('touchcancel', onUp, { passive: false });
    // 鼠标兜底，方便桌面浏览器调试
    btn.addEventListener('mousedown', onDown);
    btn.addEventListener('mouseup', onUp);
    btn.addEventListener('mouseleave', onUp);
  };
  pad.querySelectorAll('.tp-btn').forEach(bind);

  // 手指在方向键区域滑动时，按当前触到的按钮切换方向
  const dpad = pad.querySelector('.tp-dpad');
  dpad.addEventListener('touchmove', e => {
    e.preventDefault();
    const t = e.changedTouches[0];
    const el = document.elementFromPoint(t.clientX, t.clientY);
    dpad.querySelectorAll('.tp-btn').forEach(b => {
      keys[b.dataset.code] = (b === el);
      b.classList.toggle('pressed', b === el);
    });
  }, { passive: false });

  return pad;
}
