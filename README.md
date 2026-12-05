# Zero-knowledge set membership benchmarks: SMT vs PEB-B

This repository benchmarks zero-knowledge set membership proofs. The circuits are written in [Noir](https://noir-lang.org/) and proved with [Barretenberg](https://github.com/AztecProtocol/aztec-packages) (`bb`). It compares a Merkle tree baseline with Polynomial Equation Batching (PEB).

**This branch (`v2-static-merkel-tree`) compares a static Merkle tree (SMT) with PEB-B.** The tree is rebuilt in one bulk pass for every user count.

PEB-B hashes the member secret with Poseidon2 before it becomes a root. The circuit hashes the secret too.

## Branch map

| Branch | Baseline | PEB variant | Baseline results file | PEB results file |
|---|---|---|---|---|
| `main` | IMT (incremental) | PEB-A | `imt_results.csv` | `polynomial_results.csv` |
| `v2-hardened-version` | IMT (incremental) | PEB-B | `imt_results.csv` | `polynomial_results.csv` |
| `static-merkel-tree` | SMT (static, bulk build) | PEB-A | `smt_results.csv` | `polynomial_results.csv` |
| `v2-static-merkel-tree` (this branch) | SMT (static, bulk build) | PEB-B | `smt_results.csv` | `polynomial_results.csv` |

PEB-A uses raw secrets as polynomial roots. PEB-B hashes each secret with Poseidon2 before using it as a root.

### Naming on this branch

This branch reuses the names from the IMT branches. The folder is `IMT/`. The Noir package is `b2b_membership_imt`. The helper is `IMT/utils/benchmark_imt_helper.js`. These names were kept on purpose. Renaming them would change the `nargo` artifact names and the `benchmark.js` arguments.

The circuit in `IMT/` is the same Merkle membership circuit as on the IMT branches. Only the way the tree is built differs. `IMT/utils/static_merkle_tree.js` builds the whole tree bottom-up from all secrets.

## Workflow

```mermaid
flowchart TD
    A[Generate or load users in users.csv] --> B[Populate the structure]
    B --> C[Serialize the structure to a temp file and measure its size]
    C --> D[Pick 5 random users]
    D --> E[nargo compile]
    E --> F[Write Prover.toml for one user]
    F --> G[nargo execute: witness]
    G --> H[bb write_vk]
    H --> I[bb prove: timed]
    I --> J[bb verify: timed]
    J --> K{More sampled users?}
    K -- yes --> F
    K -- no --> L[Append one row to the results CSV]
```

The steps from `nargo compile` to the last `bb verify` run once for the baseline circuit and once for the PEB circuit. Then the loop moves to the next user count.

## Tested environments

One row per block of 14 rows in the root CSVs. The blocks are in file order.

| Run | Folder | Hardware | OS | Nargo | bb | Node / npm |
|---|---|---|---|---|---|---|
| 1 (primary) | [results/ubuntu-ryzen7-7840u](results/ubuntu-ryzen7-7840u/system_info.txt) | AMD Ryzen 7 7840U, 8 cores, 32 GB | Ubuntu 24.04.4, native | 1.0.0-beta.15 | 3.0.0-nightly.20251104 | not recorded |
| 2 (repro.) | [results/wsl2-ryzen5-7530u](results/wsl2-ryzen5-7530u/system_info.txt) | AMD Ryzen 5 7530U, 6 cores, 32 GB | Ubuntu 24.04.1, WSL2 | 1.0.0-beta.15 | 3.0.0-nightly.20251104 | v22.16.0 / 11.10.0 (read from the current machine, may differ from the run) |
| 3 | [results/macos-m5](results/macos-m5/system_info.txt) | MacBook Air (Mac17,3), Apple M5, 24 GB | macOS 27.2.1 | 1.0.0-beta.15 | 3.0.0-nightly.20251104 | v26.13.1 / 11.20.0 |

Run 1 and Run 2 were reconstructed from author-provided information. Dates, commands and some versions were not recorded. The `system_info.txt` files say `not recorded` for every unknown field. Nothing was re-run.

**Code commit.** The code on this branch is the code of commit `b672b1c` of `v2-static-merkel-tree`. The cleanup only changed docs, the notebook, provenance files, the `authors` field in the two `Nargo.toml` files, and the removals listed in [CLEANUP_LOG.md](CLEANUP_LOG.md).

## Prerequisites and install

Use Linux or macOS. On Windows use WSL2. Native Windows was not tested.

| Tool | Version used for the shipped results |
|---|---|
| Nargo (Noir) | 1.0.0-beta.15 |
| Barretenberg `bb` | 3.0.0-nightly.20251104 |
| Node.js | v22.16.0 and v26.13.1 were used. Older versions were not tested. |
| Python (notebook only) | 3.13 was used to build `requirements.txt` |

Install Nargo and `bb` with the official install scripts from the [Noir docs](https://noir-lang.org/docs/getting_started/quick_start). The version flags `noirup -v` and `bbup -v` match the installed tools. The installers were not re-run during the cleanup.

```bash
curl -L https://raw.githubusercontent.com/noir-lang/noirup/refs/heads/main/install | bash
noirup -v 1.0.0-beta.15

curl -L https://raw.githubusercontent.com/AztecProtocol/aztec-packages/refs/heads/next/barretenberg/bbup/install | bash
bbup -v 3.0.0-nightly.20251104
```

Open a new shell after the installs. Check the versions:

```bash
nargo --version
bb --version
node --version
```

Network access is needed in three places:

- `nargo compile` fetches the Noir `poseidon` library (tag `v0.1.1`) from GitHub.
- `npm install` runs inside `IMT/` and `polynomial/` when `benchmark.js` reaches its setup step. The first step below installs them by hand because `benchmark.js` loads packages from these folders before that setup step.
- `bb` downloads its CRS files on first use if they are missing.

Get the code:

```bash
git clone <ANONYMIZED-REPO-URL>
cd <repo-folder>
git checkout v2-static-merkel-tree
(cd IMT && npm install)
(cd polynomial && npm install)
```

Run the two `npm install` commands once after cloning. A fresh clone fails with `Cannot find module` if you skip them.

## Running

Run everything from the repository root.

```bash
node benchmark.js
```

| Command | What it does |
|---|---|
| `node benchmark.js` | Runs all 14 user counts from 128 to 1,048,576. Writes `smt_results.csv` and `polynomial_results.csv`. |
| `node benchmark.js --count=N` | Runs one user count N. It writes one row to each results file. |
| `node benchmark.js --dry-run` | Writes to `smt_results_dryrun.csv` and `polynomial_results_dryrun.csv` instead. It also keeps the `temp_*` storage files. |

**A dry run is not a short run.** It still compiles, executes, proves and verifies every circuit. Only the output file names and the temp file cleanup change.

**Results are appended.** The script writes the CSV header only if the file does not exist. Then it appends rows. A full run adds a block of 14 rows. There is no run column. The notebook finds runs by looking for `user_count` going back to 128.

To start a fresh result file, move or delete the existing CSV files first:

```bash
mkdir old-results
mv smt_results.csv polynomial_results.csv old-results/
```

To get the shipped files back, run `git checkout -- smt_results.csv polynomial_results.csv`.

**Quick check.** This runs one small count and leaves the shipped CSVs alone:

```bash
node benchmark.js --dry-run --count=128
```

It should finish in about 15 seconds on the Run 2 machine. We measured 14 to 16 seconds, not counting the `npm install` time. Look at the two `*_dryrun.csv` files. The proof size should be 7104 bytes for the SMT circuit and 7488 bytes for the PEB-B circuit. The vk size should be 1888 bytes for both.

`users.csv` is created in the repository root and reused by later runs. It is not tracked by git. See Troubleshooting before you reuse an old file.

## Output files and metrics

| File | Content |
|---|---|
| `smt_results.csv` | SMT results, one row per user count |
| `polynomial_results.csv` | PEB results, one row per user count |
| `users.csv` | Generated users: email, secret, salt. Not tracked. |
| `temp_smt_storage.csv`, `temp_poly_storage.csv`, `temp_poly_map.csv` | Serialized structures used to measure storage. Deleted after each count unless you pass `--dry-run`. |
| `IMT/circuit/Prover.toml`, `polynomial/circuit/Prover.toml` | Overwritten for every sampled user. The committed copies are leftovers from the last run. |
| `IMT/circuit/target/`, `polynomial/circuit/target/` | Compiled circuit, witness, vk and proof. Not tracked. |

CSV columns:

| Column | Meaning |
|---|---|
| `user_count` | Number of members in the structure |
| `proof_size_bytes` | Size of the `proof` file written by `bb prove` |
| `proof_gen_time_ms` | Mean wall time of the `bb prove` process over the sampled users |
| `vk_size_bytes` | Size of the `vk` file |
| `verification_time_ms` | Mean wall time of the `bb verify` process over the sampled users |
| `total_population_time_ms` | Time to build the structure. See below. |
| `avg_population_time_ms` | `total_population_time_ms` divided by `user_count` |
| `total_structure_storage_bytes` | Size of the serialized structure. For PEB it is the coefficient file plus the user-to-batch map file. |

**Population time on this branch is per count, not cumulative.** For every user count the SMT and the PEB batches are rebuilt from scratch from all secrets. The value in a row is the time of that one rebuild.

The population timer covers only the in-memory build. It does not include user generation, serialization for the storage measurement, `Prover.toml` generation or any `nargo` and `bb` step. The polynomial commitment hash is computed when `Prover.toml` is written for a sampled user. It is outside the population timer.

The proof and verification timers wrap the whole `bb` process. They include process start, reading the circuit and witness files and loading the CRS. They do not include `nargo compile`, `nargo execute` or `bb write_vk`.

Each count samples 5 users at random from the current members. The sampling uses `Math.random` without a seed. Sampled users differ between runs.

## What this code does

| Item | Value |
|---|---|
| Field | BN254 scalar field |
| Off-circuit hashing | `@zkpassport/poseidon2` 0.6.2 (Poseidon2) |
| In-circuit hashing | `noir-lang/poseidon` `v0.1.1`, Poseidon2 |
| Proving system | `bb prove` with no `--scheme` flag. `bb` reports `Scheme is: ultra_honk`. |
| Oracle hash | `--oracle_hash keccak` on `write_vk`, `prove` and `verify` |
| Tree depth | 20 (up to 1,048,576 members) |
| PEB batch size | 128 members, polynomial of 129 coefficients |
| Verifier key input | SHA-256 of `benchmark_vk_123`, reduced to the field |
| User secret | SHA-256 of email plus salt, reduced to the field |

SMT: the tree is built bottom-up in one pass over all leaves. Empty subtrees use precomputed zero hashes.

PEB batches: members are cut into chunks of 128 in user order. Each chunk is built by multiplying out `(x - root)` for every member of the chunk.

PEB-B: the root is Poseidon2(secret). The circuit hashes the secret first and uses the hash as the root. The nullifier is Poseidon2(Poseidon2(secret), verifier_key). The Merkle circuit uses Poseidon2(secret, verifier_key).

The PEB circuit evaluates the polynomial by keeping a running power of the root. It does not use Horner's form.

**Threads.** The benchmark does not set a thread count. `bb` starts one worker thread per hardware thread by default. On the Run 2 machine it prints `num threads: 12`. To fix the count, set `HARDWARE_CONCURRENCY` before the run:

```bash
HARDWARE_CONCURRENCY=1 node benchmark.js
```

Circuit sizes:

| Circuit | ACIR opcodes | Brillig opcodes | UltraHonk circuit size (gates) |
|---|---|---|---|
| SMT (Merkle membership) | 169 | 9 | 1795 |
| PEB-B | 306 | 0 | 3729 |

ACIR and Brillig counts are in `circuit_complexity.csv`. The gate counts came from `bb gates` on the compiled circuits. `circuit_info.sh` regenerates `circuit_complexity.csv` with `nargo info`.

## What is deterministic and what varies

Checked against all three blocks in the shipped CSVs:

- `proof_size_bytes` is constant: 7104 for SMT, 7488 for PEB-B.
- `vk_size_bytes` is constant: 1888.
- `total_structure_storage_bytes` depends on the random secrets. At 1,048,576 users it differs by at most 0.00 percent between the three blocks.
- All timing columns depend on the hardware and on the system load.
- The sampled users change on every run.

Same toolchain and same circuits should give the same proof and vk sizes on any machine.

## Expected runtime

The shipped CSVs do not record total run time. They record the time spent on population:

| Run | SMT population | PEB population |
|---|---|---|
| 1 | 10 min | 6 min |
| 2 | 27 min | 16 min |
| 3 | 7 min | 4 min |

For the static builds this is the sum of the 14 per-count rebuild times. Compile time, witness time, key generation and the proofs add more. They were not recorded. The proofs themselves take a fraction of a second each. Expect the full run to take from about an hour to several hours, depending on the hardware. This is an estimate from the population times and not a measurement. Use `--count=N` to run only the sizes you need.

Memory use at 1,048,576 users was not measured. The shipped runs used machines with 24 to 32 GB of RAM.

## Troubleshooting

**The circuit fails for a specific count.** Delete `users.csv` and run again.

Why this happens on other branches: the IMT branches build their structures incrementally from the new users only, so a stale `users.csv` breaks them. This SMT branch rebuilds from all secrets for every count, so a stale file should not cause this failure. Deleting `users.csv` is still the safe first step if a run fails.

**`nargo` or `bb` not found.** The installers put the tools in `~/.nargo/bin` and `~/.bb`. Open a new shell or add those folders to `PATH`. Non-interactive shells may not read your `.bashrc`. Run the benchmark from an interactive shell or set `PATH` explicitly.

**Version mismatch.** The shipped results used the versions in the tables above. We did not test other versions, so we cannot list their symptoms. Compare `nargo --version` and `bb --version` with the tables first.

**Out of memory or very long runs.** Run one count at a time with `--count=N`. If Node runs out of heap, raise the limit with `NODE_OPTIONS=--max-old-space-size=<MB>`. We did not hit this in the shipped runs and did not test it.

**Interrupted run.** Delete leftover `temp_*.csv` files if you like. The next run overwrites them. The `target/` folders are overwritten by the next run. A CSV may end with an incomplete block. The script appends the SMT row first and the PEB row second, so an interruption can leave one extra row in `smt_results.csv`. Remove the incomplete rows by hand, or move the CSV away. The notebook marks an incomplete last block, shows a warning and leaves it out of the averages.

**Offline use.** Compile, install and the first proof need network access, as listed above. Offline use after one online run was not tested.

## Reproduce the figures with the notebook

```bash
pip install -r requirements.txt
jupyter nbconvert --to notebook --execute --inplace IMT_vs_PEB.ipynb
```

The notebook reads `smt_results.csv` and `polynomial_results.csv` from the folder it runs in. It writes figures to `graphs/`. The first code cells hold the settings: file names, output folder, run labels (`RUN_META`), which runs feed the cross-run averages (`AGGREGATE_RUNS`) and which runs appear in combined figures (`COMBINED_FIGURE_RUNS`). If a CSV is missing, the notebook stops with a clear error. It also checks that both CSVs have the same runs and that every run has the same user counts.

The notebook prints a table of per-user population speedup and proof generation overhead for every run. Both are means of per-size ratios over the 14 user counts. Compare your numbers with this table from the shipped CSVs:

| Run | Mean SMT / PEB-B per-user population ratio | Mean proof generation overhead of PEB-B |
|---|---|---|
| 1 | 1.80x | 31.68% |
| 2 | 1.79x | 18.70% |
| 3 | 1.83x | 33.36% |

Absolute times differ between machines. The ratios are much closer to each other than the times.

## Add a new run

1. Run `node benchmark.js` on the new machine. It appends a block to the CSVs.
2. Optional: add one entry to `RUN_META` in the notebook config cell, with `label`, `hardware`, `os` and `tools`.
3. Run the notebook again.

No other edit is needed. The notebook counts runs from the CSVs. Without a `RUN_META` entry a run is called `Run k` with `hardware not recorded`. Add a `results/<env-slug>/` folder with the raw rows and a `system_info.txt` if you want to keep the provenance. The notebook does not read it.

## Repository layout

```
benchmark.js                  Main script: users, populate, compile, prove, verify, append CSV
smt_results.csv               SMT results (appended, one block of 14 rows per run)
polynomial_results.csv        PEB results (same layout)
circuit_complexity.csv        ACIR and Brillig opcode counts
circuit_info.sh               Regenerates circuit_complexity.csv with nargo info
IMT_vs_PEB.ipynb             Results notebook
requirements.txt              Pinned Python packages for the notebook
graphs/                       Figures written by the notebook
results/<env-slug>/           Raw rows and system_info.txt for each run block
SECURITY_ANALYSIS.md          Summary of the security analysis
IMT/                          Merkle circuit and static tree helpers (name kept, see above)
  circuit/                    Noir package b2b_membership_imt (Nargo.toml, src/main.nr, Prover.toml)
  utils/benchmark_imt_helper.js   Used by benchmark.js
  utils/test_data_generator.js    Poseidon2 wrapper and tree class, also a standalone test data script
  utils/static_merkle_tree.js     Static tree used by benchmark.js
  utils/merkle_tree.ts            TypeScript tree for npm run test:tree. Not used by benchmark.js
  test_circuit.sh                 Manual single-circuit test. Not used by benchmark.js
polynomial/                   PEB circuit and helpers
  circuit/                    Noir package b2b_membership
  utils/benchmark_poly_helper.js  Used by benchmark.js
  utils/test_data_generator.js    Poseidon2 wrapper and standalone test data script
  utils/polynomial_equation.ts    TypeScript polynomial helper. Not used by benchmark.js
  test_circuit.sh                 Manual single-circuit test. Not used by benchmark.js
  README.md, POLYNOMIAL_DEGREE_UPDATE.md, REDEPLOY_VERIFIER.md   Older notes from the original application
```

The `test_circuit.sh` scripts, `merkle_tree.ts` and `polynomial_equation.ts` were not re-tested during the cleanup.

## Notes for artifact evaluators

**Should match exactly on any machine with the listed toolchain:**

- Proof size: 7104 bytes for the Merkle circuit, 7488 bytes for PEB.
- vk size: 1888 bytes.
- Circuit sizes in the table above.
- Number of rows: 14 per full run.

**Will vary:**

- All timing columns. In the shipped runs the proof time of the SMT circuit at 128 users was 94 ms, 462 ms and 70 ms for Runs 1, 2 and 3.
- Storage size by a fraction of a percent.
- Which users are sampled.

**Fair comparison.** Compare ratios between the baseline and PEB from the same run. Do not compare absolute times across machines or across branches. Each branch was benchmarked in its own session.

## Citation, authors and license

- Citation: TODO
- Authors: TODO (anonymous during review)
- License: TODO
- Repository URL: TODO (`<ANONYMIZED-REPO-URL>`)
