// v11.0 "AAJ KA KAAM" - today's job. One short job (1-3 minutes) picked from the date, so it changes every day:
// a CHASE, a DELIVERY, a PICKPOCKET or a RACE, each with 3 places. A small cash reward. Unlocks after mission 5.
// It is not a story mission (id 0): it never changes the story progress, stars or best times.
import * as K from './mkit.js';
import { checkpoints } from './kit11.js';

const PI = Math.PI;
export const DAILY_ID = 0;
export const DAILY_UNLOCK = 6;   // save.unlocked >= 6 = mission 5 passed

// Local date "2026-11-29" and a day number (the same all day on this phone).
export function todayKey(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function dayNumber(d = new Date()) { return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); }

const TYPES = ['chase', 'delivery', 'pickpocket', 'race'];
const NAMES = {
  chase: ['Chain Snatcher', 'Phone Thief', 'Bag Snatcher'],
  delivery: ['Hot Biryani Run', 'Wedding Sweets', 'Medicine Express'],
  pickpocket: ['Seth Ji\'s Wallet', 'The Fat Purse', 'Tourist Trap'],
  race: ['Downtown Dash', 'West Loop', 'Marine Drive Sprint'],
};
const BRIEFS = {
  chase: 'A thief grabbed something from an aunty and ran. Sprint after him, tackle him and give it back.',
  delivery: 'A hot order must reach the customer while it is still hot. Grab the auto and go!',
  pickpocket: 'A rich man with a fat wallet is walking past. Sneak up from BEHIND and lift it.',
  race: 'Sunny set a lap record. Drive through every checkpoint before his time runs out.',
};

// Today's job: { day, key, type, v, reward, title, brief }
export function dailyInfo(d = new Date()) {
  const n = dayNumber(d), type = TYPES[n % 4], v = Math.floor(n / 4) % 3;
  return { day: n, key: todayKey(d), type, v, reward: 400 + (n % 5) * 100, title: NAMES[type][v], brief: BRIEFS[type] };
}

// The mission definition for today (runs like a story mission, without the three acts).
export function dailyDef(H, d = new Date()) {
  const I = dailyInfo(d);
  const { act, say, waitFor, goTo, getIn, countdown, parkedCar } = H;
  const at = (x, z, yaw) => act((g) => { g.placePlayer(x, z, yaw); g.camera3p.snapBehind(); });
  let steps, target = 150;
  if (I.type === 'chase') {
    const R = [
      { from: [6.5, 102], lady: [8, 106], route: [[6.5, 95], [6.5, 60], [6.5, 20], [30, 6.5], [60, 6.5], [68.5, -20], [68.5, -50]] },
      { from: [-81.5, 68], lady: [-80, 72], route: [[-81.5, 60], [-81.5, 20], [-60, 6.5], [-30, 6.5], [-6.5, -20], [-6.5, -50]] },
      { from: [143.5, -68], lady: [142, -72], route: [[143.5, -60], [143.5, -20], [120, -6.5], [90, -6.5], [81.5, 20], [81.5, 50]] },
    ][I.v];
    const thing = ['gold chain', 'phone', 'handbag'][I.v];
    steps = () => [
      at(R.from[0], R.from[1] + 6, PI),
      act((g, m) => { const p = K.person(g, m, R.lady[0], R.lady[1], 0, 'f_salwar', { gesture: 'talk' }); p.calm = true; m.vars.lady = p; }),
      say([['AUNTY', `Chor! Chor! He took my ${thing}!`]]),
      K.footChase('thief', R.route, 'Catch the thief: sprint after him and tackle him', { from: R.route[0], speed: 4.4, lose: 70, lost: 'The thief got away' }),
      act((g, m) => { const r = m.vars.thief; m.vars.loot = m.track(g.pickups.spawn('gold', r.x + 1, r.z, { auto: true, car: false })); }),
      waitFor(`Grab the ${thing} he dropped`, (g, m) => { const c = m.vars.loot; m.marker(c.x, c.z, 1.2, true); return c.taken; }),
      goTo(R.lady[0], R.lady[1], 2.2, `Run back and give the ${thing} to the aunty`, { foot: true }),
      say([['AUNTY', 'Jeete raho, beta! God bless you!']]),
    ];
    target = 120;
  } else if (I.type === 'delivery') {
    const R = [
      { from: [6.4, 40], ride: [2.25, 46, PI], to: [150, -225], who: 'RAJU\'S BIRYANI' },
      { from: [-145.5, -96], ride: [-147.75, -90, 0], to: [75, 75], who: 'HALWAI SWEETS' },
      { from: [116, -81.5], ride: [112, -77.75, -PI / 2], to: [-75, 150], who: 'CITY MEDICALS' },
    ][I.v];
    const len = Math.abs(R.to[0] - R.from[0]) + Math.abs(R.to[1] - R.from[1]), T = Math.round(len / 11 + 25);
    steps = () => [
      at(R.from[0], R.from[1], 0),
      act((g, m) => { parkedCar(g, m, 'auto', 0x2f9e44, R.ride[0], R.ride[1], R.ride[2], 'ride'); const p = K.person(g, m, R.from[0] + 1.5, R.from[1], -PI / 2, 'm_kurta', { gesture: 'talk' }); p.calm = true; }),
      say([[R.who, 'Order ready! Customer is waiting - hot, hot, hot!']]),
      getIn('ride', 'Get on the delivery auto (walk up, tap ENTER)'),
      act((g, m) => { g.hud.showBig('DELIVER IT HOT!', '#2ecc71', 1.6); }),
      goTo(R.to[0], R.to[1], 6, 'Deliver the order to the customer (yellow marker)', { car: true, carText: 'Get back on the auto (walk up, tap ENTER)' }),
      act((g, m) => { m.timeLeft = null; g.hud.showBig('DELIVERED - STILL HOT!', '#4dff66', 1.6); }),
      say([['CUSTOMER', 'Wah! Five stars for you, bhaiya!']]),
    ];
    target = T;
  } else if (I.type === 'pickpocket') {
    const R = [
      { me: [10, -233.5, -PI / 2], at: [24, -233.5], walk: [[24, -233.5], [64, -233.5], [24, -233.5]] },
      { me: [6.5, 52, 0], at: [6.5, 62], walk: [[6.5, 62], [6.5, 100], [6.5, 62]] },
      { me: [-48, -68.5, PI / 2], at: [-40, -68.5], walk: [[-40, -68.5], [-8, -68.5], [-40, -68.5]] },
    ][I.v];
    steps = () => [
      at(R.me[0], R.me[1], R.me[2]),
      K.pickpocket([{ at: R.at, yaw: 0, rig: 'm_office', name: 'Seth Dhanraj', job: 'Rich businessman', cash: 900, walk: R.walk, alert: true }],
        'Lift the rich man\'s fat wallet - sneak up from BEHIND and tap ROB', { failOnCaught: 'He caught you! Better luck tomorrow' }),
      goTo(R.me[0], R.me[1], 3, 'Walk away calmly (yellow marker)', { foot: true }),
    ];
    target = 120;
  } else {
    const R = [
      { car: [0, 12, PI], cps: [[0, -75, 10], [75, -75, 10], [75, 0, 10], [8, 0, 10]], T: 55 },
      { car: [12, 0, -PI / 2], cps: [[-75, 0, 10], [-75, 75, 10], [0, 75, 10], [0, 8, 10]], T: 55 },
      { car: [190, -222.75, -PI / 2], cps: [[100, -225, 10], [0, -225, 10], [-100, -225, 10], [-150, -150, 10]], T: 50 },
    ][I.v];
    steps = () => [
      act((g, m) => {
        g.raceGo = false; g.raceHold = true;
        const c = parkedCar(g, m, 'sports', 0xef476f, R.car[0], R.car[1], R.car[2], 'car');
        g.placePlayer(R.car[0] + 2.5, R.car[1], R.car[2]); g.driving.enter(c); g.camera3p.snapBehind();
      }),
      say([['SUNNY (phone)', `My record: ${R.T} seconds. Beat it and the prize is yours!`]]),
      countdown(),
      act((g, m) => { m.vars.t0 = m.elapsed; }),
      checkpoints({ car: true, text: 'Beat Sunny\'s record: drive through every checkpoint', cps: R.cps.map(([x, z, r], i) => [x, z, r, i === R.cps.length - 1 ? 'FINISH' : `GATE ${i + 1}`]) }),
      act((g, m) => { const s = Math.round(m.elapsed - (m.vars.t0 || 0)); g.hud.showBig(s <= R.T ? `NEW RECORD! ${s} s` : `FINISHED · ${s} s (record ${R.T} s)`, '#ffc531', 1.8); }),
    ];
    target = R.T - 12;
  }
  return {
    id: DAILY_ID, daily: true, title: `Aaj ka Kaam: ${I.title}`, brief: I.brief, atmo: 'day', target,
    reward: I.reward, next: 'Come back tomorrow for a new job!', intro: null, steps,
  };
}
