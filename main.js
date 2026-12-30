// GSAP 從 CDN 載入；載不到時所有互動仍可用，只是沒有動畫。
const G = window.gsap;
const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
const instant = () => !G || reduceMQ.matches;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

if (G) G.registerPlugin(window.ScrollTrigger);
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

// 打開：白色底板從左側文字卡直接變成彈窗大小；關閉時縮回那張卡
// 變形的是一層獨立底板（量位置和大小，不用 scale），圓角不會被拉歪，內容也不會被拉伸
const sheet = document.createElement('div');
sheet.className = 'sheet';
sheet.hidden = true;
document.body.append(sheet);
const box = r => ({ left: r.left, top: r.top, width: r.width, height: r.height });
let morph; // 正在跑的底板動畫；開下一個之前整條停掉，舊的收尾不會把新的底板藏起來

function flip(card, change) {
  const opening = !card.classList.contains('is-open');
  if (instant() || (!opening && !card._body)) return change(); // 開的時候是減少動態，沒記到卡片位置，就直接關
  if (morph) morph.progress(1).kill(); // 先讓上一段跑完收尾（清掉 is-morphing），再開始新的
  G.killTweensOf(sheet);
  if (opening) {
    const row = card.getBoundingClientRect();
    const from = $('.card-body', card).getBoundingClientRect();
    card._body = { dx: from.left - row.left, dy: from.top - row.top, width: from.width, height: from.height }; // 關閉時縮回同一張卡
    change();
    const to = card.getBoundingClientRect();
    card.classList.add('is-morphing'); // 底板負責白底，彈窗本身先透明
    sheet.hidden = false;
    morph = G.timeline({ onComplete: () => { card.classList.remove('is-morphing'); sheet.hidden = true; } })
      .fromTo(sheet, { ...box(from), borderRadius: 20, boxShadow: '0 1px 2px rgba(31,27,36,.06)' }, { ...box(to), borderRadius: 14, boxShadow: '0 24px 60px rgba(31,27,36,.16)', duration: .42, ease: 'power3.out', clearProps: 'boxShadow' });
    G.fromTo($$('.card-body > *, .card-more > *, .card-close', card), { opacity: 0, y: 14 }, // 整塊一起出現，不會先露出空框
      { opacity: 1, y: 0, duration: .3, ease: 'power2.out', stagger: .04, delay: .12, clearProps: 'opacity,transform' });
  } else {
    const from = card.getBoundingClientRect();
    const ph = placeholder.getBoundingClientRect(), b = card._body; // 那張卡原本的位置
    const back = { left: ph.left + b.dx, top: ph.top + b.dy, width: b.width, height: b.height };
    card.classList.add('is-morphing');
    sheet.hidden = false;
    G.set(sheet, { ...box(from), borderRadius: 14, opacity: 1 });
    G.to(card, { opacity: 0, duration: .15 });
    // 先把那一排放回原位，底板邊縮回去邊變透明，那一排就從底板裡露出來
    morph = G.timeline({ onComplete: () => { sheet.hidden = true; G.set(sheet, { clearProps: 'opacity' }); } })
      .add(() => { change(); card.classList.remove('is-morphing'); G.killTweensOf(card, 'opacity'); G.set(card, { clearProps: 'opacity' }); }, .15) // 被提前跑完時，淡出也要一起停
      .to(sheet, { ...box(back), borderRadius: 20, duration: .36, ease: 'power3.out' })
      .to(sheet, { opacity: 0, duration: .3, ease: 'power1.in' }, '<.06');
  }
}

// Stage the focus：其他卡片變暗退後
function dimOthers(on) {
  const others = $$('.card').filter(c => c !== openCard);
  if (instant()) return grid.classList.toggle('has-open', on);
  G.to(others, on ? { opacity: .35, scale: .97, duration: .3, ease: 'power2.out' }
                  : { opacity: 1, scale: 1, duration: .25, ease: 'power2.out', clearProps: 'opacity,transform' });
}

function openWork(card) {
  if (openCard || card.classList.contains('is-open')) return; // 還在播關閉動畫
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
  const ph = placeholder; // 關閉動畫播完才移除，期間若又打開別張，不會刪錯
  const toggle = $('.card-toggle', card);
  flip(card, () => {
    card.classList.remove('is-open');
    card.removeAttribute('role');
    card.removeAttribute('aria-modal');
    ph.remove();
    toggle.focus({ preventScroll: true }); // 彈窗裡的「看全部」是隱藏的，回到那一排才能聚焦
  });
  dimOthers(false);
  toggle.setAttribute('aria-expanded', 'false');
  if (instant()) backdrop.hidden = true;
  else G.to(backdrop, { opacity: 0, duration: .2, onComplete: () => { backdrop.hidden = true; } });
  document.documentElement.style.overflow = '';
  // 關閉後游標通常正好停在某張卡上：先不放大，等滑鼠再動才恢復 hover，三張才會一樣大
  grid.classList.add('calm');
  setTimeout(() => addEventListener('pointermove', () => grid.classList.remove('calm'), { once: true }), 450);
  openCard = null;
}

grid.addEventListener('click', e => {
  if (e.target.closest('.card-close')) return closeWork();
  const toggle = e.target.closest('.card-toggle') || e.target.closest('.card:not(.is-open) .card-side'); // 點手機截圖也能打開
  if (toggle) openWork(toggle.closest('.card'));
});
backdrop.addEventListener('click', closeWork);
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (openCard) closeWork(); else closeMenu();
});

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
    getSelection().selectAllChildren($('.mail-text')); // 先幫忙選好，使用者只要按複製
    copyText.textContent = '請手動複製';
    copyStatus.textContent = '無法存取剪貼簿，請手動選取 email';
  }
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => {
    copyBtn.classList.remove('is-swapped');
    copyText.textContent = '點一下複製';
  }, 1800);
});

/* ---------- 只在允許動畫時：遮罩揭露、時間軸、磁吸按鈕 ---------- */
if (G) {
  const mm = G.matchMedia();

  mm.add('(prefers-reduced-motion: no-preference)', () => {
    // Hero 開場：名字逐字升起，一道波浪放大掃過，接著依閱讀順序帶出 職稱 → 標語 → 按鈕 → 30 秒認識我 → 往下看作品
    const name = $('.hero-name');
    name.setAttribute('aria-label', name.textContent.replace(/\s+/g, ' ').trim());
    const chars = [];
    $$('.mask > span', name).forEach(line => {
      const text = line.textContent;
      line.textContent = '';
      line.setAttribute('aria-hidden', 'true'); // 拆成單字後螢幕閱讀器改讀 h1 的 aria-label
      for (const c of text) {
        if (c === ' ') { line.append(' '); continue; }
        const ch = document.createElement('span');
        ch.className = 'ch';
        ch.textContent = c;
        line.append(ch);
        chars.push(ch);
      }
    });
    const wave = () => G.to(chars, {
      keyframes: [{ scale: 1.18, yPercent: -8, duration: .22, ease: 'power2.out' }, { scale: 1, yPercent: 0, duration: .35, ease: 'power2.inOut' }],
      stagger: .05, transformOrigin: '50% 100%',
    });
    const intro = G.timeline({ delay: .1 })
      .from(chars, { yPercent: 110, duration: .6, ease: 'power4.out', stagger: .035 })
      .from('.avatar', { opacity: 0, scale: .92, duration: .45, ease: 'power2.out' }, 0)
      .set('.hero-name .mask', { overflow: 'visible' }) // 放大時字會超出遮罩，揭露完才放開
      .add(wave())
      .from('.hero-job, .hero-tagline', { opacity: 0, y: 8, duration: .4, ease: 'power2.out' }, .45) // 跟名字一起出現，不等波浪播完
      .from('.hero-cta', { opacity: 0, y: 8, duration: .35, ease: 'power2.out' }, '>-.2')
      .from('.facts li', { opacity: 0, x: -8, duration: .35, stagger: .07, ease: 'power2.out' }, '>-.1')
      .from('.scroll-cue', { opacity: 0, duration: .3 }, 1.5)
      .to('.scroll-cue svg', { y: 4, duration: .35, ease: 'power1.inOut', yoyo: true, repeat: 5 }); // 彈三下就停

    // 只在看得到時播放的循環動畫
    // 捲到時播一次就停在結果；之後由示範按鈕重播，不再自己一直循環
    // 只在看得到時播放的循環動畫
    const loopWhenVisible = (trigger, tl) => {
      window.ScrollTrigger.create({
        trigger, start: 'top bottom', end: 'bottom top',
        onToggle: self => (self.isActive ? tl.play() : tl.pause()),
      });
    };

    // 作品插圖
    const chat = $('.illo-chat');
    if (chat) {
      const q = $('.q', chat), a = $('.a', chat);
      const tl = G.timeline({ paused: true, repeat: -1, repeatDelay: .3 })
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
        .to([q, a], { opacity: 0, duration: .3 }, '+=3'); // 完整畫面多停一會，空白只留一瞬間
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
    return () => { tl.classList.remove('tl-anim'); };
  });

  // 磁吸按鈕：只給有游標的裝置
}

