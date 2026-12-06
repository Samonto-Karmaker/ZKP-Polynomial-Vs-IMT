> **Note.** The steps below were written for an earlier version of this project.
> `nargo prove` and `nargo verify` do not exist in Nargo 1.0.0-beta.15.
> The benchmark uses `nargo compile`, `nargo execute`, `bb write_vk`, `bb prove` and `bb verify`.
> See `test_circuit.sh` for the exact commands. For the benchmark itself see the README in the repository root.

# B2B Membership Zero-Knowledge Proof System (IMT)

An alternative implementation of the B2B Membership ZKP system using **Incremental Merkle Trees** instead of polynomial commitments.

## 📊 Comparison: Polynomial vs IMT

| Aspect               | Polynomial                    | IMT                            |
| -------------------- | ----------------------------- | ------------------------------ |
| **Membership Proof** | Secret is root: P(secret) = 0 | Secret is leaf with valid path |
| **Commitment**       | Polynomial hash               | Merkle root                    |
| **Update Cost**      | O(n) - rebuild; n = 129       | O(log n) - path only           |
| **Proof Size**       | Constant (129 values)         | O(log n) path (20 values)      |
| **Max Members**      | 128 per batch                 | 2^20 ≈ 1M per tree             |

## 🏗️ Architecture

```
SMT/
├── circuit/
│   ├── src/main.nr      # Noir circuit
│   ├── Nargo.toml       # Circuit config
│   └── Prover.toml      # Test inputs
├── utils/
│   ├── merkle_tree.ts   # IMT implementation
│   └── test_data_generator.js
├── package.json
├── test_circuit.sh
└── README.md
```

## 🔒 How It Works

### Member Registration

```mermaid
flowchart TD
    A[Add User] --> B[secret = hash -> email + salt]
    B --> C[leaf = poseidon2 -> secret]
    C --> D[Insert leaf into IMT]
    D --> E[Emit new Merkle root on-chain]
```

### Proof Generation & Verification

```mermaid
flowchart TD
    A[Generate Proof] --> B[Get secret, Merkle path]
    B --> C[Compute leaf = poseidon2 -> secret]
    C --> D[Verify root from leaf + path]
    D --> E[Verify KYC status]
    E --> F[Generate nullifier]
    F --> G[Submit proof for verification]
```

## 🛠️ Installation

```bash
cd SMT
npm install
```

## 🚀 Usage

### 1. Generate Test Data

```bash
node utils/test_data_generator.js
```

### 2. Compile Circuit

```bash
cd circuit
nargo compile
```

### 3. Generate witness, verification key and proof

```bash
nargo execute
bb write_vk -b ./target/b2b_membership_smt.json -o ./target --oracle_hash keccak
bb prove -b ./target/b2b_membership_smt.json -w ./target/b2b_membership_smt.gz -o ./target --oracle_hash keccak
```

### 4. Verify Proof

```bash
bb verify -k ./target/vk -p ./target/proof --oracle_hash keccak
```

### Full Test (requires bash)

```bash
./test_circuit.sh
```

## 🔧 Circuit Parameters

| Parameter      | Type        | Description           |
| -------------- | ----------- | --------------------- |
| `merkle_root`  | pub Field   | On-chain tree root    |
| `nullifier`    | pub Field   | Verification cache ID |
| `verifier_key` | pub Field   | Verification context  |
| `secret`       | Field       | Private member ID     |
| `isKYCed`      | bool        | KYC compliance        |
| `leaf_index`   | Field       | Position in tree      |
| `merkle_path`  | [Field; 20] | Sibling hashes        |
| `path_indices` | [Field; 20] | Path direction bits   |

## 📐 Tree Configuration

-   **Depth**: 20 (configurable in `main.nr`)
-   **Max Leaves**: 2^20 = 1,048,576
-   **Hash Function**: Poseidon2 (same as polynomial module)

## 🔐 Security Features

-   **Zero-Knowledge**: Membership proven without revealing identity
-   **Nullifiers**: Prevent verification replay
-   **KYC Enforcement**: Cryptographic compliance check
-   **Incremental Updates**: O(log n) member addition/removal

## 📁 File Descriptions

| File                           | Purpose                                  |
| ------------------------------ | ---------------------------------------- |
| `circuit/src/main.nr`          | Noir circuit verifying Merkle membership |
| `utils/merkle_tree.ts`         | TypeScript IMT with insert/update/delete |
| `utils/test_data_generator.js` | Generates Prover.toml test data          |
