// Scripted play-through check: clicks through campaign -> battle -> move ->
// end turn -> victory -> back to campaign, capturing screenshots and any
// console errors along the way. Run: node tools/playtest.js
const puppeteer = require('puppeteer-core');
const path = require('path');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const URL = 'file:///' + path.join(__dirname, '..', 'index.html').replace(/\\/g, '/');
const QA = path.join(__dirname, '..', 'qa');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({
    executablePath: EDGE,
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--window-size=540,960']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 540, height: 960 });

  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });

  const shot = (name) => page.screenshot({ path: path.join(QA, name) });
  const click = async (x, y) => { await page.mouse.click(x, y); };

  await page.goto(URL);
  await sleep(2500);
  // generated audio loads? (ElevenLabs mp3s under file://)
  const audioCheck = await page.evaluate(() => new Promise((res) => {
    const el = new Audio('assets/audio/music_battle.mp3');
    const t = setTimeout(() => res({ ok: false, why: 'timeout' }), 3000);
    el.onloadedmetadata = () => { clearTimeout(t); res({ ok: true, dur: Math.round(el.duration) }); };
    el.onerror = () => { clearTimeout(t); res({ ok: false, why: 'error' }); };
  }));
  console.log('audio check:', JSON.stringify(audioCheck));
  await shot('t1-campaign.png');
  console.log('campaign loaded');

  // open the first mission -> pre-battle screen
  const card = await page.evaluate(() => {
    const r = campaignCardRect(0);
    return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  });
  await click(card.x, card.y);
  await sleep(800);
  await shot('t2-prebattle.png');
  const pre = await page.evaluate(() => ({
    screen: Game.screen, squad: Game.pre && Game.pre.squad, tier: Game.pre && Game.pre.tier
  }));
  console.log('prebattle:', JSON.stringify(pre));

  // pick CRUSADE tier, then start
  await click(420, 114);
  await sleep(200);
  await click(358, 905);
  await sleep(1200);
  await shot('t3-battle-start.png');
  const sel1 = await page.evaluate(() => B && B.sel && B.sel.type);
  console.log('battle started, selected:', sel1);

  // move the selected unit to a reachable tile
  const dest = await page.evaluate(() => {
    const u = B.sel;
    for (const k of B.moveMap.keys()) {
      if (k === Hex.key(u.c, u.r)) continue;
      const p = Hex.unkey(k);
      if (!unitAt(p.c, p.r)) return { x: Hex.center(p.c, p.r).x, y: Hex.center(p.c, p.r).y, k };
    }
    return null;
  });
  if (dest) {
    await click(dest.x, dest.y);
    await sleep(900);
    const nowAt = await page.evaluate(() => B.sel ? Hex.key(B.sel.c, B.sel.r) : 'deselected');
    console.log('moved to', dest.k, '-> now', nowAt);
  }
  await shot('t3-after-move.png');

  // fire the ability if the selected unit has one ready
  await page.evaluate(() => { if (B.sel && B.sel.cooldown === 0) useAbility(B.sel); });
  await sleep(400);
  await shot('t4-ability.png');

  // end turn, let the enemy phase run
  await click(468, 878);
  await sleep(5000);
  await shot('t5-after-enemy-turn.png');
  const phase = await page.evaluate(() => B.phase + ' turn ' + B.turn);
  console.log('after enemy phase:', phase);

  // force the victory overlay and continue
  await page.evaluate(() => {
    B.units.filter(u => u.side === 'enemy').forEach(u => { u.hp = 0; u.alive = false; });
    checkEnd();
  });
  await sleep(900);
  await shot('t6-victory.png');
  await click(270, 637);   // CONTINUE -> story interlude
  await sleep(900);
  await shot('t7-story.png');
  const storyScreen = await page.evaluate(() => Game.screen);
  console.log('after continue:', storyScreen);
  await click(270, 500);   // TAP TO CONTINUE on the interlude
  await sleep(900);
  await shot('t8-campaign-after.png');
  const state = await page.evaluate(() => ({
    screen: Game.screen, skulls: Game.save.skulls, energy: Game.save.energy,
    tutorialDone: Game.save.tutorialDone, storySeen: Game.save.storySeen
  }));
  console.log('after victory:', JSON.stringify(state));

  // FORGE: buy a supply crate, dismiss reveal, equip the gear
  await click(100, 838);   // FORGE button
  await sleep(900);
  await shot('t9-forge.png');
  const skullsBefore = await page.evaluate(() => Game.save.skulls);
  await click(144, 272);   // supply crate buy button
  await sleep(1500);
  await shot('t10-crate-open.png');
  await click(270, 400);   // dismiss reveal
  await sleep(400);
  const inv = await page.evaluate(() => ({
    skulls: Game.save.skulls, inventory: Game.save.inventory,
    shards: Game.save.shards
  }));
  console.log('crate bought:', JSON.stringify(inv), 'was', skullsBefore);
  if (inv.inventory.length) {
    await click(270, 428);            // select first inventory row
    await sleep(300);
    await shot('t11-equip-pick.png');
    await click(83, 764);             // equip to first owned unit
    await sleep(400);
    const gear = await page.evaluate(() => Game.save.gear);
    console.log('gear equipped:', JSON.stringify(gear));
  }

  // SETTINGS screen
  await click(140, 908);              // BACK
  await sleep(700);
  await click(270, 838);              // SETTINGS button
  await sleep(800);
  await shot('t12-settings.png');
  await click(410, 194);              // cycle music volume
  await sleep(200);
  const settings = await page.evaluate(() => Game.save.settings);
  console.log('settings:', JSON.stringify(settings));

  // HELP + ROSTER screens (previously never captured by this playtest)
  await click(140, 908);                // BACK from settings
  await sleep(700);
  await page.evaluate(() => Game.goto('help'));
  await sleep(900);
  await shot('t13-help.png');
  await page.evaluate(() => Game.goto('roster'));
  await sleep(900);
  await shot('t14-roster.png');

  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
  await browser.close();
})().catch(e => { console.error('PLAYTEST FAILED', e); process.exit(1); });