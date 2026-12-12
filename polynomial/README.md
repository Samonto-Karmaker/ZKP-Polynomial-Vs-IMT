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
    B --> C[Insert User into Batch]
    C --> D[Create/Update Batch Equation]
    D --> E[Emit On-chain Event with Batch Info + Polynomial Hash]
    E --> F[End]
```

**Note**: The batching system automatically handles scalability - when a batch reaches 128 members, new users are placed into a new batch with its own independent polynomial equation.

### Proof Generation & Verification

```mermaid
flowchart TD
    S[Start] --> A[Get Verifier Key + User Info]
    A --> B[Generate Secret = hash -> user_email + salt]
    B --> C[Generate Nullifier = hash -> secret + verifier key]
    C --> D[Fetch Latest Equation for User]
    D --> E[Fetch Latest Equation Hash from On-chain Events]
    E --> F[Generate Proof]

    F --> G{Circuit Checks}
    G --> G1[Equation Hash == On-chain Hash]
    G --> G2[Secret is Root of Equation]
    G --> G3[isKYCed == true]
    G --> G4[Recompute Nullifier == Given Nullifier]

    G1 --> H[Proof Generated]
    G2 --> H
    G3 --> H
    G4 --> H

    H --> I[Prover Org Sends Nullifier and Proof to Verifier Org]
    I --> J{Nullifier Already Used?}
    J -- Yes --> K[Verification Already Done]
    J -- No --> L[On-chain Proof Verification]

    L --> M{Proof Valid?}
    M -- No --> N[Reject Verification]
    M -- Yes --> O[Cache Nullifier to Prevent Reverification]
    O --> P[Verification Successful]

    K --> E1[End]
    N --> E1
    P --> E1
```

## 🛠️ Installation & Setup

### Prerequisites

-   [Noir](https://noir-lang.org/) (latest version)
-   [Node.js](https://nodejs.org/) 18+
-   Git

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

| Parameter         | Type           | Description                                     |
| ----------------- | -------------- | ----------------------------------------------- |
| `polynomial_hash` | `pub Field`    | On-chain polynomial commitment for user's batch |
| `nullifier`       | `pub Field`    | Verification cache identifier                   |
| `verifier_key`    | `pub Field`    | Verification context                            |
| `secret`          | `Field`        | Private member identifier                       |
| `isKYCed`         | `bool`         | KYC compliance status                           |
| `polynomial`      | `[Field; 129]` | Batch-specific membership polynomial            |
