# Cleanup log for `v2-static-merkel-tree`

Base commit: `b672b1c`. All edits are on branch `cleanup/v2-static-merkel-tree`.

## Not changed

No `.nr` file, `package.json`, lock file, constant, hashing logic, timing code or `nargo` and `bb` command was changed. The existing rows of every results CSV and everything in `results/macos-m5/` are unchanged. No tag was moved.

The one `Nargo.toml` edit is the `authors` field, replaced with `Anonymous`. In a temp copy, the compiled `bytecode`, `abi` and `hash` stayed the same. The `file_map` field differs between compiles in different folders because it holds absolute paths.

## Removed

| Item | Evidence |
|---|---|
| Commented line `// const circomlibjs = require("circomlibjs");` in `polynomial/utils/test_data_generator.js` | A comment. No code effect. |
| `IMT/utils/static_merkle_tree.ts` | `git grep static_merkle_tree` finds only the `.js` file and the helper that requires `./static_merkle_tree`. Node resolves that to the `.js` file. No npm script, doc or other file uses the `.ts` file. |

## Kept, needs author decision

| Item | Why it was kept |
|---|---|
| `IMT/utils/merkle_tree.ts` | Used by npm script `test:tree` and described in `IMT/README.md`. |
| `polynomial/utils/polynomial_equation.ts` | Not imported by `benchmark.js`. Kept because the paper mentions TypeScript field arithmetic. |
| `IMT/test_circuit.sh`, `polynomial/test_circuit.sh` | Referenced in READMEs and docs. |
| `polynomial/POLYNOMIAL_DEGREE_UPDATE.md`, `polynomial/REDEPLOY_VERIFIER.md` | Notes from the original application. They mention `backend/base/...`, a Celo Sepolia deployment and a different `MAX_POLY_DEGREE`. Not referenced by code. |
| Unused dependencies in `polynomial/package.json` (`circomlibjs`, `@zk-kit/eddsa-poseidon`, `@zk-kit/poseidon-cipher`) | `package.json` and lock files must not change. |
| `polynomial/README.md` license line (MIT) | There is no LICENSE file. The author decides the license. |

## Docs

- `README.md` rewritten for this branch.
- `SECURITY_ANALYSIS.md` rewritten as a summary of the paper analysis. The old claims "at least as secure" and "strictly better" were removed.
- `IMT/README.md` and `polynomial/README.md`: replaced the `nargo prove` and `nargo verify` steps. These subcommands do not exist in Nargo 1.0.0-beta.15. `polynomial/README.md` also said batches hold up to 2047 members. The circuit uses 128.

## Notebook and results

- `IMT_vs_PEB.ipynb` refactored. It works for any number of runs. See the README.
- `requirements.txt` added.
- `graphs/` regenerated.
- `results/ubuntu-ryzen7-7840u/` and `results/wsl2-ryzen5-7530u/` added. They hold the raw rows of Run 1 and Run 2.
- `.gitignore`: added `!results/**/*.csv`.
