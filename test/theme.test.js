const { resolveTheme, iconFrames, bar, pie, remain, usageLevel, dot, clockLevel, resetTint, renderUsage, parseUtilization, swarmRank } = require('../theme.js');

let n = 0; const ok = (c, m) => { console.log((c ? 'ok' : 'NOT OK') + ' - ' + m); if (!c) process.exitCode = 1; n++; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + (JSON.stringify(a) === JSON.stringify(b) ? '' : ` (got ${JSON.stringify(a)})`));

const NOW = 1_700_000_000_000;
const sec = (ms) => Math.round((NOW + ms) / 1000);
const H = 3600 * 1000, D = 24 * H;

// presets
eq(resolveTheme({}), { theme: 'default', icon: 'quokka', usageStyle: 'progressBar' }, 'no settings → default');
eq(resolveTheme({ theme: 'compact' }), { theme: 'compact', icon: 'quokka', usageStyle: 'pieChart' }, 'compact preset');
eq(resolveTheme({ theme: 'micro' }), { theme: 'micro', icon: 'none', usageStyle: 'dot' }, 'micro preset');
eq(resolveTheme({ theme: 'bogus', icon: 'bogus', usageStyle: 'bogus' }).theme, 'default', 'unknown theme → default');
ok(resolveTheme({ theme: 'bogus', icon: 'bogus' }).icon === 'quokka', 'unknown icon → theme icon');

// overrides
eq(resolveTheme({ theme: 'micro', icon: 'sparkle' }).icon, 'sparkle', 'icon overrides preset');
eq(resolveTheme({ theme: 'default', usageStyle: 'pieChart' }).usageStyle, 'pieChart', 'usageStyle overrides preset');
eq(resolveTheme({ theme: 'compact', icon: 'auto', usageStyle: 'auto' }).usageStyle, 'pieChart', 'auto keeps the preset');

// icon frames
ok(iconFrames('quokka') === null, 'quokka → use characterFrames');
eq(iconFrames('none'), [], 'none → no frames');
eq(iconFrames('robot'), ['$(hubot)'], 'robot → hubot codicon');

// glyphs
eq(bar(0.5, 8), '████▒▒▒▒', 'bar 50%');
eq(bar(-1, 4), '▒▒▒▒', 'bar clamps below 0');
eq(bar(5, 4), '████', 'bar clamps above 1');
eq(bar(null, 4), '▒▒▒▒', 'bar treats unknown as empty');
eq([0, 0.1, 0.2, 0.5, 0.7, 0.9, 1].map(pie), ['○', '○', '◔', '◑', '◕', '●', '●'], 'pie rounds to the nearest quarter');

// levels
eq([usageLevel(0.1, 0.5, 0.9), usageLevel(0.5, 0.5, 0.9), usageLevel(0.9, 0.5, 0.9), usageLevel(null, 0.5, 0.9)], ['ok', 'warn', 'crit', null], 'usage levels at thresholds');

// remain
eq(remain(sec(-1000), NOW), 'now', 'remain past → now');
eq(remain(sec(12 * 60000), NOW), '12m', 'remain minutes');
eq(remain(sec(H + 23 * 60000), NOW), '1h 23m', 'remain hours');
eq(remain(sec(2 * D + 4 * H), NOW), '2d 4h', 'remain days');

// dots
eq([dot('ok'), dot('warn'), dot('crit'), dot(null)], ['🟢', '🟡', '🔴', '⚪'], 'emoji dot per level');

// clock level (fraction of window left)
eq(clockLevel(sec(1 * H), '5h', NOW), 'ok', '5h: 20% left → ok');
eq(clockLevel(sec(2.5 * H), '5h', NOW), 'warn', '5h: 50% left → warn');
eq(clockLevel(sec(4.5 * H), '5h', NOW), 'crit', '5h: 90% left → crit');
eq(clockLevel(sec(1 * D), '7d', NOW), 'ok', '7d: 1 day left → ok');
eq(clockLevel(sec(6 * D), '7d', NOW), 'crit', '7d: 6 days left → crit');
eq(clockLevel(null, '5h', NOW), null, 'unknown reset → no level');

// render
const u = { u5: 0.52, u7: 0.36, p5: 52, p7: 36, blocked: false, reset5hAt: sec(H), reset7dAt: sec(3 * D) };
const base = { barLen: 8, show7d: true, warnAt: 0.5, critAt: 0.9, now: NOW };
eq(renderUsage('.w', u, { ...base, usageStyle: 'progressBar' }).body, '.w ████▒▒▒▒ 52% · 36%', 'default body unchanged');
eq(renderUsage('.w', u, { ...base, usageStyle: 'pieChart' }).body, '.w ◑ 52% · ◔ 36%', 'compact body');
eq(renderUsage('.w', u, { ...base, usageStyle: 'pieChart', show7d: false }).body, '.w ◑ 52%', 'compact honors show7d');
const m = renderUsage('.w', u, { ...base, usageStyle: 'dot' });
eq(m.body, '.w 🟡🟢 $(clock)$(clock)', 'micro: 5h dot, weekly dot, two clocks');
eq(m.level, 'warn', 'micro level = worse window');
eq(m.tint, null, 'clocks stay the normal (white) color below the limit');
ok(renderUsage('.w', u, { ...base, usageStyle: 'progressBar' }).tint === null, 'no tint outside the dot style');
eq(renderUsage('.w', { ...u, u5: 0.95 }, { ...base, usageStyle: 'dot' }).tint, null, 'critical but not at the limit → still white');
const full7 = { ...u, u7: 1, p7: 100 };
eq(renderUsage('.w', full7, { ...base, usageStyle: 'progressBar' }).body, '.w ████████ 7d reset 3d 0h', 'maxed weekly → reset countdown (bar)');
eq(renderUsage('.w', full7, { ...base, usageStyle: 'pieChart' }).body, '.w ● 7d reset 3d 0h', 'maxed weekly → reset countdown (pie)');
const m7 = renderUsage('.w', full7, { ...base, usageStyle: 'dot' });
eq(m7.body, '.w 🟡🔴 $(clock)$(clock)', 'maxed weekly → red weekly dot');
eq(m7.tint, 'warn', 'maxed weekly, 3 of 7 days left → yellow clocks');
const m5 = renderUsage('.w', { ...u, u5: 1, p5: 100, reset5hAt: sec(40 * 60000) }, { ...base, usageStyle: 'dot' });
eq(m5.body, '.w 🔴🟢 $(clock)$(clock)', 'maxed 5h → red 5h dot');
eq(m5.tint, 'ok', 'maxed 5h, 40m of 5h left → green clocks');
eq(renderUsage('.w', { ...u, blocked: true, reset5hAt: sec(4.5 * H) }, { ...base, usageStyle: 'dot' }).body, '.w 🔴🟢 $(clock)$(clock)', 'blocked → red 5h dot');
eq(renderUsage('.w', { ...u, blocked: true }, { ...base, usageStyle: 'progressBar' }).body, '.w ████████ 5h reset 1h 0m', 'blocked → 5h countdown');
eq(renderUsage('.w', { u5: null, u7: null, p5: null, p7: null }, { ...base, usageStyle: 'progressBar' }).body, '.w ▒▒▒▒▒▒▒▒ ?', 'unknown usage');
eq(renderUsage('.w', { u5: 0.1, u7: null, p5: 10, p7: null }, { ...base, usageStyle: 'dot' }).body, '.w 🟢⚪ $(clock)$(clock)', 'unknown weekly → white dot');

// reset tint: both windows in reset → the more urgent one; unknown reset time → red
eq(resetTint({ u5: 1, u7: 1, reset5hAt: sec(30 * 60000), reset7dAt: sec(6 * D) }, NOW), 'crit', 'both in reset → more urgent (red)');
eq(resetTint({ u5: 1, u7: 1, reset5hAt: sec(30 * 60000), reset7dAt: sec(1 * D) }, NOW), 'ok', 'both in reset, both soon → green');
eq(resetTint({ u5: 1, u7: 0.2, reset5hAt: null }, NOW), 'crit', 'in reset with unknown reset time → red');
eq(resetTint({ u5: 0.2, u7: 0.2 }, NOW), null, 'no window in reset → no tint');

console.log(`\n${n} checks`);

// parseUtilization — headers are fractions, and exceed 1 once the limit is hit
eq(parseUtilization('0.43'), 0.43, 'fraction header parsed as-is');
eq(parseUtilization('1.05'), 1, 'over-limit 1.05 caps at 100% (regression: was shown as 1%)');
eq(parseUtilization('-0.1'), 0, 'negative → 0');
eq(parseUtilization('1.0'), 1, 'exactly at limit');
eq(parseUtilization('0'), 0, 'zero usage');
eq(parseUtilization(undefined), null, 'missing header → null');
eq(parseUtilization('abc'), null, 'garbage → null');

// swarmRank — where should the next agent swarm run?
{
  const o = { now: NOW, buffer: 0.1 };
  const tier = (m, i) => (m.get(i) || {}).tier;
  // soonest weekly reset wins, even with less 5h headroom
  let m = swarmRank([
    { idx: 0, u5: 0.1, u7: 0.2, reset5hAt: sec(4 * H), reset7dAt: sec(5 * D) },
    { idx: 1, u5: 0.6, u7: 0.5, reset5hAt: sec(2 * H), reset7dAt: sec(1 * D) },
  ], o);
  eq([tier(m, 0), tier(m, 1)], ['ok', 'best'], 'nearest-expiring weekly is the pick');
  // weekly resets within 6h tie → more 5h headroom wins
  m = swarmRank([
    { idx: 0, u5: 0.7, u7: 0.2, reset7dAt: sec(1 * D) },
    { idx: 1, u5: 0.1, u7: 0.2, reset7dAt: sec(1 * D + 3 * H) },
  ], o);
  eq([tier(m, 0), tier(m, 1)], ['ok', 'best'], 'weekly tie → more 5h headroom');
  // buffer: 5h or weekly at/over 90% → avoid; blocked → avoid
  m = swarmRank([
    { idx: 0, u5: 0.9, u7: 0.1, reset5hAt: sec(H), reset7dAt: sec(D) },
    { idx: 1, u5: 0.1, u7: 0.95, reset7dAt: sec(D) },
    { idx: 2, u5: 1, u7: 0.4, blocked: true, reset5hAt: sec(H), reset7dAt: sec(D) },
    { idx: 3, u5: 0.3, u7: 0.3, reset7dAt: sec(6 * D) },
  ], o);
  eq([0, 1, 2, 3].map((i) => tier(m, i)), ['avoid', 'avoid', 'avoid', 'best'], 'buffer and rate limit keep profiles off');
  ok(/rate-limited/.test(m.get(2).reason), 'blocked reason says rate-limited');
  // a window whose reset has passed counts as empty (stale data isn't held against it)
  m = swarmRank([{ idx: 0, u5: 1, u7: 0.3, blocked: true, reset5hAt: sec(-60 * 1000), reset7dAt: sec(D) }], o);
  eq(tier(m, 0), 'best', 'passed 5h reset → eligible again');
  // nothing eligible → no green; unknown usage → no opinion
  m = swarmRank([{ idx: 0, u5: 0.95, u7: 0.1 }, { idx: 1, u5: null, u7: null }], o);
  eq([tier(m, 0), tier(m, 1)], ['avoid', undefined], 'all in buffer → no pick; unknown skipped');
  // unknown weekly resets tie with each other (5h headroom decides), and rank after known ones
  m = swarmRank([
    { idx: 0, u5: 0.5, u7: 0.1 }, { idx: 1, u5: 0.2, u7: 0.1 }, { idx: 2, u5: 0.8, u7: 0.1, reset7dAt: sec(6 * D) },
  ], o);
  eq([tier(m, 2), tier(m, 1), tier(m, 0)], ['best', 'ok', 'ok'], 'known weekly reset outranks unknown');
  eq(swarmRank([], o).size, 0, 'no accounts → empty');
  eq(swarmRank([{ idx: 0, u5: 0.85, u7: 0.1 }], { now: NOW, buffer: 0.2 }).get(0).tier, 'avoid', 'buffer is configurable');
}
