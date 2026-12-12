> **Note.** The steps below were written for an earlier version of this project.
> `nargo prove` and `nargo verify` do not exist in Nargo 1.0.0-beta.15.
> The benchmark uses `nargo compile`, `nargo execute`, `bb write_vk`, `bb prove` and `bb verify`.
> See `test_circuit.sh` for the exact commands. For the benchmark itself see the README in the repository root.

# B2B Membership Zero-Knowledge Proof System

A privacy-preserving membership verification system for B2B organizations using zero-knowledge proofs. This project enables organizations to verify business relationships without revealing sensitive membership information.

## 📋 System Workflow

### Organization Setup

```mermaid
flowchart TD
    A[Start: Create Organization] --> B{Salt Provided?}
    B -- Yes --> C[Use Admin Provided Salt]
    B -- No --> D[System Autogenerates Salt]
    C --> E[Organization Created with Unique Salt]
    D --> E[Organization Created with Unique Salt]
    E --> F[End]
```

### Member Registration

```mermaid
flowchart TD
    A[Start: Add User to Organization] --> B[Generate Secret = hash -> user_email + salt]
    B --> C[Derive Batch Root = poseidon2 -> secret]
    C --> D[Insert Root into Batch]
    D --> E[Create/Update Batch Equation]
    E --> F[Emit On-chain Event with Batch Info + Polynomial Hash]
    F --> G[End]
```

**Note**: The batching system automatically handles scalability - when a batch reaches 128 members, new users are placed into a new batch with its own independent polynomial equation.

### Proof Generation & Verification

```mermaid
flowchart TD
    S[Start] --> A[Get Verifier Key + User Info]
    A --> B[Generate Secret = hash -> user_email + salt]
    B --> C[Derive hashed_secret = poseidon2 -> secret]
    C --> D[Generate Nullifier = hash -> hashed_secret + verifier key]
    D --> E[Fetch Latest Equation for User]
    E --> F[Fetch Latest Equation Hash from On-chain Events]
    F --> G[Generate Proof]

    G --> H{Circuit Checks}
    H --> H1[Equation Hash == On-chain Hash]
    H --> H2[poseidon2(secret) is Root of Equation]
    H --> H3[isKYCed == true]
    H --> H4[Recompute Nullifier == Given Nullifier]

    H1 --> I[Proof Generated]
    H2 --> I
    H3 --> I
    H4 --> I

    I --> J[Prover Org Sends Nullifier and Proof to Verifier Org]
    J --> K{Nullifier Already Used?}
    K -- Yes --> L[Verification Already Done]
    K -- No --> M[On-chain Proof Verification]

    M --> N{Proof Valid?}
    N -- No --> O[Reject Verification]
    N -- Yes --> P[Cache Nullifier to Prevent Reverification]
    P --> Q[Verification Successful]

    L --> R[End]
    O --> R
    Q --> R
```

## 🛠️ Installation & Setup

### Prerequisites

- [Noir](https://noir-lang.org/) (latest version)
- [Node.js](https://nodejs.org/) 18+
- Git

### Installation

1. **Clone the repository**

    ```bash
    git clone <repository-url>
    cd zkp/b2b_membership
    ```

2. **Install Noir dependencies**

    ```bash
    cd circuit
    nargo check
    ```

3. **Compile the circuit**
    ```bash
    nargo compile
    ```

## 🚀 Usage

### Generating a Proof

1. **Prepare input data** in `Prover.toml`:

    ```toml
    polynomial_hash = "0x..."
    nullifier = "0x..."
    verifier_key = "0x..."
    secret = "0x..."
    isKYCed = true
    polynomial = ["0x...", "0x...", ...]
    ```

2. **Generate the witness, key and proof**:

    ```bash
    nargo execute
    bb write_vk -b ./target/b2b_membership.json -o ./target --oracle_hash keccak
    bb prove -b ./target/b2b_membership.json -w ./target/b2b_membership.gz -o ./target --oracle_hash keccak
    ```

3. **Verify the proof**:
    ```bash
    bb verify -k ./target/vk -p ./target/proof --oracle_hash keccak
    ```

## 🔧 Circuit Parameters

| Parameter         | Type           | Description                                                   |
| ----------------- | -------------- | ------------------------------------------------------------- |
| `polynomial_hash` | `pub Field`    | On-chain polynomial commitment for user's batch               |
| `nullifier`       | `pub Field`    | Verification cache identifier                                 |
| `verifier_key`    | `pub Field`    | Verification context                                          |
| `secret`          | `Field`        | Private member identifier (circuit derives Poseidon2(secret)) |
| `isKYCed`         | `bool`         | KYC compliance status                                         |
| `polynomial`      | `[Field; 129]` | Batch-specific membership polynomial                          |
