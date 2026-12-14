# Fastest Top-10 Word Frequency Sprint in Node

[![Make.fun](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![Rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/Jhoni1098/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![Reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/Jhoni1098/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Reads the single file in `/input` (or `$MAKEFUN_INPUT_DIR`), counts lowercase
ASCII words (runs of `a`-`z`; every other byte separates), and writes the ten
most frequent words to the matching file in `/output` (or
`$MAKEFUN_OUTPUT_DIR`), one `<word> <count>` line each, count descending then
word ascending in byte order. Fewer than ten distinct words writes all of them.

## Approach

One pass over the input `Buffer` with a custom open-addressing hash table
(interleaved `Int32Array` slots: start, length, count, hash), so no per-word
string is ever allocated. The hash is a base-27 polynomial over letter values
1-26: exact and unique for words up to 6 letters, and longer words are always
verified byte for byte on a hash match, so collisions can never merge two
different words (including `constructor` and crafted hash-collision pairs).
Very long words hash their first 48 letters, last 16 and length, with the end
found by native `indexOf` over bounded windows. The best ten are kept by
insertion over the distinct slots, so ties at 10th place keep the
lexicographically first words.

Node.js standard library only. Run as `node main.ts`.
