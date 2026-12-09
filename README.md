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

## Interpretation limits

The comparison supports CycloneDX JSON components and shows evidence fields included by the scanner. **Not observed** means the scanner did not report a declaration; it is not proof that the component is absent. Review firmware extraction coverage, encrypted regions, and ambiguous component identities before treating a difference as confirmed.

The prototype does not independently discover cryptographic usage or AI models from firmware; those findings depend on the upstream scanner's output. The sample audit is illustrative, not measured evaluation data.

## Upstream

- [BomLens](https://github.com/sktelecom/bomlens) scans firmware and emits CycloneDX SBOMs. BOMProof adds the declared-versus-observed comparison layer.
- [EMBA](https://github.com/e-m-b-a/emba) is another firmware analysis project that can produce an observed inventory for comparison.

## License

BOMProof project code is licensed under the MIT License; see [LICENSE](./LICENSE). Vendored BomLens files remain under Apache-2.0 with their upstream license and notices. The Illos upload illustration follows its separate free license, as documented in the component source.
