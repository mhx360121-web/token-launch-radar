// The token radar's model (radar-2): one snapshot of the protocol universe in, one ranked board out.
//
// The board covers every slug in the snapshot's watchlist (the floor, never a ceiling) and adds
// pre-token protocols below the watchlist floor: the early rows the radar exists to find. A protocol
// is pre-token when its record carries no token (no market cap, no CoinGecko id, no symbol); the
// snapshot's live-token protocols are kept apart and shown at the market's own values, never mixed
// into the ranked board.
//
// Implied value is a comparables model, and every input is a figure in the snapshot:
//
//   multiple   = the median market-cap / TVL of the category's already-tokenised protocols
//                (a category with fewer than MIN_COMPS priced peers uses the market-wide median;
//                the result is clamped to [MULT_FLOOR, MULT_CAP] so one thin category cannot
//                dominate the board)
//   growth     = clamp(change_7d, -60, 120) per cent;  growthMult = 1 + (growth / 100) x 0.5
//   maturity   = 0.7 + min(age_days, 1095) / 1095 x 0.3   (age unknown: 365 days)
//   chains     = 1 + 0.02 x min(chains - 1, 5)            (a wider footprint, a wider launch market)
//   implied    = max(1, round(tvl_usd x multiple x growthMult x maturity x chains))
//
// Launch probability is a second, separate model: the chance the protocol issues a token within
// twelve months of the snapshot. It is an additive score over five signals the snapshot carries —
// the share of the protocol's category peers that already trade a token, its TVL scale, how long
// it has run with no token (seasoned, but not so long that "no token" reads as a design choice),
// its seven-day momentum and its chain footprint — clamped to [0.03, 0.95] and stated per row,
// with every contribution shown in the dashboard's detail view. Expected value is the product:
// probability x implied value, the figure a farmer's time is actually chasing.
//
// No protocol name is ever special-cased: the same two functions score every row.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them. */
export interface ModelConstants {
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
  chain_step: number;
  chain_max_extra: number;
  mult_floor: number;
  mult_cap: number;
  min_comps: number;
  prob_base: number;
  prob_min: number;
  prob_max: number;
}

export const MODEL: ModelConstants = {
  growth_weight: 0.5,
  growth_floor: -60,
  growth_cap: 120,
  maturity_floor: 0.7,
  maturity_range: 0.3,
  maturity_days: 1095,
  unknown_age_days: 365,
  chain_step: 0.02,
  chain_max_extra: 5,
  mult_floor: 0.03,
  mult_cap: 2.5,
  min_comps: 3,
  prob_base: 0.16,
  prob_min: 0.03,
  prob_max: 0.95,
};

/** The model's version label: the dashboard names it and the rules quote it. */
export const MODEL_VERSION = 'radar-2';

/** How many pre-token protocols below the watchlist floor the early radar carries, by TVL. */
export const EARLY_ROWS = 160;

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 24;

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  launch_probability: number;
  expected_value_usd: number;
  model: {
    category_multiple: number;
    category_comps: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    chain_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The probability model's contributions for one row, as the detail view shows them. */
export interface ProbParts {
  base: number;
  category: number;
  scale: number;
  age: number;
  growth: number;
  chains: number;
}

/** The dashboard's compact view of one row, with farm plans generated in the page. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  launch_probability: number;
  expected_value_usd: number;
  category_multiple: number;
  category_comps: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  chain_multiplier: number;
  on_watchlist: boolean;
  prob: ProbParts;
  why: string;
}

/** A live-token protocol: it already trades, so the board shows the market's own value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** One category's comparables: what the market pays per dollar of TVL, and how often it tokenises. */
export interface CategoryStat {
  category: string;
  protocols: number;
  comps: number;
  multiple: number | null;
  token_rate: number;
}

/** Everything the dashboard needs: the board, the live set, the categories and the model it runs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  global_multiple: number;
  implied_total_usd: number;
  expected_total_usd: number;
  median_probability: number;
  categories: CategoryStat[];
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;
const round3 = (n: number): number => Math.round(n * 1e3) / 1e3;
const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

/** The median of a non-empty list. */
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Whether a protocol is one the board may rank: pre-token, not an exchange, not a versioned pool. */
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && p.category !== 'CEX' && !VERSIONED.test(p.name);
}

/**
 * The comparables table: for every category, the priced peers (a token with a market cap and a TVL),
 * the median multiple they trade at, and the share of the category that already has a token. Built
 * once from the whole snapshot; every row's multiple and category signal read from it.
 */
export function categoryStats(snapshot: Snapshot): Map<string, CategoryStat> {
  const key = (c: string | null): string => c ?? 'Other';
  const totals = new Map<string, number>();
  const tokenised = new Map<string, number>();
  const multiples = new Map<string, number[]>();
  for (const p of snapshot.protocols) {
    const k = key(p.category);
    totals.set(k, (totals.get(k) ?? 0) + 1);
    if (!isPreToken(p)) tokenised.set(k, (tokenised.get(k) ?? 0) + 1);
    if (!isPreToken(p) && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0) {
      const list = multiples.get(k) ?? [];
      list.push(p.mcap_usd / p.tvl_usd);
      multiples.set(k, list);
    }
  }
  const stats = new Map<string, CategoryStat>();
  for (const [k, n] of totals) {
    const comps = multiples.get(k) ?? [];
    stats.set(k, {
      category: k,
      protocols: n,
      comps: comps.length,
      multiple: comps.length > 0 ? median(comps) : null,
      token_rate: (tokenised.get(k) ?? 0) / n,
    });
  }
  return stats;
}

/** The market-wide median multiple: the fallback for categories with too few priced peers. */
export function globalMultiple(snapshot: Snapshot): number {
  const all: number[] = [];
  for (const p of snapshot.protocols) {
    if (!isPreToken(p) && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0) all.push(p.mcap_usd / p.tvl_usd);
  }
  return all.length > 0 ? median(all) : 0.2;
}

/** The multiple one protocol is valued at: its category's median, or the market's when comps are thin. */
export function multipleFor(p: SnapshotProtocol, stats: Map<string, CategoryStat>, globalMult: number, model: ModelConstants): { multiple: number; comps: number } {
  const stat = stats.get(p.category ?? 'Other');
  // The multiple is rounded to 4 places before it is used, so the figure the dashboard carries
  // per row is the exact figure the implied value was computed from: the page can recompute
  // a row's implied value from data.js alone and land on the board's number to the dollar.
  if (stat !== undefined && stat.multiple !== null && stat.comps >= model.min_comps) {
    return { multiple: round4(clamp(stat.multiple, model.mult_floor, model.mult_cap)), comps: stat.comps };
  }
  return { multiple: round4(clamp(globalMult, model.mult_floor, model.mult_cap)), comps: stat?.comps ?? 0 };
}

/** The growth, maturity and chain multipliers one protocol gets under `model`. */
export function multipliers(protocol: SnapshotProtocol, asOf: string, model: ModelConstants): { growthPct: number; growthMult: number; maturityMult: number; chainMult: number; age: number | null } {
  const age = ageDays(asOf, protocol.listed_at);
  const growthPct = clamp(finite(protocol.change_7d, 0), model.growth_floor, model.growth_cap);
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult = model.maturity_floor + (clamp(ageForModel, 0, model.maturity_days) / model.maturity_days) * model.maturity_range;
  const chainMult = 1 + model.chain_step * Math.min(Math.max(protocol.chains.length - 1, 0), model.chain_max_extra);
  return { growthPct, growthMult, maturityMult, chainMult, age };
}

/** The implied value of one protocol: TVL at its category's market multiple, adjusted. */
export function impliedValue(protocol: SnapshotProtocol, asOf: string, stats: Map<string, CategoryStat>, globalMult: number, model: ModelConstants): { implied: number; multiple: number; comps: number; growthPct: number; growthMult: number; maturityMult: number; chainMult: number; age: number | null } {
  const { multiple, comps } = multipleFor(protocol, stats, globalMult, model);
  const m = multipliers(protocol, asOf, model);
  const implied = Math.max(1, Math.round(protocol.tvl_usd * multiple * m.growthMult * m.maturityMult * m.chainMult));
  return { implied, multiple, comps, ...m };
}

/** The age band's contribution: seasoned scores, ancient holdouts and newborns score less. */
function ageContribution(age: number | null): number {
  if (age === null) return 0;
  if (age < 90) return -0.1;
  if (age < 365) return 0.04;
  if (age <= 1095) return 0.14;
  if (age <= 1825) return 0.04;
  return -0.1;
}

/** The momentum band's contribution from the seven-day TVL change. */
function growthContribution(change: number | null): number {
  if (change === null) return 0;
  if (change >= 20) return 0.06;
  if (change >= 5) return 0.03;
  if (change <= -20) return -0.05;
  return 0;
}

/** The chain footprint's contribution. */
function chainContribution(chains: string[]): number {
  if (chains.length >= 5) return 0.05;
  if (chains.length >= 3) return 0.03;
  if (chains.length === 2) return 0.01;
  return 0;
}

/**
 * The launch probability of one protocol, and the five contributions that make it: the category's
 * tokenisation rate, TVL scale, age band, momentum and chain footprint over a shared base.
 */
export function launchProbability(p: SnapshotProtocol, age: number | null, stats: Map<string, CategoryStat>, model: ModelConstants): { probability: number; parts: ProbParts } {
  const stat = stats.get(p.category ?? 'Other');
  const rate = stat !== undefined ? stat.token_rate : 0.5;
  const parts: ProbParts = {
    base: model.prob_base,
    category: clamp((rate - 0.5) * 0.6, -0.3, 0.3),
    scale: clamp(0.11 * (Math.log10(Math.max(p.tvl_usd, 1)) - 7), -0.06, 0.33),
    age: ageContribution(age),
    growth: growthContribution(p.change_7d),
    chains: chainContribution(p.chains),
  };
  const raw = parts.base + parts.category + parts.scale + parts.age + parts.growth + parts.chains;
  return {
    probability: round3(clamp(raw, model.prob_min, model.prob_max)),
    parts: {
      base: round3(parts.base),
      category: round3(parts.category),
      scale: round3(parts.scale),
      age: round3(parts.age),
      growth: round3(parts.growth),
      chains: round3(parts.chains),
    },
  };
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** One scored protocol, before ranks are assigned. */
interface Scored {
  p: SnapshotProtocol;
  implied: number;
  multiple: number;
  comps: number;
  growthPct: number;
  growthMult: number;
  maturityMult: number;
  chainMult: number;
  age: number | null;
  probability: number;
  parts: ProbParts;
}

/** Score one protocol under the whole model. */
function score(p: SnapshotProtocol, snapshot: Snapshot, stats: Map<string, CategoryStat>, globalMult: number, model: ModelConstants): Scored {
  const v = impliedValue(p, snapshot.as_of, stats, globalMult, model);
  const { probability, parts } = launchProbability(p, v.age, stats, model);
  return { p, implied: v.implied, multiple: v.multiple, comps: v.comps, growthPct: v.growthPct, growthMult: v.growthMult, maturityMult: v.maturityMult, chainMult: v.chainMult, age: v.age, probability, parts };
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug, even one the snapshot no longer carries (it cannot, but
  // the board's coverage is the gate's row and is never gambled on a missing record).
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: pre-token protocols below the watchlist floor, by TVL, capped. Never a replacement
  // for a watchlist row: a chosen protocol stays chosen.
  const early = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && isRankable(p) && p.tvl_usd < snapshot.floor_usd)
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
    .slice(0, EARLY_ROWS);
  for (const p of early) chosen.set(p.slug, p);

  const stats = categoryStats(snapshot);
  const globalMult = globalMultiple(snapshot);
  const scored = [...chosen.values()].map((p) => score(p, snapshot, stats, globalMult, model));
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token' as const,
    age_days: s.age,
    implied_value_usd: s.implied,
    launch_probability: s.probability,
    expected_value_usd: Math.round(s.probability * s.implied),
    model: {
      category_multiple: round4(s.multiple),
      category_comps: s.comps,
      growth_pct: s.growthPct,
      growth_multiplier: round4(s.growthMult),
      maturity_multiplier: round4(s.maturityMult),
      chain_multiplier: round4(s.chainMult),
      age_days: s.age,
    },
    farm_steps: farmSteps(s.p, s.age, s.probability).map(stepText),
  }));
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The category's one action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`;
  if (c.includes('perpetual') || c.includes('derivative')) return `Deposit $${capital} of USDC as margin on ${name} and open one small hedge.`;
  if (c.includes('prediction')) return `Fund $${capital} and place one market position on ${name}.`;
  if (c.includes('curator') || c.includes('allocator')) return `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`;
  if (c.includes('basis')) return `Deposit $${capital} of USDC into ${name}'s basis vault on ${chain} and keep the position open.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/** The urgency line, from the model's own probability band for this protocol. */
function urgencyFor(probability: number): FarmStep {
  if (probability >= 0.5) {
    return {
      text: `Start this week: the radar puts this protocol in its high-probability band, and qualifying history is worth more before a launch is announced than after.`,
      cost: 'nothing but starting earlier',
      time: 'this week',
    };
  }
  if (probability >= 0.3) {
    return {
      text: `Start within the month: the radar reads a real chance of a launch here, and a position opened early compounds more qualifying snapshots than one opened late.`,
      cost: 'nothing but starting earlier',
      time: 'this month',
    };
  }
  return {
    text: `Open the position when you next rebalance: the radar reads a launch here as possible but not near, so patience costs less than gas spent rushing in.`,
    cost: 'nothing but patience',
    time: 'at your next rebalance',
  };
}

/**
 * A protocol's farm plan: seven steps, each an action with a cost and a time. The plan is derived
 * from the protocol's own record (category, chains, TVL, age) and its model probability, never
 * from a hand-written list of names.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null, probability: number): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const action = actionFor(p, capital, chain);
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: action,
      cost: `$${capital} of capital and about $${capital >= 150 ? 8 : 4} of gas`,
      time: '15 minutes to set up',
    },
    urgencyFor(probability),
    {
      text: `Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.`,
      cost: 'about $2 of gas a week',
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: `Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
  ];
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/**
 * Why a row sits where it sits, in one sentence a farmer can act on: the strongest single thing pushing
 * its launch odds up (or holding them down), and the basis its implied value stands on. The dashboard's
 * detail view leads with this, so a reader never has to reverse-engineer the rank from the raw parts.
 */
export function whyRanked(row: BoardRow, parts: ProbParts): string {
  const drivers: [string, number][] = [
    ['its category tokenises often', parts.category],
    ['its TVL scale', parts.scale],
    ['its age band', parts.age],
    ['its seven-day momentum', parts.growth],
    ['its chain footprint', parts.chains],
  ];
  drivers.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  const [label, weight] = drivers[0]!;
  const push = weight >= 0 ? `lifted most by ${label}` : `held back most by ${label}`;
  const basis = row.model.category_comps > 0
    ? `valued at ${row.model.category_multiple.toFixed(2)}x TVL, the median of ${row.model.category_comps} priced peers in its category`
    : 'valued at the market-wide median multiple, its category has no priced peers';
  return `${row.name} is ${push}; ${basis}.`;
}

/** A board row's compact form for data.js, with the farm plan generated in the page. */
export function radarRow(row: BoardRow, watchlist: Set<string>, parts: ProbParts): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    launch_probability: row.launch_probability,
    expected_value_usd: row.expected_value_usd,
    category_multiple: row.model.category_multiple,
    category_comps: row.model.category_comps,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    chain_multiplier: row.model.chain_multiplier,
    on_watchlist: watchlist.has(row.slug),
    prob: parts,
    why: whyRanked(row, parts),
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const stats = categoryStats(snapshot);
  const watchlist = new Set(snapshot.watchlist);
  const early = board.filter((r) => !watchlist.has(r.slug)).length;
  // The probability parts are recomputed per row from the same inputs score() used, so data.js
  // carries exactly the contributions the board's probability was summed from.
  const partsBySlug = new Map<string, ProbParts>();
  {
    const index = bySlug(snapshot.protocols);
    for (const row of board) {
      const p = index.get(row.slug);
      if (p !== undefined) partsBySlug.set(row.slug, launchProbability(p, row.age_days, stats, model).parts);
    }
  }
  const probs = board.map((r) => r.launch_probability).sort((a, b) => a - b);
  const categories = [...stats.values()]
    .filter((s) => s.protocols >= 5)
    .sort((a, b) => b.protocols - a.protocols || (a.category < b.category ? -1 : 1))
    .slice(0, 14)
    .map((s) => ({ ...s, multiple: s.multiple === null ? null : round4(s.multiple), token_rate: round3(s.token_rate) }));
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    global_multiple: round4(globalMultiple(snapshot)),
    implied_total_usd: board.reduce((sum, r) => sum + r.implied_value_usd, 0),
    expected_total_usd: board.reduce((sum, r) => sum + r.expected_value_usd, 0),
    median_probability: probs.length > 0 ? median(probs) : 0,
    categories,
    rows: board.map((row) => radarRow(row, watchlist, partsBySlug.get(row.slug) ?? { base: model.prob_base, category: 0, scale: 0, age: 0, growth: 0, chains: 0 })),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, values, probabilities and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
    if (!(r.launch_probability > 0 && r.launch_probability < 1)) return `${r.slug} has launch probability ${r.launch_probability}`;
    if (!Number.isSafeInteger(r.expected_value_usd) || r.expected_value_usd < 0) return `${r.slug} has expected value ${r.expected_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
