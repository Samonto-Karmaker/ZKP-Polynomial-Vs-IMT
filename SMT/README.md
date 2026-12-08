# B2B Membership Zero-Knowledge Proof System (SMT)

The Merkle baseline of this branch, using a **static Merkle tree** instead of polynomial commitments. The whole tree is built in one bulk pass from all member secrets. For the benchmark itself see the README in the repository root.

## 📊 Comparison: Polynomial vs SMT

| Aspect               | Polynomial                    | SMT                            |
| -------------------- | ----------------------------- | ------------------------------ |
| **Membership Proof** | Secret is root: P(secret) = 0 | Secret is leaf with valid path |
| **Commitment**       | Polynomial hash               | Merkle root                    |
| **Update Cost**      | O(n) - rebuild; n = 129       | O(n) - rebuild the tree        |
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
│   ├── static_merkle_tree.js    # Static tree used by the benchmark
│   ├── benchmark_smt_helper.js  # Benchmark interface
│   ├── test_data_generator.js   # Test inputs, hash and constants
│   └── merkle_tree.ts           # Incremental tree, not used by the benchmark
├── package.json
├── test_circuit.sh
└── README.md
```

## 🔒 How It Works

### Member Registration

```mermaid
flowchart TD
    A[Collect all users] --> B[secret = hash -> email + salt]
    B --> C[leaf = poseidon2 -> secret]
    C --> D[Build the tree in one bulk pass]
    D --> E[Publish the Merkle root]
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

## 📁 File Descriptions

| File                           | Purpose                                  |
| ------------------------------ | ---------------------------------------- |
| `circuit/src/main.nr`          | Noir circuit verifying Merkle membership |
| `utils/static_merkle_tree.js`     | Static tree: bulk build and Merkle paths |
| `utils/benchmark_smt_helper.js`   | Tree creation, storage and Prover.toml   |
| `utils/merkle_tree.ts`            | Incremental tree, not used by benchmark  |
| `utils/test_data_generator.js` | Generates Prover.toml test data          |
