// Times the PEB batch commitment: one Poseidon2 hash over 129 coefficients.
// Run from the repository root: node commit_cost.js
const crypto = require("crypto")
const { realPoseidon2Hash, FIELD_PRIME } = require("./polynomial/utils/test_data_generator")
const { addRoot } = require("./polynomial/utils/benchmark_poly_helper")

const BATCH_SIZE = 128
const BATCHES = 100
const ROUNDS = 10
const WARMUP_ROUNDS = 2

const randomField = () => BigInt("0x" + crypto.randomBytes(32).toString("hex")) % FIELD_PRIME

// PEB-A uses the secret as the root. PEB-B uses Poseidon2 of the secret.
const variants = { "PEB-A": (s) => s, "PEB-B": (s) => BigInt(realPoseidon2Hash([s])) }

function buildBatch(roots) {
    let poly = [1n]
    for (const root of roots) poly = addRoot(poly, root)
    return poly
}

function timeMs(fn) {
    const start = process.hrtime.bigint()
    const value = fn()
    return [Number(process.hrtime.bigint() - start) / 1e6, value]
}

const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length
const sd = (a) => Math.sqrt(a.reduce((x, y) => x + (y - mean(a)) ** 2, 0) / (a.length - 1))

console.log(`node ${process.version}, ${BATCHES} batches x ${ROUNDS} rounds per variant`)
for (const [name, toRoot] of Object.entries(variants)) {
    const rootSets = Array.from({ length: BATCHES }, () =>
        Array.from({ length: BATCH_SIZE }, () => toRoot(randomField())),
    )
    for (let r = 0; r < WARMUP_ROUNDS; r++) rootSets.forEach((s) => realPoseidon2Hash(buildBatch(s)))

    const build = []
    const commit = []
    const ratio = []
    for (let r = 0; r < ROUNDS; r++) {
        let b = 0
        let c = 0
        for (const roots of rootSets) {
            const [buildMs, poly] = timeMs(() => buildBatch(roots))
            const [commitMs] = timeMs(() => realPoseidon2Hash(poly))
            b += buildMs
            c += commitMs
        }
        build.push(b / BATCHES)
        commit.push(c / BATCHES)
        ratio.push(c / b)
    }

    const show = (a, d) => `${mean(a).toFixed(d)} (sd ${sd(a).toFixed(d)})`
    console.log(`${name}: build=${show(build, 3)} ms  commit=${show(commit, 3)} ms  commit/build=${show(ratio, 2)}`)
}
