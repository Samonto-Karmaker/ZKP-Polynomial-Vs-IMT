# External protocol

This diagram shows the external protocol of PEB-A and PEB-B. It follows the protocol described in the paper.

```mermaid
sequenceDiagram
    participant I as Issuer
    participant H as Holder
    participant V as Verifier
    participant L as Public log

    I->>L: 1. Commit (batch id, commitment h)
    I->>H: 2. Register: membership reference ref
    H->>V: 3. Present ref
    V->>I: 4. Request (ref, verifier key k_V)
    I->>I: 5. Prove: proof pi and nullifier nu
    I->>V: 6. Return (pi, nu, h, batch id)
    V->>L: 7. Check that h is the latest commitment for the batch
    V->>V: 8. Verify the proof
    V->>V: 9. Accept or reject, record nu
```

## Steps

1. **Commit.** The issuer adds members to a batch off-chain. It posts the batch id and the commitment h, a Poseidon2 hash of the coefficient vector, to the public log. A later commitment for the same batch replaces the earlier one.
2. **Register.** The issuer gives the holder a membership reference. The reference decides the batch. The secret and the coefficient vector stay with the issuer.
3. **Present.** The holder gives the reference to a verifier.
4. **Request.** The verifier asks the issuer for a proof for the reference and its verifier key. The issuer accepts the key only if it is registered to that verifier.
5. **Prove.** The issuer looks up the secret, the coefficient vector and the batch. It derives the nullifier from the secret and the verifier key. It runs the prover on the circuit.
6. **Return.** The issuer sends the proof, the nullifier, h and the batch id to the verifier.
7. **Check freshness.** The verifier checks that h is the latest commitment posted for the batch. It rejects older ones before it checks the proof.
8. **Verify.** The verifier checks the proof with the verification key and the public inputs (h, nullifier, verifier key).
9. **Accept or reject.** The verifier accepts if steps 7 and 8 both pass and then records the nullifier.

## Notes

- The circuit checks the commitment, the membership (the polynomial is zero at the member's root), the KYC flag and the nullifier.
- The issuer is trusted to build commitments correctly and to serve proofs only to authenticated verifiers.
- A repeated nullifier usually means re-verification. Whether to reject, rate-limit or accept it is an application choice.
- Nullifiers do not expire when a member's status changes.
- In the default model the issuer is the only prover. A variant where the issuer shares the coefficient vector with holders weakens the threat model and is not the default.
