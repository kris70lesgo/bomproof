# OpenWrt public firmware case study

**Status:** one reproducible public release case study; not a representative benchmark.

## Inputs

- Target: OpenWrt 24.10.4, x86/64.
- Root filesystem: `rootfs.tar.gz`, 4.5 MiB, SHA-256 `e7f8ab84eef55c7eb23492de7b0517dbc23fbedaa4abbb680fe64720c309dc03`.
- Declared CycloneDX BOM: official OpenWrt release artifact, SHA-256 `c35c542daff86733081d685ea4ee7f44f24a9094cf84bfd99e6eee32a45e9f99`.
- Package manifest: official OpenWrt release artifact, SHA-256 `989e9ce44f7e9f8cf4c278d68b300c91a48e3d44980d60afe98fdd37c49a3b65`.
- Firmware-derived BOM: BomLens firmware scanner image digest `ghcr.io/sktelecom/bomlens-firmware@sha256:98bbfc1e26f7d89f09ba51a96f1de7e948da7e3603cabaab54d09ea57b3d10a2`.

The upstream files are published under the [OpenWrt 24.10.4 x86/64 release directory](https://downloads.openwrt.org/releases/24.10.4/targets/x86/64/). The case-study script downloads the pinned inputs and verifies all three SHA-256 hashes before scanning. The generated scanner BOM and report are reproducible outputs under ignored `artifacts/`; the app bundles the official vendor BOM and this exact observed BOM for its public sample workflow.

## Observed comparison

The scanner output has 677 root component records. It contains 487 file-level records, which BOMProof excludes from package matching but keeps available in the BOM Explorer. The remaining 190 package-level records are compared with 129 records from OpenWrt's official BOM.

| Result | Count |
| --- | ---: |
| Verified matches | 0 |
| Version conflicts on a shared structured identifier | 0 |
| Needs review | 109 |
| Observed only | 81 |
| Declared only | 25 |

Twenty-four exact display-name and version pairs would be candidate pairs for a naive name/version matcher. BOMProof leaves them for manual review because the two records do not share a PURL, CPE, or component hash. In this release pair, 54 of 129 declared records and 186 of 190 observed records carry at least one of those structured identifiers; identifiers are not necessarily drawn from a shared scheme, so their presence alone does not make them comparable.

Of the 190 package-level observed records, 60 include CycloneDX evidence, 12 include a file location, and 61 include a PURL. The scanner reported that some components had no recoverable versions. These figures describe this one scan and should not be read as general scanner accuracy.

## Interpretation

The result demonstrates the product's intended behavior: the UI distinguishes a structured-identity match from name-only candidates, scanner version differences, unmatched inventory, and ambiguity. A "not observed" finding does not prove absence. A name/version candidate is not counted as a verified match. The large count of review and unmatched records reflects real differences in BOM granularity and identity metadata; it is not a measured false-positive rate.

The OpenWrt BOM is a useful release reference, not complete ground truth for every statically linked library, firmware file, or generated artifact. The scan is one architecture and one release. No broad recall, precision, or cross-vendor claim is supported by these data. Cryptographic certificates/keys and AI model metadata are not independently extracted or evaluated by BOMProof yet.

## Reproduce

Requirements: Node.js 20.9+, npm, Docker with at least 2.1 GB available for the scanner image, and network access for the public release files.

```bash
npm install
BOMPROOF_OUTPUT_DIR="$PWD/artifacts/openwrt-rerun" ./scripts/run-openwrt-case-study.sh
```

Load **Public OpenWrt case** in the dashboard to inspect the bundled pair. For a fresh run, the script verifies the upstream artifact hashes, runs the pinned BomLens image, and writes the machine-readable comparison report.
