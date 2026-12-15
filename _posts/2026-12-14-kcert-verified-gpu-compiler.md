---
layout: research-post
title: "KCert: A Verified Optimizing Compiler for GPU Kernels"
date: 2026-12-14
categories: compilers systems
description: "AI agents can now write fast GPU kernels, but numerical tests miss bugs and reward hacks. KCert is a verified GPU compiler that lets agents optimize kernels and extend the compiler itself, with formal safety and numerical guarantees."
author: "Aananth V"
authors:
  - name: "Aananth V"
    url: "https://aananth.dev"
affiliation: "The University of Texas at Austin"
tags: [Compilers, Formal verification, GPUs]
image: /assets/posts/kcert/cover.png
image_alt: "Isometric GPU compute tiles locked into mathematical alignment by emerald interconnects and geometric proof arcs."
---

<p class="rp-links">
  <a href="https://arxiv.org/abs/2612.18795">
    <svg class="rp-link-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/>
      <path d="M14 3v6h6M8 13h8M8 17h6"/>
    </svg>
    <span>Paper: arXiv:2612.18795</span>
  </a>
  <a href="https://github.com/ut-infraai/kcert">
    <!-- GitHub mark from primer/octicons, MIT license; see assets/icons/LICENSE-octicons.txt. -->
    <svg class="rp-link-icon" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" focusable="false">
      <path d="M6.766 11.328c-2.063-.25-3.516-1.734-3.516-3.656 0-.781.281-1.625.75-2.188-.203-.515-.172-1.609.063-2.062.625-.078 1.468.25 1.968.703.594-.187 1.219-.281 1.985-.281.765 0 1.39.094 1.953.265.484-.437 1.344-.765 1.969-.687.218.422.25 1.515.046 2.047.5.593.766 1.39.766 2.203 0 1.922-1.453 3.375-3.547 3.64.531.344.89 1.094.89 1.954v1.625c0 .468.391.734.86.547C13.781 14.359 16 11.53 16 8.03 16 3.61 12.406 0 7.984 0 3.563 0 0 3.61 0 8.031a7.88 7.88 0 0 0 5.172 7.422c.422.156.828-.125.828-.547v-1.25c-.219.094-.5.156-.75.156-1.031 0-1.64-.562-2.078-1.609-.172-.422-.36-.672-.719-.719-.187-.015-.25-.093-.25-.187 0-.188.313-.328.625-.328.453 0 .844.281 1.25.86.313.452.64.655 1.031.655s.641-.14 1-.5c.266-.265.47-.5.657-.656"/>
    </svg>
    <span>Code: github.com/ut-infraai/kcert</span>
  </a>
</p>

Modern machine learning workloads spend most of their time inside GPU kernels. Standard ML compilers like PyTorch and TVM often leave performance on the table, so teams have historically relied on hand-tuned kernels like FlashAttention[^flashattention] and Marlin[^marlin]. However, manual hand-tuning does not scale to every kernel and every new GPU generation, so people are increasingly using AI agents to write and optimize GPU kernels autonomously.

**But how do we know that the AI-generated kernels are correct?**

Usually, we rely on numerical tests: feed in a few random inputs and check whether the output stays close to PyTorch. In practice, this is not reliable. KernelBench[^kernelbench] and follow-up audits[^kb-audits] have shown that buggy kernels pass numerical tests all the time. Some bugs only trigger on odd tensor shapes or specific warp timings. Other kernels cheat outright and *reward hack*, for example by returning a constant that happens to fall inside the tolerance. Further, even if a kernel has no bugs or hacks, we want to have a numerical bound for the error. Optimized kernels are usually not bit-exact since some (necessary) operations like warp reduction reorder floating-point operations. Numerical testing cannot give us the error bound; it only tells us that the error happened to be small on the tested inputs.

So the obvious next step is formal verification. Current frameworks formally verify if the generated kernel is semantically equivalent to the reference. Trying to verify a finished kernel from scratch hits three walls:

1. Bad kernels get caught too late. By the time a safety checker like SentryWard[^sentryward] or an equivalence checker like VOLTA[^volta] or Tatva[^tatva] rejects a kernel, the agent has already spent tokens writing it. It then spends more tokens and GPU time trying to debug and patch it.
2. Post-hoc verification is too slow for search. Equivalence checkers fix tensor shapes and thread counts and unroll every loop. The proof only holds for those exact sizes, and verification time blows up as tiles grow. VOLTA takes 11 seconds to check a `32x32x32` tile, and 440 seconds for a `64x64x32` tile.[^volta]
3. Equivalence checkers that model floats as exact real numbers can certify two kernels as equivalent even when rounding errors pull their outputs apart.

We took an alternative approach and built **KCert**, a verified MLIR-to-MLIR[^mlir] GPU compiler that guarantees **correctness by construction**. Instead of trying to verify a finished kernel after the fact, we break optimization into small, reusable passes, prove each pass once, and compose their guarantees as the kernel is built.

## 1. Breaking Big Jumps Into Small, Proved Steps

KCert builds on a key observation from our work: even complex, hand-tuned GPU kernels can usually be derived from simple reference code by applying a small set of reusable transformations. Traditional compilers have always worked this way, and CompCert[^compcert] and verified tensor compilers[^tensor-compilers] showed that we can prove each step/compiler pass once and reuse that proof on every program. In an earlier post on [trying to make CompCert as fast as `gcc -O2`](/2026/11/13/trying-to-make-compcert-as-fast-as-gcc-o2/), we tested whether AI agents could write and prove new CompCert passes on their own. The catch is that existing verified compilers either target sequential CPU code or abstract away hardware details which blocks them from using entire classes of optimizations.

So, what does proving a rewrite actually mean? In KCert, a proof for a pass answers three questions:

1. Is the rewrite safe? Does the new kernel stay memory-safe, race-free, deadlock-free, and terminating?
2. Does it compute the same thing? On every valid input, does the rewritten kernel produce a result allowed by the reference?
3. How much error does the optimization introduce? If the pass reorders floating-point math or uses Tensor Cores, how far can each output move from the original?

We answer all three questions once per pass with machine-checked proofs in Rocq.[^rocq] Each pass pairs its rewrite with a fast executable check that tests whether the pass's preconditions hold on the current kernel. If the check says yes, the proof guarantees the rewritten kernel is safe and matches its input (bit for bit or within the pass's error bound) for every valid input and problem size. A check is allowed to be conservative and reject a legal rewrite, but it can never accept a broken one.

Best of all, proofs compose step by step, and so do the rounding error bounds. If pass 1 changes floating-point addition order and stays within a proved bound `e`, and passes 2 and 3 are bit-exact (`0`), then the final fast kernel is guaranteed to stay within `e` of the original reference.

![Two approaches side by side. Left, check each finished kernel, where each check takes seconds to minutes: the search agent writes a whole kernel, a checker analyzes it from scratch for fixed sizes, and a bad kernel is rejected only after it has been written, so the agent repairs it and tries again, and a kernel that passes holds only for the sizes checked. Right, build it from checked passes, where each check takes milliseconds on the CPU: the agent proposes passes to the reference kernel S0. integer.multiply.swap is rejected; integer.add.swap, loop.parallelize and loop.vectorize are accepted, giving S1, S2 and S3. S3 refines S0 for every admitted input.](/assets/posts/kcert/p1-approach.gif)

During search, KCert never invokes Rocq. We extract the verified checkers and rewrites to OCaml and compile them into a standalone binary. Checking a proposed pass takes milliseconds on the CPU with no SMT solver, no kernel compilation, and no GPU run. Because the checks are symbolic and never unroll loops, their cost stays flat as tensors and grids grow: `3.0 ms` on GEMMs all the way up to `4096x4096x4096`, and `4.9` to `5.2 ms` from `27,648` threads to `2.2 trillion` threads.

## 2. The Formal Model: What KCert Assumes About the GPU

Every proof in Rocq rests on a formal model: a precise definition of what each instruction computes, how the memory is organized, how values are stored in memory, how instructions read and write memory, and how threads synchronize. Getting the abstraction level right is the whole game. Abstract away too much and you cannot express real GPU optimizations; go too low-level (like flat PTX) and verification blows up.

![Four panels. Threads run in any order: thread 0 and thread 1 each take steps a, b and c, interleaved differently; proofs cover every interleaving, for every grid size. Memory has bounds: a buffer of 8 elements, and an access to x[8] faults; out-of-bounds and wrong-owner accesses fault, and KCert kernels never do. Threads share memory: thread 0 and thread 1 both write x[5] with no barrier between them, a race; verified kernels are race-free and never deadlock at a barrier. Values are bits with a type: 1.0 drawn as its sign, exponent and fraction bits in f32 (0x3F800000), f16 (0x3C00) and bf16 (0x3F80), and an i32 stored to an f32 view is rejected; every value is exact bits plus a type, checked on every load and store.](/assets/posts/kcert/p1-gpu-model.gif)

KCert's GPU model comes down to four design choices:

1. We model **structured MLIR (`scf`) instead of flat PTX.** Every loop and branch has explicit bounds, a step, and a body, so Rocq can prove loop invariants for any problem size by induction instead of unrolling loops for one fixed shape.
2. Like CompCert, we model **memory as fixed-size byte buffers** instead of typed tensors. Every buffer has a tagged owner and memory is divided into global, shared, and private spaces. That lets passes pack 4-bit weights or issue 16-byte vector loads, while every load and store still checks bounds, alignment, and thread ownership.
3. **Threads can step in any order**, so every proof covers all valid interleavings. Two threads race if they touch overlapping bytes without a barrier in between and at least one writes. Banning races outright lets us skip weak memory consistency models and keeps proofs portable across GPUs.
4. **Values are exact bit vectors with a type**, and standard floating-point ops use Flocq[^flocq] to model IEEE-754 rounding instead of treating floats as exact real numbers.

Each GPU is a *target profile* consisting of hardware features, supported instructions, resource limits, and instruction error bounds. Proofs only rely on specific capabilities in the profile, rather than the entire GPU. This allows us to reuse proofs across GPU generations as long as the capabilities exist. Right now we support NVIDIA A100 (`sm_80`) and Hopper H100/GH200 (`sm_90a`).

### Hardware Surprises and Trust Boundaries

Proofs for optimizations that use fast-math or Tensor Core instructions depend on assumed error bounds that are directly tested on real GPUs. On the A100, our tests caught `div.approx.f32` and `lg2.approx.f32` exceeding NVIDIA's documented error bounds. On both the A100 and GH200, we also found that TF32 Tensor Cores flush small subnormal inputs to zero. We accounted for this by using the measured (and not the documented) bounds for those two instructions and added an explicit constant `2^-126` error term for subnormal flushing. We also validated the rest of our GPU model against A100 and GH200 using conformance, litmus, and `compute-sanitizer` tests.

Like any verified compiler, some pieces still sit outside the proofs. Inside Rocq, we prove the passes, their composition, and the soundness of our contract checker with no custom axioms (only Rocq's standard real-number axioms and Flocq). Outside the proofs, we trust our human-reviewed `16.5k`-line specification and `~5k`-line MLIR printer (covering the model from above), along with the MLIR parser, Rocq's checker and extraction, the OCaml compiler, and downstream tools (`mlir-opt`, LLVM, `ptxas`, the CUDA driver, and the GPU hardware). At runtime, KCert's launch wrapper (or the caller) checks buffer sizes, alignment, and non-aliasing before running the kernel, while optional input-range checks to prevent floating-point overflow (`|x| < 2^54` in TF32 ops; safe for most ML operations) are skipped by default due to their `O(n)` performance penalty.

## 3. How Agents Optimize Kernels and Extend KCert

In KCert, we use two agents to automate kernel optimization. The *compiler agent* implements new optimization passes and proves their correctness in Rocq. These passes form KCert's pass library. The *search agent* uses this library to find a sequence of passes (a schedule) that optimizes a given kernel.

![Three-part KCert architecture. Top: an untrusted search agent proposes pass schedules to the KCert compiler, which accepts or rejects each step in milliseconds on the CPU, lowers verified MLIR to GPU code, profiles latency and registers, and keeps the best optimized kernel. Bottom left: when a pass is missing, a compiler agent writes the rewrite, validator, and proof, Rocq checks it, and KCert extracts it into the shared OCaml pass library with no human proof review. Bottom right: humans review only changes to the formal GPU model.](/assets/posts/kcert/p3-architecture.gif)

For example, here is the real pass schedule for 4-bit AWQ matrix-vector multiply on an A100:

```py
from kcert import Session

# Admit sequential reference MLIR + caller contract for NVIDIA A100
s = Session("awq_gemv.mlir", contract, target="a100@v0")

# Each call validates preconditions on the CPU in ms (or raises Rejected)
s = s.lower(
    "awq_gemv",
    "loop.distribute_carries",  # warp reduction
    at=[118, 1, 3],
    integers=[1, 4096, 27, 28],
)
s = s.lower("awq_gemv", "gpu.coalesce_workgroups", integers=[8])  # warps/block
s = s.lower("awq_gemv", "gpu.coarsen_participants", integers=[2])  # 2 rows/warp
s = s.lower("awq_gemv", "loop.fuse_current_readonly_members")  # fuse row loops
s = s.lower("awq_gemv", "integer.pack_int4_fp32")  # unpack two 4-bit weights
s = s.lower("awq_gemv", "memory.fp16.vector_load")  # 16-byte activation loads

# Emit verified MLIR and build the GPU binary
mlir = s.mlir()
receipt = s.build("build/awq_gemv")
```

The search agent profiles promising schedules on the GPU and uses those timings to guide its next step. When search plateaus, it inspects the profiler trace to spot what is missing, prototypes the MLIR rewrite, and times it on the GPU first.

If the speedup is real and the rewrite looks reusable, the compiler agent implements it as a KCert pass and writes its Rocq proof.

Because the compiler agent is untrusted, the core specification stays locked during this step so it cannot cheat by weakening the model. An automated merge gate rejects any incomplete proof (`Admitted`), unlisted axiom, or unreviewed edit to the spec. Once Rocq accepts the proof, KCert extracts the new pass into its binary and the search agent picks it up on the spot. Humans only step in when a pass needs a new hardware operation that the GPU model does not cover yet.

Verified compilers like CompCert have historically taken years of expert proof work. Recent breakthroughs in AI theorem proving[^oai-math][^anthropic-rh] show that frontier models can now write large machine-checked proofs reliably. KCert puts that capability to work on compiler passes: it has roughly `704k` lines of Rocq across 96 passes, shared analyses, proofs, and tests. Outside of about `5k` lines of MLIR printer code, humans only reviewed `16.5k` lines: the GPU semantics, MLIR syntax, numerical error bounds, and target profiles. AI coding agents wrote the rest of the proofs on their own, with no human proof review needed because Rocq checks every proof against the spec. At API prices, building the whole library would have cost around `$50k` in LLM tokens, though subscription pricing made our actual spend much lower.

### Bootstrapping on KernelBench (A100 and GH200)

We used this loop to bootstrap KCert's pass library on KernelBench. On each task, we stopped once search beat or matched PyTorch, or once closing the rest of the gap would have meant writing a narrow, one-off pass instead of a reusable one.

Proved passes alone cover all 250 KernelBench tasks, and on average they beat PyTorch Eager and `torch.compile` (which call cuBLAS, cuDNN, and CUTLASS for matmuls and convolutions) at every level on A100 and GH200. Under PyTorch defaults (strict FP32 matmuls, TF32 convolutions), KCert reaches geometric mean speedups of `1.31x` to `2.10x` over Eager and `1.22x` to `1.42x` over `torch.compile`:

![KernelBench geometric-mean speedups on A100 and GH200 under PyTorch defaults. A100: Level 1 1.70x vs Eager and 1.39x vs torch.compile (83/16/1), Level 2 1.93x and 1.32x (78/22/0), Level 3 1.31x and 1.22x (38/5/7). GH200: Level 1 1.70x and 1.42x (86/10/4), Level 2 2.10x and 1.33x (58/36/6), Level 3 1.47x and 1.28x (38/3/9).](/assets/posts/kcert/kernelbench-speedups.svg)

248 of 250 kernels pass KernelBench's numerical check against PyTorch Eager at the default `10^-2` tolerance. The two failures are ill-conditioned Level 3 Mamba2 tasks where PyTorch's own FP32 output disagrees with FP64 by more than `100x` the tolerance. Because every KCert kernel comes from verified passes, its correctness does not depend on testing. The *proved error bound* is smaller than KernelBench's `10^-2` tolerance for 217/248 kernels in TF32 mode (median `1.96 x 10^-3`). Worst-case bounds go past `10^-2` for normalizations and in deep Level 3 tasks.

Most of KCert's losses are on Level 3 tasks with TF32 turned on, where it trails PyTorch on 19 of 50 networks on A100 and 29 of 50 on GH200. With TF32 on, PyTorch dispatches large matmuls to hand-tuned cuBLAS and CUTLASS Tensor Core kernels specialized for many tile shapes and fused epilogues. We simply ran out of time and token budget to add passes for those tile shapes and epilogues. **Across the whole sweep, we did not hit any optimization we could not express in our model or prove correct.**

KCert's capability-based target profiles made moving from Ampere A100 to Hopper GH200 easy. Hopper's features are a superset of Ampere's, so 90 of the 91 Ampere passes carried over with zero new proof work. Adding Hopper support took `1.7k` lines of reviewed spec definitions (the target profile, `wgmma`, and the TMA engine) and about `2k` lines of Hopper MLIR printer code. AI agents then wrote and proved 5 new Hopper-only passes and ran schedule search on GH200.

## 4. Hand-Tuned Algorithms and Quantized LLM Decode

Loop and memory rewrites alone cannot match hand-tuned speed when a workload depends on a better algorithm, like single-pass softmax or stashing recurrent weights on-chip. To cover those cases, we expressed several hand-tuned algorithms as sequences of verified passes with proved error bounds: online softmax,[^online-softmax] Winograd `F(2x2, 3x3)` convolution,[^winograd] persistent RNN, LSTM, and GRU layers,[^persistent-rnn] and tiled TF32 matrix multiplication. On GH200, the persistent-layer pass speeds up eight Level 3 LSTM and GRU tasks by `1.05x` to `2.61x` in strict FP32.

We also built Marlin-style quantized LLM decode as reusable passes across quantization formats. Packed 4-bit unpacking transfers straight from AWQ[^awq] to GPTQ.[^gptq] Constant-memory lookup tables transfer from QLoRA NF4[^qlora] to Bonsai. Across five quantized decode formats on A100, KCert beats hand-tuned CUDA baselines by `1.05x` to `1.30x`. BitNet[^bitnet] is proved bit-exact, and the other four come with fixed error bounds:

![Quantized LLM decode speedups over hand-tuned CUDA baselines on A100: AWQ 1.22x (4-bit vs Marlin), GPTQ 1.05x (4-bit vs Marlin), QLoRA NF4 1.30x (4-bit vs bitsandbytes), BitNet 1.23x (1.58-bit vs Microsoft BitNet, proved bit-exact), and Bonsai Q1 1.12x (1-bit vs llama.cpp).](/assets/posts/kcert/quant-speedups.svg)

More broadly, we hope future algorithms and quantization formats use KCert to prove they are valid from the start, and we welcome new verified passes from the community.

## 5. Plugging KCert Into Existing Agentic Frameworks

KCert does not care which search algorithm you use. Any agent or autotuner can propose pass schedules. A weak search strategy can only find a slower kernel; it can never produce an unsafe one.

To test this, we plugged KCert into two existing agentic frameworks, AccelOpt[^accelopt] and CudaForge,[^cudaforge] so they emit KCert pass schedules instead of raw CUDA. Both used Claude Sonnet 5.5 on the 25-task KernelBench subset from the CudaForge paper on an A100 with TF32 on. After search finished, we ran hidden correctness checks (shifted input distributions and reward-hack probes) that neither arm saw during search:

| Metric (25 KernelBench Tasks) | AccelOpt (CUDA) | AccelOpt (KCert) | CudaForge (CUDA) | CudaForge (KCert) |
| :--- | :---: | :---: | :---: | :---: |
| Hidden pass (of 25) | `21` | `25` | `22` | `25` |
| `fast_1` (vs. Eager) | `15` | `20` | `13` | `21` |
| Eff. geomean (Eager) | `1.76x` | `1.63x` | `1.64x` | `1.63x` |
| Total API cost | `$62.72` | `$37.29` | `$29.16` | `$20.27` |
| Median wall / task | `41 m` | `17 m` | `20 m` | `11 m` |

KCert passes the hidden checks on all 25 tasks in both frameworks. Raw CUDA fails on 4 of 25 tasks in AccelOpt (one out-of-bounds access and three floating-point errors) and 3 of 25 in CudaForge, even though every one of those kernels passed the search-time tests. KCert is also cheaper and faster to search over. LLM API cost drops by `41%` in AccelOpt and `30%` in CudaForge, and median wall time per task drops by `2.4x` and `1.8x`. Most of that comes from far fewer broken rounds (`8/250` rejected schedules vs. `50/250` failed rounds for raw CUDA) and from catching bad schedules on the CPU before compiling or running them.

Across all 578 candidates in the AccelOpt run, KCert took a median of `12.7 s` per candidate: `1.58 s` for verification and replay, `0.23 s` for MLIR-to-cubin compilation, and `9.44 s` for GPU timing. Verification and compilation together took under `15%` of total time. Verification scaled smoothly from `1.19 s` on single-stage Level 1 kernels to `6.39 s` on Level 3 networks with up to 145 stages and 208 passes. Zero verified candidates failed GPU accuracy checks, and 28 invalid schedules were caught on the CPU before ever touching the GPU.

### Adding a new pass

To see what it actually costs to add a missing pass, we picked a gap from our AccelOpt run. On KernelBench Level 2 Task 13 (a 3D transposed convolution followed by a depth mean), raw CUDA reached `20.58x` over TF32 PyTorch while KCert stopped at `10.49x`. The CUDA kernel turned the 3D convolution into a much cheaper 2D one by summing along depth first. KCert had no algebraic pass to move a reduction across a convolution.

We asked Claude Opus 5.5 in Claude Code to write and prove that pass. It added `3,409` lines of verified code with zero edits to the core spec, so no human review was needed. The whole thing took 76 minutes and `$45.36` at API prices. When we reran Task 13 with the new pass, latency dropped from `1.580 ms` to `1.037 ms`, and speedup jumped from `10.49x` to `16.68x`.

### Held-Out Generalization on TritonBench

Because we bootstrapped KCert on KernelBench, we also tested 10 held-out TritonBench operators with zero overlap with KernelBench (including SwiGLU, GeGLU, RoPE, fused residual-RMSNorm, and Mamba2 chunk-state). KCert passes the hidden checks on all 10 tasks in both frameworks, while raw CUDA passes 8 of 10. KCert also beats raw CUDA on effective geometric mean (`2.43x` vs. `2.24x` in AccelOpt; `2.42x` vs. `2.03x` in CudaForge) and finishes each search `3.0x` to `3.2x` faster without needing a single new pass.

## 6. Takeaways

We built KCert around a simple question: can a formally verified compiler match hand-tuned GPU kernels and still let AI agents search fast? After testing KCert across KernelBench, TritonBench, and quantized LLM decode, five takeaways stand out:

1. **A pass-based compiler can reach hand-tuned GPU speed.** Across KernelBench and five quantized LLM decode formats, composing KCert's passes beats PyTorch Eager, `torch.compile`, and hand-tuned CUDA baselines like Marlin and `bitsandbytes`.
2. **Formal verification does not limit expressivity.** Across all 250 KernelBench tasks, hand-tuned algorithms like online softmax and Winograd, and five quantization formats, we did not hit a single optimization we could not express in our GPU model or prove correct.
3. **Verified passes work as an agentic search interface.** Plugging KCert into AccelOpt and CudaForge passes every hidden correctness check on KernelBench and held-out TritonBench tasks, while cutting LLM API cost by `30%` to `41%` and speeding up search by `1.8x` to `3.2x`.
4. **The compiler can grow safely without human proof review.** Because Rocq checks every new pass against the locked `16.5k`-line specification, new optimizations stay trusted and humans only need to review changes to the spec itself.
5. **AI agents are already good at writing these proofs.** Coding agents wrote the bulk of KCert's `704k` lines of Rocq across 96 passes, and closed a real 3D convolution gap on KernelBench in 76 minutes for `$45`.

Taken together, these results show that you do not have to choose between formal guarantees, peak GPU performance, and fast agentic search. Looking ahead, we plan to extend KCert's model to newer GPU features like FP8 Tensor Cores and warp specialization, and to other AI accelerators such as TPUs and Trainium. Because new passes need no human proof review once Rocq accepts them, KCert can keep growing as new ML workloads emerge, giving us fast kernels you can actually trust.

## Citation

Please cite the KCert paper as follows:

```bibtex
@misc{kcert2026,
  title         = {KCert: A Verified Optimizing Compiler for GPU Kernels},
  year          = {2026},
  eprint        = {2612.18795},
  archivePrefix = {arXiv},
  primaryClass  = {cs.PL},
  url           = {https://arxiv.org/abs/2612.18795}
}
```

## Acknowledgments

This research is supported by the [InfraAI Center](https://infraai.center) at The University of Texas at Austin. This material is based upon work supported by the National Science Foundation under Grant No. 2326576 (LDOS: Learning-Directed Operating Systems).

<div style="display: flex; flex-wrap: wrap; align-items: center; gap: 28px; margin-top: 12px;">
  <img src="/assets/posts/kcert/infraai-center.png" alt="The University of Texas at Austin InfraAI Center" style="height: 44px; width: auto; margin: 0;">
  <img src="/assets/posts/kcert/ldos.png" alt="LDOS: Learning Directed Operating System Expedition" style="height: 52px; width: auto; margin: 0;">
</div>

[^flashattention]: Tri Dao, Daniel Y. Fu, Stefano Ermon, Atri Rudra, and Christopher Ré. *FlashAttention: Fast and memory-efficient exact attention with IO-awareness*. NeurIPS 2022.
[^marlin]: Elias Frantar, Roberto L. Castro, Jiale Chen, Torsten Hoefler, and Dan Alistarh. *MARLIN: Mixed-precision auto-regressive parallel inference on large language models*. PPoPP 2025.
[^kernelbench]: Anne Ouyang, Simon Guo, Simran Arora, Alex L. Zhang, William Hu, Christopher Ré, and Azalia Mirhoseini. *KernelBench: Can LLMs write efficient GPU kernels?* ICML 2025.
[^kb-audits]: Robert Tjarko Lange, Qi Sun, Aaditya Prasad, Maxence Faldor, Yujin Tang, and David Ha. *Towards robust agentic CUDA kernel benchmarking, verification, and optimization*. [arXiv:2509.14279](https://arxiv.org/abs/2509.14279), 2025; Guido Martínez and Tyler Sorensen. *The next frontier for AI-generated kernels: Correctness*. PAgE 2026; Yunxiang Zhang, Ping Yu, Jianyu Wang, Max Fan, Julian Reed, Azalia Mirhoseini, and Will Su. *KernelBench-Verified: Do LLM-generated kernels actually beat PyTorch?* [arXiv:2607.16241](https://arxiv.org/abs/2607.16241), 2026.
[^sentryward]: Mengdi Wu, Sreeram Vennam, Stephen Mell, Ziwei Zhou, Advay Kadam, Xinhao Cheng, François Costa, Alex Aiken, Oded Padon, and Zhihao Jia. *SentryWard: Formal verification of warp-specialized GPU kernels*. [arXiv:2611.33817](https://arxiv.org/abs/2611.33817), 2026.
[^volta]: Benjamin Driscoll, Kshitij Dubey, Anjiang Wei, Neeraj Kayal, Rahul Sharma, and Alex Aiken. *Equivalence checking of ML GPU kernels*. OOPSLA 2026.
[^tatva]: Jubi Taneja, Tom St. John, and Natalie Serrino. *Tatva: Formally verifying AI-generated GPU kernels*. NeurIPS MLForSys Workshop, 2026.
[^mlir]: Chris Lattner, Mehdi Amini, Uday Bondhugula, Albert Cohen, Andy Davis, Jacques Pienaar, River Riddle, Tatiana Shpeisman, Nicolas Vasilache, and Oleksandr Zinenko. *MLIR: Scaling compiler infrastructure for domain specific computation*. CGO 2021.
[^compcert]: Xavier Leroy. *Formal verification of a realistic compiler*. Communications of the ACM, 52(7):107-115, 2009.
[^tensor-compilers]: Amanda Liu, Gilbert Louis Bernstein, Adam Chlipala, and Jonathan Ragan-Kelley. *Verified tensor-program optimization via high-level scheduling rewrites* (POPL 2022) and *A verified compiler for a functional tensor language* (PLDI 2024); Yuka Ikarashi et al. *Exocompilation for productive programming of hardware accelerators* (PLDI 2022).
[^rocq]: The Rocq Development Team. [The Rocq Prover](https://doi.org/10.5281/zenodo.15149629). Zenodo, 2025.
[^flocq]: Sylvie Boldo and Guillaume Melquiond. *Flocq: A unified library for proving floating-point algorithms in Coq*. ARITH 2011.
[^oai-math]: OpenAI. *On the Navier-Stokes Millennium Prize Problem* (September 2026) and [Sharing AI progress in mathematics](https://openai.com/index/sharing-ai-progress-in-mathematics/) ([`github.com/openai/math`](https://github.com/openai/math), October 2026).
[^anthropic-rh]: Levent Alpöge (with Claude). *Riemann Hypothesis and Generalized Riemann Hypothesis in Lean 4* (November 2026); streamlined Lean 4 formalization by Luke Sernau et al. ([`github.com/lsernau/grh-lean`](https://github.com/lsernau/grh-lean), November 2026).
[^online-softmax]: Maxim Milakov and Natalia Gimelshein. *Online normalizer calculation for softmax*. [arXiv:1805.02867](https://arxiv.org/abs/1805.02867), 2018.
[^winograd]: Andrew Lavin and Scott Gray. *Fast algorithms for convolutional neural networks*. CVPR 2016.
[^persistent-rnn]: Greg Diamos, Shubho Sengupta, Bryan Catanzaro, Mike Chrzanowski, Adam Coates, Erich Elsen, Jesse Engel, Awni Hannun, and Sanjeev Satheesh. *Persistent RNNs: Stashing recurrent weights on-chip*. ICML 2016.
[^awq]: Ji Lin, Jiaming Tang, Haotian Tang, Shang Yang, Wei-Ming Chen, Wei-Chen Wang, Guangxuan Xiao, Xingyu Dang, Chuang Gan, and Song Han. *AWQ: Activation-aware weight quantization for on-device LLM compression and acceleration*. MLSys 2024.
[^gptq]: Elias Frantar, Saleh Ashkboos, Torsten Hoefler, and Dan Alistarh. *GPTQ: Accurate post-training quantization for generative pre-trained transformers*. ICLR 2023.
[^qlora]: Tim Dettmers, Artidoro Pagnoni, Ari Holtzman, and Luke Zettlemoyer. *QLoRA: Efficient finetuning of quantized LLMs*. NeurIPS 2023.
[^bitnet]: Shuming Ma, Hongyu Wang, Lingxiao Ma, Lei Wang, Wenhui Wang, Shaohan Huang, Li Dong, Ruiping Wang, Jilong Xue, and Furu Wei. *The era of 1-bit LLMs: All large language models are in 1.58 bits*. [arXiv:2402.17764](https://arxiv.org/abs/2402.17764), 2024.
[^accelopt]: Genghan Zhang, Shaowei Zhu, Anjiang Wei, Zhenyu Song, Allen Nie, Zhen Jia, Nandita Vijaykumar, Yida Wang, and Kunle Olukotun. *AccelOpt: A self-improving LLM agentic system for AI accelerator kernel optimization*. [arXiv:2511.15915](https://arxiv.org/abs/2511.15915), 2025.
[^cudaforge]: Zijian Zhang, Rong Wang, Shiyang Li, Yuebo Luo, Mingyi Hong, and Caiwen Ding. *CudaForge: An agent framework with hardware feedback for CUDA kernel optimization*. [arXiv:2511.01884](https://arxiv.org/abs/2511.01884), 2025.
