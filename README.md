# Zero-knowledge set membership benchmarks: SMT vs PEB-B

Benchmarks of zero-knowledge set membership proofs. The circuits are written in [Noir](https://noir-lang.org/) and proved with [Barretenberg](https://github.com/AztecProtocol/aztec-packages) (`bb`, UltraHonk). The script compares a Merkle tree baseline with Polynomial Equation Batching (PEB) for 128 to 1,048,576 members.

**This branch (`v2-static-merkel-tree`) compares a static Merkle tree (SMT) with PEB-B.** The tree is rebuilt in one bulk pass for every user count.

| Branch | Baseline | PEB variant | Results files |
|---|---|---|---|
| `main` | IMT (incremental) | PEB-A | `imt_results.csv`, `polynomial_results.csv` |
| `v2-hardened-version` | IMT (incremental) | PEB-B | `imt_results.csv`, `polynomial_results.csv` |
| `static-merkel-tree` | SMT (static, bulk build) | PEB-A | `smt_results.csv`, `polynomial_results.csv` |
| `v2-static-merkel-tree` (this branch) | SMT (static, bulk build) | PEB-B | `smt_results.csv`, `polynomial_results.csv` |

PEB-A uses the raw member secret as a root of the batch polynomial. PEB-B uses Poseidon2 of the secret.

**Naming.** This branch keeps the names from the IMT branches: the folder `IMT/`, the Noir package `b2b_membership_imt` and the helper `IMT/utils/benchmark_imt_helper.js`. Renaming them would change the `nargo` artifact names and the `benchmark.js` arguments. The circuit is the same Merkle membership circuit. Only the tree build differs.

## Quick start

Use Linux or macOS. On Windows use WSL2. Native Windows was not tested.

| Tool | Version used for the shipped results |
|---|---|
| Nargo (Noir) | 1.0.0-beta.15 |
| Barretenberg `bb` | 3.0.0-nightly.20251104 |
| Node.js | v22.16.0 and v26.13.1. Older versions were not tested. |
| Python (notebook only) | 3.13 |

Install Nargo and `bb` with the official installers from the [Noir docs](https://noir-lang.org/docs/getting_started/quick_start), then open a new shell:

```bash
curl -L https://raw.githubusercontent.com/noir-lang/noirup/refs/heads/main/install | bash
noirup -v 1.0.0-beta.15
curl -L https://raw.githubusercontent.com/AztecProtocol/aztec-packages/refs/heads/next/barretenberg/bbup/install | bash
bbup -v 3.0.0-nightly.20251104
```

Get the code and install the Node packages. Run the two `npm install` commands once. A fresh clone fails with `Cannot find module` without them.

```bash
git clone <ANONYMIZED-REPO-URL>
cd <repo-folder>
git checkout v2-static-merkel-tree
(cd IMT && npm install)
(cd polynomial && npm install)
```

Network access is needed for `npm install`, for `nargo compile` (it fetches the Noir `poseidon` library, tag `v0.1.1`, from GitHub) and for the `bb` CRS download on first use.

**Smoke test.** This runs one small count and leaves the shipped CSVs alone:

```bash
node benchmark.js --dry-run --count=128
```

It takes about 15 seconds on the Run 2 machine (we measured 14 to 16 seconds, without `npm install`). It writes `smt_results_dryrun.csv` and `polynomial_results_dryrun.csv`. Expect `proof_size_bytes` 7104 for the Merkle circuit and 7488 for PEB-B, and `vk_size_bytes` 1888 for both.

## Running the benchmark

Run everything from the repository root.

| Command | Effect |
|---|---|
| `node benchmark.js` | All 14 user counts from 128 to 1,048,576. Appends to `smt_results.csv` and `polynomial_results.csv`. |
| `node benchmark.js --count=N` | One user count N. |
| `node benchmark.js --dry-run` | Writes `*_dryrun.csv` files and keeps the `temp_*` files. It still compiles, proves and verifies, so it is not shorter. |

Results are **appended**. The header is written only if the file does not exist. A full run adds a block of 14 rows and there is no run column. To start clean, move the CSV files away first. `git checkout -- <file>` restores the shipped ones.

`users.csv` is created in the repository root and reused by later runs. It is not tracked by git. Delete it if a run fails (see Troubleshooting).

**Threads.** The script sets no thread count. `bb` uses all hardware threads by default (`num threads: 12` on the Run 2 machine). Set `HARDWARE_CONCURRENCY=1` before the command to limit it.

**Runtime.** The CSVs do not record total run time. They record the population time:

| Run | SMT population | PEB-B population |
|---|---|---|
| 1 | 10 min | 6 min |
| 2 | 27 min | 16 min |
| 3 | 7 min | 4 min |

The population value is the sum of the 14 per-count rebuilds. Compile, witness, key generation and proofs add more. They were not recorded. A full run probably takes from about an hour to several hours. This is an estimate. Memory use at 1,048,576 users was not measured. The shipped runs used machines with 24 to 32 GB of RAM.

## What is measured

```mermaid
flowchart LR
    A[users.csv] --> B[Populate structure]
    B --> C[Measure storage]
    C --> D[Sample 5 users]
    D --> E[nargo compile and execute]
    E --> F[bb write_vk]
    F --> G[bb prove: timed]
    G --> H[bb verify: timed]
    H --> I[Append CSV row]
```

The steps from `nargo compile` run once for the baseline circuit and once for the PEB circuit, for every user count.

| Column | Meaning |
|---|---|
| `user_count` | Members in the structure |
| `proof_size_bytes`, `vk_size_bytes` | Size of the `proof` and `vk` files written by `bb` |
| `proof_gen_time_ms` | Mean wall time of the `bb prove` process over the 5 sampled users |
| `verification_time_ms` | Mean wall time of the `bb verify` process over the 5 sampled users |
| `total_population_time_ms` | Time to build the structure (see below) |
| `avg_population_time_ms` | `total_population_time_ms` divided by `user_count` |
| `total_structure_storage_bytes` | Size of the serialized structure. For PEB it is the coefficient file plus the user-to-batch map. |

**Population time is per count, not cumulative.** For every user count the SMT and the PEB batches are rebuilt from scratch from all secrets. The value is the time of that one rebuild.

The population timer covers the in-memory build only. It excludes user generation, serialization, `Prover.toml` generation and all `nargo` and `bb` steps. The PEB commitment hash is computed when `Prover.toml` is written for a sampled user, so it is outside the timer. The proof and verify timers wrap the whole `bb` process, including process start, file reads and CRS loading. Sampled users are drawn with an unseeded `Math.random`, so they differ between runs.

## Implementation

| Item | Value |
|---|---|
| Field | BN254 scalar field |
| Hashing | Poseidon2. Off-circuit `@zkpassport/poseidon2` 0.6.2. In-circuit `noir-lang/poseidon` `v0.1.1`. |
| Proving | `bb prove` with no `--scheme` flag (reports `ultra_honk`) and `--oracle_hash keccak` on `write_vk`, `prove` and `verify` |
| Tree depth | 20 (up to 1,048,576 members) |
| PEB batch | 128 members, polynomial of 129 coefficients |
| Verifier key input | SHA-256 of `benchmark_vk_123`, reduced to the field |
| User secret | SHA-256 of email plus salt, reduced to the field |

**SMT.** The tree is built bottom-up in one pass over all leaves. Empty subtrees use precomputed zero hashes. **PEB batches.** Members are cut into chunks of 128 in user order. Each chunk is built by multiplying out `(x - root)` for each member.

**PEB-B.** The root is Poseidon2(secret). The circuit hashes the secret first. The nullifier is Poseidon2(Poseidon2(secret), verifier_key). The Merkle circuit uses Poseidon2(secret, verifier_key). 
The PEB circuit evaluates the polynomial with a running power of the root, not with Horner's form.

| Circuit | ACIR opcodes | Brillig opcodes | UltraHonk gates |
|---|---|---|---|
| SMT (Merkle membership) | 169 | 9 | 1795 |
| PEB-B | 306 | 0 | 3729 |

Opcode counts are in `circuit_complexity.csv` (`circuit_info.sh` regenerates it with `nargo info`). Gate counts come from `bb gates`.

## What to expect

**Identical on any machine with this toolchain:** proof size 7104 bytes (Merkle) and 7488 bytes (PEB), vk size 1888 bytes, the circuit sizes above, and 14 rows per full run.

**Varies:** all timing columns, the sampled users, and storage size by less than 0.01 percent at 1,048,576 users. For example the SMT proof time at 128 users was 94 ms, 462 ms and 70 ms in Runs 1, 2 and 3.

Compare ratios between baseline and PEB from the same run. Do not compare absolute times across machines or branches. The notebook prints the two headline numbers per run: the mean over the 14 user counts of the per-user population ratio and of the proof generation overhead. The shipped values are:

| Run | Mean SMT / PEB-B per-user population ratio | Mean proof generation overhead of PEB-B |
|---|---|---|
| 1 | 1.80x | 31.68% |
| 2 | 1.79x | 18.70% |
| 3 | 1.83x | 33.36% |

## Tested environments

One row per block of 14 rows in the root CSVs, in file order. Raw rows and `system_info.txt` are in `results/<folder>/`.

| Run | Folder | Hardware | OS | Node / npm |
|---|---|---|---|---|
| 1 (primary) | [ubuntu-ryzen7-7840u](results/ubuntu-ryzen7-7840u/system_info.txt) | AMD Ryzen 7 7840U, 8 cores, 32 GB | Ubuntu 24.04.4, native | not recorded |
| 2 (repro.) | [wsl2-ryzen5-7530u](results/wsl2-ryzen5-7530u/system_info.txt) | AMD Ryzen 5 7530U, 6 cores, 32 GB | Ubuntu 24.04.1, WSL2 | v22.16.0 / 11.10.0 (read from the current machine) |
| 3 | [macos-m5](results/macos-m5/system_info.txt) | MacBook Air (Mac17,3), Apple M5, 24 GB | macOS 27.2.1 | v26.13.1 / 11.20.0 |

All runs used Nargo 1.0.0-beta.15 and bb 3.0.0-nightly.20251104. Runs 1 and 2 were reconstructed from author-provided information. Dates, commands and some versions were not recorded and say `not recorded` in `system_info.txt`. Nothing was re-run.

## Figures and the notebook

```bash
pip install -r requirements.txt
jupyter nbconvert --to notebook --execute --inplace IMT_vs_PEB.ipynb
```

The notebook reads `smt_results.csv` and `polynomial_results.csv` from its folder and writes figures to `graphs/`. It finds runs by itself: a new run starts where `user_count` returns to its smallest value. It stops with a clear error if a CSV is missing or the two files do not match. An incomplete last block gives a warning and is left out. Settings are in the first code cell: `RUN_META` (labels), `AGGREGATE_RUNS` (runs used for averages, default `[1, 2]`) and `COMBINED_FIGURE_RUNS`.

**To add a run:** run `node benchmark.js` on the new machine, optionally add a `RUN_META` entry (`label`, `hardware`, `os`, `tools`), and rerun the notebook. Add a `results/<env-slug>/` folder if you want to keep the provenance. The notebook does not read it.

## Troubleshooting

**A run fails.** Delete `users.csv` and run again. This branch rebuilds from all secrets for every count, so a stale `users.csv` is not a problem here (we ran `--count=128` with a 1024-user file). The IMT branches are affected by a stale file.

**`nargo` or `bb` not found.** The installers use `~/.nargo/bin` and `~/.bb`. Open a new shell or add them to `PATH`. Non-interactive shells may skip `.bashrc`.

**Out of memory.** Run one count at a time with `--count=N`. You can raise the Node heap with `NODE_OPTIONS=--max-old-space-size=<MB>`. This was not needed in the shipped runs and was not tested.

**Interrupted run.** The script appends the baseline row first and the PEB row second. An interruption can leave one extra row in `smt_results.csv`. Remove incomplete rows by hand or move the CSV away. Leftover `temp_*` files and `target/` folders are overwritten by the next run.

## Repository layout

```
benchmark.js                 Main script: users, populate, compile, prove, verify, append CSV
smt_results.csv             Baseline results (one block of 14 rows per run)
polynomial_results.csv       PEB results (same layout)
circuit_complexity.csv       ACIR and Brillig opcode counts
IMT_vs_PEB.ipynb             Results notebook, with requirements.txt
graphs/                      Figures written by the notebook
results/<env-slug>/          Raw rows and system_info.txt per run
SECURITY_ANALYSIS.md         Summary of the security analysis
CLEANUP_LOG.md               Changes made to prepare this artifact
IMT/                         Merkle circuit (Noir package b2b_membership_imt) and helpers
polynomial/                  PEB circuit (Noir package b2b_membership) and helpers
```

Inside the two folders, `utils/benchmark_*_helper.js` is used by `benchmark.js`. `IMT/utils/static_merkle_tree.js` builds the static tree. `merkle_tree.ts`, `polynomial_equation.ts` and the `test_circuit.sh` scripts are not used by `benchmark.js` and were not re-tested. `polynomial/README.md`, `POLYNOMIAL_DEGREE_UPDATE.md` and `REDEPLOY_VERIFIER.md` are older notes from the original application.

## Citation, authors and license

- Citation: TODO
- Authors: TODO (anonymous during review)
- License: TODO
- Repository URL: TODO (`<ANONYMIZED-REPO-URL>`)
