# BOMProof research assessment and implementation plan

Assessed 2026-12-10. User selected approximately one week and public open-source firmware. The published hackathon deadline is December 13 at 23:59 AoE (December 14 at 17:29 IST), earlier than a full week from this assessment. Prioritize a reproducible initial result before the deadline; do not describe later work as already submitted or evaluated.

## Honest current assessment

The app is a usable comparison prototype. Explorer and history improve usability but are not the research contribution. There is no representative firmware evaluation, baseline comparison, measured false-positive reduction, calibrated confidence model, or independent cryptographic/AI extraction implemented in the app. BomLens scanning is a vendored upstream integration, not an original discovery method.

Direct code probes found four problems: standard evidence ignored; package identity contradictions ignored in name fallback; unknown versions counted as matches; punctuation-normalized names incorrectly merged. The first is now fixed and covered by five passing regression tests. The remaining three are preserved by scripts/diagnose-research-gaps.mjs. The current diagnostic result is not a benchmark accuracy estimate.

Docker CLI is installed but its engine was not reachable during assessment. Syft and Trivy were not found on PATH. Scanner runs and real-firmware measurements have not been performed during this assessment.

## Proposed research problem

When an IoT vendor supplies software, cryptographic and AI inventory claims, can we verify their consistency with shipped artifacts while explicitly withholding conclusions where identity or scan coverage is inadequate?

Working title: BOMProof: Evidence-backed Cross-BOM Verification for IoT Firmware.

Candidate contribution: a provenance-preserving verification layer that joins software identity, certificate/key facts, and embedded model/runtime metadata; plus a reproducible benchmark with known injected discrepancies. This is a proposal, not a proven novel method. Existing SBOM auditing, binary analysis and evidence standards must be credited.

## Implement in order

1. Correctness foundation. Parse standard evidence, structured PURLs, nested inventories and meaningful asset identifiers. Keep package identity, version verification and evidence sufficiency separate. Add explicit needs-review and unverifiable outcomes. Contradictory identifiers must not be overridden by display-name equality. Ambiguous assignments must be exposed, not silently resolved by input order.
2. Artifact extraction. Use a local isolated scanner worker/CLI with pinned tool versions and artifact SHA-256. Scan extracted public firmware filesystems with two complementary tools where feasible. Record scanner origin and extraction limitations. Tool agreement is not ground truth; correlated tools may agree on the same mistake.
3. Cryptographic evidence. Parse public fixture certificates and keys locally: certificate fingerprints, public-key algorithm and size, expiry at a recorded reference time, and signature/self-signature facts. Never store raw private keys in reports. Separate detected asset presence from claims about active runtime use.
4. AI evidence. Detect actual ONNX model files and read metadata, graph identity, opset and declared producer fields; inventory available runtime packages. Report missing or conflicting metadata. Only evaluate runtime compatibility when a pinned, documented compatibility rule applies. Model presence does not establish execution or provenance.
5. Cross-BOM rules. Link a declared certificate fingerprint to the extracted certificate; link declared model hashes/opsets to extracted models; link runtime requirements to software inventory. Each result includes claim, observed value, artifact path/hash, extractor, rule version, limitations and decision. Avoid claiming cryptographic use solely because libcrypto exists.
6. Reproducible CLI and evaluation. Same engine for UI and CLI, JSON reports, pinned configuration and explicit pass/fail/review policy for CI. Provide a documented pipeline integration example; do not claim integration into SafeIoT without actually deploying it there.

## Dataset and experiment design

Use two layers. Controlled artifacts provide known content; public firmware provides realistic scanner behavior. Public OpenWrt or Buildroot images with matching package manifests are candidates to inspect, not datasets already collected. Manifests are reference evidence for packages, not perfect ground truth for statically linked libraries, overlays, keys or models. Build our own small edge gateway filesystem with known software, fixture certificates and a small public ONNX model for cross-BOM ground truth. Label that controlled fixture clearly as a constructed system.

Create reproducible mutations: missing declaration, wrong version, conflicting PURL ecosystem/namespace, duplicate names/versions, missing certificate, weak fixture key, expired fixture certificate, wrong model hash, missing model metadata, runtime dependency mismatch, and incomplete extraction. Distinguish declaration corruption from scanner misses. Keep non-issues and ambiguous cases as negative controls. Use only synthetic/public test keys.

Initial target, contingent on runtime: 3-5 independent firmware/build targets and 30-50 labeled controlled cases. More mutations of one image are not more independent devices. A one-week expansion can add more images and tool configurations. Never claim this sample establishes general performance across IoT.

Baselines: exact identifier/version comparison; current name-fallback matcher; the improved method with uncertainty handling disabled. Compare scanner coverage separately for upstream generators, rather than treating generators as equivalent implementations of our verification task. Use strong relevant auditing tools when their supported artifact types overlap; JBomAudit is Java-specific and is related work, not a fair firmware baseline.

Metrics: precision/recall of actionable discrepancies, false verified claims, false alarms, abstention/review rate, coverage-versus-error tradeoff, category-level results and runtime/memory. Abstaining on every case is not success. Report counts and denominators. Separate controlled-case results from public-firmware case studies. Group by firmware target and keep tuning cases separate from evaluation cases. Record failures and explain disagreements manually where feasible.

Ablations: remove identifier-conflict checks; remove artifact provenance rules; remove uncertainty handling. Attribute improvement only to modules actually tested. Do not present scanner-supplied confidence as a calibrated correctness probability.

## Work schedule

First: matching/evidence correctness and reproducible controlled fixtures.
Next: crypto/model extractors and a small set of cross-BOM rules.
Then: public firmware runs, baselines, metrics, error analysis and reproducibility package.
Before deadline: freeze evaluated scope and write only supported claims.
Remaining week: broaden dataset, external validity and robustness; do not substitute promised results for measured findings.

## Required inputs

No paid API key or physical board is required for static artifact verification. Use public firmware and model assets with compatible licenses and recorded download hashes. Start a local Docker-compatible engine for Linux scanner/build containers; alternatively use an accessible Linux runner. Actual disk/RAM and runtime needs should be measured on the selected corpus before promising a large experiment. User-provided proprietary firmware is not needed.

## Sources checked

- Official competition and judging: https://safe-iot.com/#hackathon
- Detailed Track 2 description: https://docs.google.com/document/d/1XnCAlX3qjhVQM1xQTWx8th_L-iPoZyyqnb_N_99s_3Y/edit
- CycloneDX 1.6 evidence model: https://cyclonedx.org/docs/1.6/json/#components_items_evidence
- JBomAudit, existing SBOM-versus-binary verification: https://github.com/code-genome/jbomaudit
- JBomAudit paper: https://www.ndss-symposium.org/wp-content/uploads/2025-322-paper.pdf
- UniBOM, IoT inventory generation and analysis: https://doi.org/10.1145/3770501.3770512 (abstract/search excerpt inspected; full paper not retrieved)
- Metadata SBOM benchmark: https://github.com/DeepBitsTechnology/sbom-benchmark
- Controlled binary SCA benchmark candidate: https://github.com/moonkick64/SCA-Benchmark-Dataset

Publication or prize quality cannot be guaranteed. The aim is an original, bounded claim supported by reproducible evidence.
