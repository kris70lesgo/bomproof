# OpenWrt public firmware case studies

**Status:** two reproducible release case studies for the same OpenWrt x86/64 target. These are useful prototype evaluations, not independent vendors or a representative benchmark.

## Method

For each release, the script downloads the official OpenWrt root filesystem, CycloneDX BOM, and package manifest, checks each artifact against a pinned SHA-256 digest, and scans the root filesystem with the BomLens firmware image pinned by digest:

`ghcr.io/sktelecom/bomlens-firmware@sha256:98bbfc1e26f7d89f09ba51a96f1de7e948da7e3603cabaab54d09ea57b3d10a2`

The generated BOM and official vendor BOM are compared by BOMProof. File-only records are counted but excluded from package matching. Name/version-only candidates without a shared PURL, CPE, or component hash remain in “needs review.”

## Inputs and results

| Release | Root filesystem SHA-256 | Official BOM SHA-256 | Manifest SHA-256 | Declared packages | Observed packages | Excluded file records | Findings: matched / conflict / observed-only / declared-only / review |
| --- | --- | --- | --- | ---: | ---: | ---: | --- |
| 24.10.4 x86/64 | `e7f8ab84eef55c7eb23492de7b0517dbc23fbedaa4abbb680fe64720c309dc03` | `c35c542daff86733081d685ea4ee7f44f24a9094cf84bfd99e6eee32a45e9f99` | `989e9ce44f7e9f8cf4c278d68b300c91a48e3d44980d60afe98fdd37c49a3b65` | 129 | 190 | 487 | 0 / 0 / 81 / 25 / 109 |
| 25.12.0 x86/64 | `11c2f26b9d48c02cbdb3b63d499e1f6413ed62bcdbbea78937b12279b95acb1e` | `44be74b1c336de876a672ad7182ce141007045645056ec0b69465996468c1dea` | `8e94ceacc4813814fa5db300ca601e998f535c24bf5f80cfc0b247df27683d0c` | 136 | 193 | 706 | 0 / 0 / 75 / 25 / 118 |

The 24.10.4 scan yielded 677 component records (487 file records and 190 package records). The 25.12.0 scan yielded 899 records (706 file records and 193 package records). The 24.10.4 naive exact display-name/version candidate count is 24; the 25.12.0 count is 28. Neither count is treated as a verified match because these candidates lack a shared structured identifier.

On 24.10.4, 186/190 observed package records and 54/129 declared records had a PURL, CPE, or component hash; 60 observed records carried CycloneDX evidence and 12 had an artifact location. On 25.12.0, the corresponding counts were 189/193 and 53/136; 56 observed records carried evidence and 13 had an artifact location. Presence of an identifier does not mean both sides use the same comparable identifier.

## What this demonstrates

The prototype can scan a public firmware image, compare the derived CycloneDX BOM with an official release BOM, preserve evidence and coverage details, and surface ambiguous candidates for review. Seeing similar review-heavy outcomes across two releases of the same target is a useful repeatability check for this workflow.

This does **not** establish general precision, recall, vulnerability detection effectiveness, or cross-vendor performance. The two releases share a vendor and architecture. The official BOM is a reference declaration, not complete ground truth for statically linked libraries, generated files, or every scanner-detected asset. “Not observed” describes this scan and extraction scope; it does not prove absence. Scanner-derived vulnerabilities are not independently validated here. CBOM and AI model inventory are also outside this evaluation.

## Reproduce

Requirements: Node.js 20.9+, npm, Docker with at least 2.1 GB available for the scanner image, and network access to the official release files.

```bash
npm install
BOMPROOF_OUTPUT_DIR="$PWD/artifacts/openwrt-24.10.4-rerun" ./scripts/run-openwrt-case-study.sh 24.10.4
BOMPROOF_OUTPUT_DIR="$PWD/artifacts/openwrt-25.12.0-rerun" ./scripts/run-openwrt-case-study.sh 25.12.0
```

The dashboard bundles the exact official and observed BOM pair for each release. Use **Load OpenWrt 24.10.4 case** or **Load OpenWrt 25.12.0 case** to inspect either one.
