// GSAP 從 CDN 載入；載不到時所有互動仍可用，只是沒有動畫。
const G = window.gsap;
const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
const instant = () => !G || reduceMQ.matches;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

if (G) G.registerPlugin(window.ScrollTrigger, window.Flip);
// 平滑捲動用 JS 做，不放在 CSS：CSS 的 scroll-behavior: smooth 會讓 ScrollTrigger 量錯位置（在頁面中段重新整理後插圖不播放）
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  const target = a && document.querySelector(a.getAttribute('href') === '#' ? 'body' : a.getAttribute('href'));
  if (!target) return;
  e.preventDefault();
  target.scrollIntoView({ behavior: reduceMQ.matches ? 'auto' : 'smooth' });
  history.pushState(null, '', a.getAttribute('href'));
});

/* ---------- Origin-aware menu（常用操作：動畫短，<200ms） ---------- */
const menuBtn = $('.menu-btn');
const menu = $('#mobile-menu');

function openMenu() {
  menu.hidden = false;
  menuBtn.setAttribute('aria-expanded', 'true');
  menuBtn.setAttribute('aria-label', '關閉選單');
  if (instant()) return;
  const b = menuBtn.getBoundingClientRect();
  const m = menu.getBoundingClientRect();
  G.fromTo(menu,
    { opacity: 0, scale: .85, transformOrigin: `${b.left + b.width / 2 - m.left}px ${b.top + b.height / 2 - m.top}px` },
    { opacity: 1, scale: 1, duration: .18, ease: 'power2.out', overwrite: true });
}

function closeMenu() {
  if (menu.hidden) return;
  menuBtn.setAttribute('aria-expanded', 'false');
  menuBtn.setAttribute('aria-label', '開啟選單');
  if (instant()) { menu.hidden = true; return; }
  G.to(menu, { opacity: 0, scale: .95, duration: .12, ease: 'power2.in', overwrite: true, onComplete: () => { menu.hidden = true; } });
}

menuBtn.addEventListener('click', () => (menu.hidden ? openMenu() : closeMenu()));
menu.addEventListener('click', e => { if (e.target.closest('a')) closeMenu(); });
document.addEventListener('pointerdown', e => {
  if (!menu.hidden && !menu.contains(e.target) && !menuBtn.contains(e.target)) closeMenu();
});
matchMedia('(min-width: 721px)').addEventListener('change', e => { if (e.matches) closeMenu(); });

/* ---------- 導覽標出目前所在區塊（原生，不依賴 GSAP） ---------- */
const navLinks = $$('.nav a, .mobile-menu a');
const spy = new IntersectionObserver(entries => {
  entries.forEach(({ target, isIntersecting }) => {
    if (!isIntersecting) return;
    navLinks.forEach(a => (a.hash === '#' + target.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  });
}, { rootMargin: '-45% 0px -50% 0px' });
$$('main > section').forEach(sec => spy.observe(sec));

/* ---------- Expand the same element + Stage the focus ---------- */
const grid = $('.work-grid');
const backdrop = $('.backdrop');
let openCard = null, placeholder = null;

function setInert(on) {
  [$('.site-header'), $('.site-footer'), ...$$('main > section:not(#work)'), ...$$('.card').filter(c => c !== openCard)]
    .forEach(el => { el.inert = on; });
}

function flip(card, change) {
  if (instant()) { change(); return; }
  const state = window.Flip.getState(card);
  change();
  window.Flip.from(state, { duration: .4, ease: 'power3.inOut', scale: true });
  // 外框變形時內容先隱藏，避免 scale 拉伸文字
  G.fromTo(card.children, { opacity: 0 }, { opacity: 1, duration: .18, delay: .24, overwrite: true });
}

// Stage the focus：其他卡片變暗退後
function dimOthers(on) {
  const others = $$('.card').filter(c => c !== openCard);
  if (instant()) return grid.classList.toggle('has-open', on);
  G.to(others, on ? { opacity: .35, scale: .97, duration: .3, ease: 'power2.out' }
                  : { opacity: 1, scale: 1, duration: .25, ease: 'power2.out', clearProps: 'opacity,transform' });
}

function openWork(card) {
  if (openCard) return;
  openCard = card;
  placeholder = document.createElement('div');
  placeholder.className = 'card-ph';
  placeholder.style.height = card.offsetHeight + 'px';
  // 先收掉 hover 放大再量：GSAP 會把量到的 scale 寫進 transform，關閉後卡片就會一直比較大
  grid.classList.add('calm');
  card.style.transition = 'none';
  card.offsetWidth; // 強制套用，讓 scale 立刻回到 1
  card.style.transition = '';
  flip(card, () => {
    card.before(placeholder);
    card.classList.add('is-open');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
  });
  dimOthers(true);
  $('.card-toggle', card).setAttribute('aria-expanded', 'true');
  backdrop.hidden = false;
  if (!instant()) G.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: .25 });
  document.documentElement.style.overflow = 'hidden';
  setInert(true);
  $('.card-close', card).focus({ preventScroll: true });
}

function closeWork() {
  const card = openCard;
  if (!card) return;
  setInert(false);
  flip(card, () => {
    card.classList.remove('is-open');
    card.removeAttribute('role');
    card.removeAttribute('aria-modal');
    placeholder.remove();
  });
  dimOthers(false);
  const toggle = $('.card-toggle', card);
  toggle.setAttribute('aria-expanded', 'false');
  if (instant()) backdrop.hidden = true;
  else G.to(backdrop, { opacity: 0, duration: .2, onComplete: () => { backdrop.hidden = true; } });
  document.documentElement.style.overflow = '';
  // 關閉後游標通常正好停在某張卡上：先不放大，等滑鼠再動才恢復 hover，三張才會一樣大
  grid.classList.add('calm');
  setTimeout(() => addEventListener('pointermove', () => grid.classList.remove('calm'), { once: true }), 450);
  openCard = null;
  toggle.focus({ preventScroll: true });
}

grid.addEventListener('click', e => {
  if (e.target.closest('.card-close')) return closeWork();
  const toggle = e.target.closest('.card-toggle');
  if (toggle) openWork(toggle.closest('.card'));
});
backdrop.addEventListener('click', closeWork);
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (openCard) closeWork(); else closeMenu();
});

/* ---------- Skills：膠囊滑到哪一組，那組卡片就聚焦（前緣先動、後緣跟上） ---------- */
const tabs = $$('.tabs button');
const skGrid = $('.sk-grid');
const pill = $('.pill');
let edges = { l: 0, r: 0 };
let glide;

function placePill(tab) {
  edges = { l: tab.offsetLeft, r: tab.offsetLeft + tab.offsetWidth };
  pill.style.width = tab.offsetWidth + 'px';
  if (G) G.set(pill, { x: edges.l, scaleX: 1 }); // 交給 GSAP 管 transform，避免快取不同步
  else pill.style.transform = `translateX(${edges.l}px)`;
}

function glideTo(tab) {
  if (instant()) return placePill(tab);
  glide?.kill();
  const from = { ...edges };
  const to = { l: tab.offsetLeft, r: tab.offsetLeft + tab.offsetWidth };
  const base = from.r - from.l;
  pill.style.width = base + 'px';
  const right = to.l > from.l;
  const lag = .07;
  const render = () => G.set(pill, { x: edges.l, scaleX: (edges.r - edges.l) / base });
  glide = G.timeline({ onUpdate: render, onComplete: () => placePill(tab) })
    .to(edges, { r: to.r, duration: .26, ease: 'power3.out' }, right ? 0 : lag)
    .to(edges, { l: to.l, duration: .26, ease: 'power3.out' }, right ? lag : 0);
}

function selectTab(tab) {
  if (tab.getAttribute('aria-pressed') === 'true') return;
  const group = tab.dataset.group;
  tabs.forEach(t => t.setAttribute('aria-pressed', t === tab));
  skGrid.classList.toggle('has-focus', group !== 'all');
  $$('.sk', skGrid).forEach(sk => sk.classList.toggle('is-focus', sk.dataset.group === group));
  glideTo(tab);
}

tabs.forEach(tab => tab.addEventListener('click', () => selectTab(tab)));
// 點卡片本身也能聚焦；再點一次回到全部
skGrid.addEventListener('click', e => {
  const sk = e.target.closest('.sk');
  if (sk) selectTab(tabs.find(t => t.dataset.group === (sk.classList.contains('is-focus') ? 'all' : sk.dataset.group)));
});
const syncPill = () => placePill(tabs.find(t => t.getAttribute('aria-pressed') === 'true'));
document.fonts?.ready.then(syncPill);
syncPill();
addEventListener('resize', () => { glide?.kill(); syncPill(); });

/* ---------- Pulse to confirm：複製 email ---------- */
const copyBtn = $('.copy');
const copyText = $('.copy-text', copyBtn);
const copyStatus = $('#copy-status');
let copyTimer;

copyBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(copyBtn.dataset.copy);
    copyBtn.classList.remove('is-swapped');
    void copyBtn.offsetWidth; // 重新觸發脈衝
    copyBtn.classList.add('is-swapped');
    copyText.textContent = '已複製';
    copyStatus.textContent = 'Email 已複製到剪貼簿';
  } catch {
    getSelection().selectAllChildren($('.contact-mail')); // 先幫忙選好，使用者只要按複製
    copyText.textContent = '請手動複製';
    copyStatus.textContent = '無法存取剪貼簿，請手動選取 email';
  }
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => {
    copyBtn.classList.remove('is-swapped');
    copyText.textContent = '複製 email';
  }, 1800);
});

/* ---------- 只在允許動畫時：遮罩揭露、時間軸、磁吸按鈕 ---------- */
if (G) {
  const mm = G.matchMedia();

  mm.add('(prefers-reduced-motion: no-preference)', () => {
    // Hero 名字：進場一次
    G.from('.hero-name .mask > span', { yPercent: 110, duration: .7, ease: 'power4.out', stagger: .08, delay: .1 });

    // 「30 秒認識我」逐行出現
    G.from('.facts li', { opacity: 0, x: -8, duration: .35, stagger: .06, ease: 'power2.out', delay: .35 });

    // 只在看得到時播放的循環動畫
    const loopWhenVisible = (trigger, tl) => window.ScrollTrigger.create({
      trigger, start: 'top bottom', end: 'bottom top',
      onToggle: self => (self.isActive ? tl.play() : tl.pause()),
    });

    // 作品插圖
    const chat = $('.illo-chat');
    if (chat) {
      const q = $('.q', chat), a = $('.a', chat);
      const tl = G.timeline({ paused: true, repeat: -1, repeatDelay: 1.2 })
        // 提問泡泡出現時放大、橘框亮起，停一下
        .from(q, { opacity: 0, y: 6, duration: .3 })
        .to(q, { scale: 1.06, transformOrigin: '50% 50%', duration: .2, ease: 'back.out(2)' }, '-=.1')
        .to($('.hl', q), { opacity: 1, duration: .2 }, '<')
        .to(q, { scale: 1, duration: .25, ease: 'power2.out' }, '+=.45')
        .to($('.hl', q), { opacity: 0, duration: .25 }, '<')
        .to($('.typing', chat), { opacity: 1, duration: .2 })
        .from($$('.typing circle', chat), { opacity: .2, duration: .3, stagger: .12, repeat: 2, yoyo: true }, '<')
        .to($('.typing', chat), { opacity: 0, duration: .15 })
        // 回覆泡泡出現時放大、橘框亮起，畫完折線後停一下再縮回
        .from(a, { opacity: 0, y: 6, duration: .3 }, '<')
        .to(a, { scale: 1.04, transformOrigin: '50% 50%', duration: .2, ease: 'back.out(2)' }, '-=.1')
        .to($('.hl', a), { opacity: 1, duration: .2 }, '<')
        .from($('.chart', chat), { scaleX: 0, transformOrigin: '0% 50%', duration: .9, ease: 'power2.inOut' })
        .from($('.dot', chat), { scale: 0, transformOrigin: '50% 50%', duration: .25, ease: 'back.out(3)' })
        .to(a, { scale: 1, duration: .25, ease: 'power2.out' }, '+=.5')
        .to($('.hl', a), { opacity: 0, duration: .25 }, '<')
        .to([q, a], { opacity: 0, duration: .3 }, '+=1.4');
      loopWhenVisible(chat, tl);
    }
    const golf = $('.illo-golf');
    if (golf) {
      const phone = $('.phone', golf), detected = $('.detected', golf);
      const tl = G.timeline({ paused: true, repeat: -1, repeatDelay: .3 })
        .set(detected, { opacity: 0 });
      // 正值＝往畫面左邊（上桿），負值＝收桿；arms 繞胸口轉，club 繞雙手轉＝手腕折
      const arms = $('.arms', golf), club = $('.club', golf), ball = $('.ball', golf);
      tl.set(arms, { rotation: 0, svgOrigin: '160 62' })
        .set(club, { rotation: 0, svgOrigin: '160 100' })
        .set(ball, { x: 0, y: 0, opacity: 1 })
        .to(arms, { rotation: 115, duration: .9, ease: 'power1.inOut' }, .3)         // 上桿
        .to(club, { rotation: 130, duration: .7, ease: 'power1.in' }, .45)           // 手腕折到頂點：球桿約與地面平行、指向目標
        .to(arms, { rotation: 0, duration: .32, ease: 'power3.in' }, '+=.12')         // 下桿：加速
        .to(club, { rotation: 0, duration: .36, ease: 'power4.in' }, '<')             // 釋放：球桿最後才甩直
        .to(ball, { x: 70, y: -60, opacity: 0, duration: .5, ease: 'power2.out' })    // 擊球
        .to(arms, { rotation: -125, duration: .6, ease: 'power2.out' }, '<')          // 收桿
        .to(club, { rotation: -110, duration: .6, ease: 'power2.out' }, '<')
        .fromTo($('.scan', golf), { y: 0 }, { y: 140, duration: 2.6, ease: 'none' }, 0)
        // 掃描完成＝偵測到姿勢：手機放大、橘框亮起、關節點亮，停一下再恢復
        .to(phone, { scale: 1.05, transformOrigin: '50% 50%', duration: .2, ease: 'back.out(2)' })
        .to($('.hl', phone), { opacity: 1, duration: .2 }, '<')
        .to(detected, { opacity: 1, duration: .2 }, '<')
        .fromTo($$('.joint', golf), { scale: 1, transformOrigin: '50% 50%' }, { scale: 1.6, duration: .2, stagger: .04, yoyo: true, repeat: 1 }, '<')
        .to(phone, { scale: 1, duration: .25, ease: 'power2.out' }, '+=.15')
        .to($('.hl', phone), { opacity: 0, duration: .25 }, '<')
        .to(detected, { opacity: 0, duration: .25 }, '<')
        .to([arms, club], { rotation: 0, duration: .5, ease: 'power1.inOut' }, '<')  // 回到準備姿勢
        .set(ball, { x: 0, y: 0 })
        .to(ball, { opacity: 1, duration: .2 });
      loopWhenVisible(golf, tl);
    }
    const bots = $('.illo-bots');
    if (bots) {
      // 小球在節點間逐站移動（中心都藏在卡片後面）；每到一站，那張卡放大、橘框亮起、停一下再恢復
      const nodes = $$('.node', bots);
      const pkt = $('.pkt', bots);
      const stops = [-28, 52, 132, 212]; // 小球 x 位移 → 策略 / 抓資料 / 檢查 / 通知 卡片中心
      const extras = [
        () => G.fromTo($('.cross', bots), { scale: 1, transformOrigin: '50% 50%' }, { scale: 1.8, duration: .2, yoyo: true, repeat: 1 }), // 均線交叉點
        () => G.fromTo($('.hand', bots), { rotation: 0, svgOrigin: '120 96' }, { rotation: 360, duration: .6, ease: 'power2.inOut' }),  // 每 5 分鐘
        () => G.fromTo($('.tick', bots), { scale: 0, transformOrigin: '50% 50%' }, { scale: 1, duration: .35, ease: 'back.out(3)' }),   // 符合條件
        () => G.fromTo($('.ring', bots), { opacity: 0, scale: .6, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1.2, duration: .3, yoyo: true, repeat: 1 }),
      ];
      const tl = G.timeline({ paused: true, repeat: -1, repeatDelay: .4 }).set(pkt, { x: stops[0] });
      nodes.forEach((node, i) => {
        if (i) tl.to(pkt, { x: stops[i], duration: .55, ease: 'power1.inOut' }, '-=.2'); // 上一張卡縮回時就出發
        tl.to(node, { scale: 1.08, transformOrigin: '50% 50%', duration: .2, ease: 'back.out(2)' }, i ? '-=.08' : 0)
          .to($('.hl', node), { opacity: 1, duration: .2 }, '<');
        if (extras[i]) tl.add(extras[i](), '<');
        tl.to(node, { scale: 1, duration: .25, ease: 'power2.out' }, '+=.45')
          .to($('.hl', node), { opacity: 0, duration: .25 }, '<');
      });
      loopWhenVisible(bots, tl);
    }

    // 區塊標題：遮罩揭露（只有標題，不做整區 fade-up）
    $$('.sec-head .mask > span').forEach(el => {
      G.from(el, { yPercent: 110, duration: .6, ease: 'power3.out', scrollTrigger: { trigger: el.closest('.sec-head'), start: 'top 85%', once: true } });
    });

    // 時間軸：進度線跟著捲動，節點經過時點亮
    const tl = $('.tl');
    tl.classList.add('tl-anim');
    G.fromTo('.tl-progress', { scaleY: 0 }, {
      scaleY: 1, ease: 'none',
      scrollTrigger: { trigger: '.tl-wrap', start: 'top 70%', end: 'bottom 70%', scrub: .4 },
    });
    $$('li', tl).forEach(li => {
      window.ScrollTrigger.create({ trigger: li, start: 'top 70%', toggleClass: 'is-on' });
    });
    return () => tl.classList.remove('tl-anim');
  });

  // 磁吸按鈕：只給有游標的裝置
  mm.add('(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)', () => {
    const cleanups = $$('.magnetic').map(btn => {
      const label = $('.btn-label', btn);
      const q = (el, prop) => G.quickTo(el, prop, { duration: .35, ease: 'power3.out' });
      const bx = q(btn, 'x'), by = q(btn, 'y'), br = q(btn, 'rotation');
      const lx = q(label, 'x'), ly = q(label, 'y'), lr = q(label, 'rotation');
      let rect;
      const enter = () => { rect = btn.getBoundingClientRect(); }; // 進入時快取，避免位移後回饋迴圈
      const move = e => {
        rect ||= btn.getBoundingClientRect();
        const dx = e.clientX - (rect.left + rect.width / 2);
        const dy = e.clientY - (rect.top + rect.height / 2);
        bx(dx * .22); by(dy * .3); br(dx * .03);
        lx(dx * .12); ly(dy * .16); lr(dx * .06); // 文字傾斜幅度比按鈕大
      };
      const leave = () => { rect = null; [bx, by, br, lx, ly, lr].forEach(f => f(0)); };
      btn.addEventListener('pointerenter', enter);
      btn.addEventListener('pointermove', move);
      btn.addEventListener('pointerleave', leave);
      return () => {
        btn.removeEventListener('pointerenter', enter);
        btn.removeEventListener('pointermove', move);
        btn.removeEventListener('pointerleave', leave);
      };
    });
    return () => cleanups.forEach(f => f());
  });
}
