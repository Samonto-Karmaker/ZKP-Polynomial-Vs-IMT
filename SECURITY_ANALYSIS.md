# Security analysis summary

This file summarizes the security analysis of Polynomial Equation Batching (PEB) from the paper that accompanies this artifact.
It is a summary. The definitions and proofs are in the paper.
The benchmarks in this repository measure performance only. They do not test security.

## Constructions

PEB commits to a batch of up to 128 members as the roots of one monic polynomial over the BN254 scalar field.
The public state of a batch is one Poseidon2 hash of the coefficient vector.
A member proves membership with a zero-knowledge proof that the polynomial evaluates to zero at the member's root.

| Variant | Root of the polynomial | Extra assumption |
|---|---|---|
| PEB-A | the member secret | Private Polynomial Assumption: the issuer keeps the coefficient vector private and never discloses any coefficient |
| PEB-B | Poseidon2 of the member secret | none beyond the common assumptions |

The Merkle baselines (IMT and SMT) hash each secret into a leaf. They share one membership circuit and differ only in how the tree is built.

## Model

- The issuer builds every batch, keeps the secrets and the coefficient vectors, and acts as the prover.
- The issuer posts each batch commitment to a public log. The log authenticates who posts.
- A verifier has a registered verifier key. The nullifier is derived from the member secret and that key.
- The adversary sees the proving key, the verification key, the log and the member references. It never sees the secrets or the coefficient vectors.
  It may act as a verifier and may request proofs adaptively.

## Assumptions

- Collision resistance and preimage resistance of Poseidon2.
- Zero-knowledge and simulation-extractability of the zk-SNARK (UltraHonk). The SNARK uses a universal structured reference string.
- Keyed indistinguishability of Poseidon2. This is a non-standard assumption. It is used only for nullifier unlinkability.

## Properties

| Property | PEB-A | PEB-B |
|---|---|---|
| Correctness | yes | yes |
| Zero-knowledge | yes | yes |
| Soundness (forgery bound) | q * eps_ZK + eps_SE + eps_Poseidon | q * eps_ZK + eps_SE + 2 * eps_Poseidon |
| State binding | yes, under collision resistance | yes, under collision resistance |
| Append-only consistency | yes, up to the batch capacity | yes, up to the batch capacity |
| Public verifiability | yes | yes |
| Revocation | possible in principle by regenerating the batch | possible in principle by regenerating the batch |

Here q is the number of proof queries. eps_ZK, eps_SE and eps_Poseidon bound the zero-knowledge advantage, the extractor failure and the collision advantage.
Revocation is not implemented or benchmarked. Revoking one member changes the batch commitment. All proofs against the old commitment are then rejected.

## Algebraic attacks on PEB

- **Full-vector leakage.** If the coefficient vector of a PEB-A batch is exposed, root finding over the field recovers every member secret in the batch.
- **Multi-state polynomial division.** Two exposed versions of the same batch polynomial are linked by their quotient or greatest common divisor.
  In PEB-A this recovers the changed secret.

PEB-B roots are Poseidon2 hashes of the secrets. Leaked coefficients reveal only hashed roots.
For high-entropy secrets, recovering a secret from such a root requires breaking the preimage resistance of Poseidon2.
PEB-A relies on custody instead. Only the issuer holds the vector and only the commitment is published.

The choice between the variants is a custody question. It is not a security ranking.

## Comparison with Merkle trees

This analysis does not claim that PEB is at least as secure as a Merkle tree, or strictly better.
Merkle trees store hashed leaves, so they do not have the algebraic exposure above.
PEB-A adds an operational assumption. PEB-B removes it for high-entropy secrets.

## Limits

- Proving is issuer-custodial. Members cannot prove membership alone in the default model. The issuer must stay online and sees every verification request.
- Nullifiers do not expire when a member's status changes.
- There is no claim of membership-set hiding, side-channel resistance or post-quantum security.
- The batch size of 128 is fixed at compile time.
- The performance results come from single runs per machine.
