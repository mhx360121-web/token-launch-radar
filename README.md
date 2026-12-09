# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/mhx360121-web/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/mhx360121-web/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Launch Radar (model **radar-2**) reads a sealed DefiLlama snapshot of 758 protocols and ranks the 200 that record no token yet — the full 40-protocol watchlist (≥ $50M TVL, no token on record) plus 160 early-radar rows below that floor — by what their token launch would be worth and how likely it is to happen.

**Implied value is a comparables model.** Each pre-token protocol is valued at the median market-cap / TVL multiple of its category's already-tokenised peers in the same snapshot (the market-wide median, 0.21x, where a category has fewer than three priced peers), adjusted for seven-day TVL growth, for how long the protocol has run with no token, and for its chain footprint.

**Launch odds are a second model.** An additive score over five snapshot signals — the category's tokenisation rate, TVL scale, age band (seasoned scores highest; five years with no token reads as a design choice), seven-day momentum and chain footprint — gives each protocol a probability of issuing a token within twelve months. Expected value = odds × implied value. Every row carries a concrete seven-step farm plan with costs and times, derived from its category, chains, TVL, age and odds band. No protocol name is special-cased anywhere: the same two functions score every row, and the dashboard recomputes each row's implied value in the page and checks it against `board.json`.

## Run it

```sh
node main.ts --input <path-to-snapshot.json>
# or, in the grader's layout:  node main.ts   (reads /input/snapshot.json, writes /output)
MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json
```

Node 22.18+, standard library only. The run writes `board.json` (the ranked board), `data.js`, a static `dashboard/` that renders with no network, `screenshots/`, and `dossier.json` built with the vendored `vendor/makefun-board.ts`. Open `out/dashboard/index.html` after placing `out/data.js` beside it (the program writes it to the output root, one level up from the page) to browse the board, filter it, and open any protocol's detail view.

---

<sub>Entered on [make.fun](https://make.fun/?ref=m90bpw7k&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
