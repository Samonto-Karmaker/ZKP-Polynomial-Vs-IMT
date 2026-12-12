# Zero-knowledge set membership: SMT vs PEB-B

Benchmarks for zero-knowledge set membership proofs. A Merkle tree baseline is compared with Polynomial Equation Batching (PEB) for 128 to 1,048,576 members. The circuits are written in [Noir](https://noir-lang.org/) and proved with [Barretenberg](https://github.com/AztecProtocol/aztec-packages) (`bb`, UltraHonk).

**This branch (`v2-static-merkel-tree`): static Merkle tree (SMT) vs PEB-B.** The tree is rebuilt in one bulk pass for every user count. The Merkle membership circuit is the same as on the IMT branches. Only the tree build differs.

| Branch | Baseline | PEB variant |
|---|---|---|
| `main` | IMT | PEB-A |
| `v2-hardened-version` | IMT | PEB-B |
| `static-merkel-tree` | SMT | PEB-A |
| `v2-static-merkel-tree` (this branch) | SMT | PEB-B |

PEB-A uses the member secret as a root of the batch polynomial. PEB-B uses Poseidon2 of the secret.

## Results

Mean over the 14 user counts. The speedup is the per-user population time of SMT divided by that of PEB-B. The overhead is the extra proof generation time of PEB-B.

| Run | Machine | Population speedup | Proof overhead |
|---|---|---|---|
| 1 | HP EliteBook, AMD Ryzen 7 7840U, Ubuntu 24.04 | 1.80x | 31.7% |
| 2 | HP ProBook 445 G10, AMD Ryzen 5 7530U, Ubuntu 24.04 on WSL2 | 1.79x | 18.7% |
| 3 | MacBook Air, Apple M5, macOS 27.2 | 1.83x | 33.4% |

Proof size is 7104 bytes for the Merkle circuit and 7488 bytes for PEB-B. The verification key is 1888 bytes. These are identical in every run. Timings depend on the machine, so compare ratios within a run and not absolute times across machines. Raw rows and system details for each run are in `results/<run folder>/`.

## Setup

Use Linux, macOS or WSL2. Tool versions used for all results:

| Tool | Version |
|---|---|
| Nargo (Noir) | 1.0.0-beta.15 |
| Barretenberg `bb` | 3.0.0-nightly.20251104 |
| Node.js | v22 or newer |
| Python (notebook only) | 3.12 or newer |

Install the tools with the official installers ([Noir docs](https://noir-lang.org/docs/getting_started/quick_start)), then open a new shell:

```bash
curl -L https://raw.githubusercontent.com/noir-lang/noirup/refs/heads/main/install | bash
noirup -v 1.0.0-beta.15
curl -L https://raw.githubusercontent.com/AztecProtocol/aztec-packages/refs/heads/next/barretenberg/bbup/install | bash
bbup -v 3.0.0-nightly.20251104
```

Clone the repository, open its folder and install the Node packages once:

```bash
cd SMT && npm install && cd ..
cd polynomial && npm install && cd ..
```

Network access is needed for `npm install`, for `nargo compile` (it fetches the Noir `poseidon` library) and for the `bb` CRS download on first use.

## Run

Run all commands from the repository root.

```bash
node benchmark.js --dry-run --count=128   # smoke test, about 15 seconds
rm -f users.csv                           # reset the generated users
node benchmark.js --count=N               # one user count
rm -f users.csv                           # reset the generated users
node benchmark.js                         # all 14 counts, 128 to 1,048,576
```

The smoke test writes `smt_results_dryrun.csv` and `polynomial_results_dryrun.csv`, so the shipped results stay untouched. Expect proof sizes of 7104 and 7488 bytes and a vk size of 1888 bytes. A full run takes from about an hour to several hours depending on the machine.

Results are appended to `smt_results.csv` and `polynomial_results.csv`. Each full run adds a block of 14 rows. Move the files away first to start clean. `bb` uses all hardware threads by default. Set `HARDWARE_CONCURRENCY=<n>` to limit it.

## What is measured

```mermaid
flowchart LR
    A[Populate structure] --> B[Measure storage]
    B --> C[Sample 5 users]
    C --> D[nargo compile and execute]
    D --> E[bb write_vk]
    E --> F[bb prove]
    F --> G[bb verify]
    G --> H[Append CSV row]
```

| Column | Meaning |
|---|---|
| `proof_gen_time_ms`, `verification_time_ms` | Mean wall time of the `bb prove` and `bb verify` processes over the 5 sampled users |
| `total_population_time_ms` | Time to build the structure in memory. Per count. The structure is rebuilt from all secrets for every count. |
| `avg_population_time_ms` | Population time divided by `user_count` |
| `proof_size_bytes`, `vk_size_bytes` | Size of the proof and verification key files |
| `total_structure_storage_bytes` | Size of the serialized structure |

The population timer excludes user generation, serialization and all `nargo` and `bb` steps.

The PEB population timer covers `Add` only. `node commit_cost.js` measures `Commit` separately. The Run 2 numbers are in [`results/wsl2-ryzen5-7530u/commit_cost_run2.txt`](results/wsl2-ryzen5-7530u/commit_cost_run2.txt), where `commit` is the time of one `Commit` call in ms (mean and standard deviation).

## Implementation

| Item | Value |
|---|---|
| Field and hash | BN254, Poseidon2 (`@zkpassport/poseidon2` off-circuit, `noir-lang/poseidon` v0.1.1 in-circuit) |
| Proving | UltraHonk with `--oracle_hash keccak` |
| Tree depth | 20 |
| PEB batch | 128 members, polynomial of 129 coefficients |
| Baseline build | Bottom-up in one pass over all leaves, with precomputed zero hashes |
| PEB build | Members are cut into chunks of 128 in user order |
| Nullifier | Merkle circuit: Poseidon2(secret, verifier key). PEB-B: Poseidon2(Poseidon2(secret), verifier key). The PEB-B root is Poseidon2(secret). |
| Circuit size (SMT) | 169 ACIR opcodes, 1795 UltraHonk gates |
| Circuit size (PEB-B) | 306 ACIR opcodes, 3729 UltraHonk gates |

## Figures

```bash
pip install -r requirements.txt
jupyter nbconvert --to notebook --execute --inplace SMT_vs_PEB.ipynb
```

`SMT_vs_PEB.ipynb` reads `smt_results.csv` and `polynomial_results.csv`, detects the runs by itself and writes the figures to `graphs/`. To add a run, execute `node benchmark.js` on the new machine, optionally describe the machine in `RUN_META` (first code cell), and rerun the notebook.

## Troubleshooting

- **A run fails.** Delete `users.csv` and rerun.
- **`nargo` or `bb` not found.** The installers use `~/.nargo/bin` and `~/.bb`. Open a new shell or add them to `PATH`.
- **Interrupted run.** The baseline row is appended before the PEB row. Remove an incomplete trailing block from the CSV files before the next run.

## Repository layout

```
benchmark.js             Benchmark driver
smt_results.csv          Baseline results
polynomial_results.csv   PEB results
SMT_vs_PEB.ipynb         Results notebook (requirements.txt)
graphs/                  Figures
results/                 Raw rows and system details for each run
circuit_complexity.csv   Opcode counts (circuit_info.sh regenerates it)
SECURITY_ANALYSIS.md     Security analysis summary
LICENSE                  MIT license
SMT/                     Merkle circuit and helpers
polynomial/              PEB circuit and helpers
```

## License

MIT. See [`LICENSE`](LICENSE).
