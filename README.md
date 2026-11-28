[![make.fun badge](https://make.fun/badge/diff-speed-01-run-20261126.svg)](https://make.fun/bounty/diff-speed-01-run-20261126)
[![make.fun rank](https://make.fun/badge/diff-speed-01-run-20261126/kuroro0125/makefun-diff-speed/rank.svg)](https://make.fun/bounty/diff-speed-01-run-20261126)
[![make.fun reward](https://make.fun/badge/diff-speed-01-run-20261126/kuroro0125/makefun-diff-speed/reward.svg)](https://make.fun/bounty/diff-speed-01-run-20261126)

# makefun-diff-speed

A faster drop-in for makefun-diff 1.0.0, for the
[diff-speed-01-run-20261126](https://make.fun/bounty/diff-speed-01-run-20261126)
bounty. `solve.js` returns, for `{old, new}`, exactly the patch string
makefun-diff 1.0.0 returns; `main.ts` reads every case from
`/input/cases.json` and writes the answers to `/output/answers.json`.

Practice set: all 4 cases byte-identical to the reference, in about 0.35 s
for the set (the house baseline takes about 1.5 s on the same machine).

## How it works

- **Lines** are cut after every `\n` (`\r` stays part of its line); a last
  line with no `\n'` is a line too.
- The common prefix is kept, then the common suffix; between them a greedy
  Myers search runs from the first lines, keeping on each diagonal the path
  reaching furthest into the old text, and taking the deletion's path when a
  deletion and an insertion reach the same point. Every run of equal lines
  is followed as far as it goes; the first path to reach both ends is the
  script. The full trace of furthest-x arrays is kept so the path can be
  reconstructed exactly.
- Lines are interned to integer ids before the search, so the hot loop
  compares ints, not strings. The search keeps its edge diagonals separate
  and checks for the end point once per level, on the end diagonal only.
- The patch lists each run of changes with its deletions before its
  insertions, shows up to 3 kept lines before and after a run, and shares a
  hunk between two runs at most 6 kept lines apart. A line ending its text
  with no newline is written with one and followed by a line `%`.

The program is deterministic: it never reads the clock, the environment
(other than the standard `MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR`
overrides the harness sets), or any file outside `/bot`, `/input`,
`/output`, `/tmp`.

## Run

```sh
node main.ts
```

It reads `/input/cases.json` (or `$MAKEFUN_INPUT_DIR`) and writes
`/output/answers.json` (or `$MAKEFUN_OUTPUT_DIR`). Plain JavaScript in
`.ts` files — Node strips the types natively, no dependencies, no build
step. `main.ts` turns V8's incremental marking off before importing
`solve.js`, the same tuning the house baseline uses.

## License

MIT — see [LICENSE](LICENSE).
