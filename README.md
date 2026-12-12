# BOMProof

BOMProof compares a supplier-declared CycloneDX BOM with a firmware-derived CycloneDX BOM and keeps scanner evidence visible during triage. BOM files are parsed locally in the browser; the dashboard does not upload firmware or BOM contents to a server.

## Run the app

Requirements: Node.js 20.9 or later, npm, and Docker for firmware scanning.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) or [http://localhost:3000/bomproof](http://localhost:3000/bomproof). Both routes open the demo audit.

## Scan firmware with BomLens

The Apache-2.0 BomLens CLI is included under `vendor/bomlens/`, with its upstream notices. Run a scan:

```bash
./scripts/scan-firmware-bom.sh ./device.bin CameraOS 4.2.0
```

The first scan may download Docker images and take several minutes. Output is written under the ignored `artifacts/` directory. To use another BomLens checkout, set `BOMLENS_HOME`; to change the output path, set `BOMPROOF_OUTPUT_DIR`.

Upload the supplier CycloneDX JSON as **Vendor-declared BOM** and the generated `*_bom.json` as **Firmware-derived BOM**.

## Public firmware case study

Select **Load OpenWrt 24.10.4 case** or **Load OpenWrt 25.12.0 case** on the dashboard to inspect a public release BOM alongside a BomLens scan of its published root filesystem. The two runs cover the same vendor and x86/64 target, so they are repeatable case studies rather than a representative benchmark. File-level scan entries are counted and excluded from package matching; ambiguous name-only candidates stay under review.

The dashboard and BOM Explorer also group recognizable crypto and TLS packages, such as mbedTLS and kernel crypto modules, under **Crypto related**. This name and identifier based view surfaces real inventory and scanner paths; it does not claim that a component is actively used or assess cryptographic algorithms, configuration, or vulnerabilities. CycloneDX `cryptographic-asset` records are shown in the same view when present.

Reproduce the case from a fresh checkout with Docker and network access:

```bash
BOMPROOF_OUTPUT_DIR="$PWD/artifacts/openwrt-24.10.4-rerun" ./scripts/run-openwrt-case-study.sh 24.10.4
BOMPROOF_OUTPUT_DIR="$PWD/artifacts/openwrt-25.12.0-rerun" ./scripts/run-openwrt-case-study.sh 25.12.0
```

The script verifies SHA-256 hashes for the upstream firmware, manifest, and declared BOM, runs a pinned BomLens container image, then writes a JSON comparison report. See [the case-study notes](docs/research/openwrt-case-study.md) for counts, hashes, and limitations.

## Interpretation limits

The comparison supports CycloneDX JSON components and shows evidence fields included by the scanner. **Not observed** means the scanner did not report a declaration; it is not proof that the component is absent. Review firmware extraction coverage, encrypted regions, and ambiguous component identities before treating a difference as confirmed.

The prototype does not independently discover cryptographic usage or AI models from firmware; those findings depend on the upstream scanner's output. The sample audit is illustrative, not measured evaluation data.

## Run checks

Run the parser, matcher, and bundled public-sample regression tests with:

```bash
npm test
npm run lint
npm run build
```

The tests check component identity and evidence handling, plus the expected comparison counts for both bundled OpenWrt cases. They are not a general firmware accuracy benchmark.

## Upstream

- [BomLens](https://github.com/sktelecom/bomlens) scans firmware and emits CycloneDX SBOMs. BOMProof adds the declared-versus-observed comparison layer.
- [EMBA](https://github.com/e-m-b-a/emba) is another firmware analysis project that can produce an observed inventory for comparison.

## License

BOMProof project code is licensed under the MIT License; see [LICENSE](./LICENSE). Vendored BomLens files remain under Apache-2.0 with their upstream license and notices. The Illos upload illustration follows its separate free license, as documented in the component source.
