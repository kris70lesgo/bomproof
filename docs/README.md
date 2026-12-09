# BOMProof

BOMProof compares a supplier-declared CycloneDX BOM with a firmware-derived CycloneDX BOM and keeps scanner evidence visible during triage. Its current prototype parses both files locally in the browser; it does not upload firmware or BOM contents to a server.

## Run the dashboard

From the repository root:

```bash
npm run dev
```

Open `/bomproof` on the development server. The page starts with a demonstration audit. Choose **Load sample audit** to restore it.

## Scan a firmware image with BomLens

The BomLens CLI files are included under `vendor/bomlens/`; its Apache-2.0 license and notices are kept with the source. Docker is required to run the scanner image. Scan one firmware image and write the output under the ignored `artifacts/` directory:

```bash
./scripts/scan-firmware-bom.sh ./device.bin CameraOS 4.2.0
```

The first scan may download BomLens Docker images and take several minutes. The script refuses to overwrite an existing result directory. To use a different BomLens checkout, set `BOMLENS_HOME`; to change the output directory, set `BOMPROOF_OUTPUT_DIR`.

## Compare the BOMs

In `/bomproof`, upload:

1. The supplier's CycloneDX JSON as **Vendor-declared BOM**.
2. The generated `*_bom.json` as **Firmware-derived BOM**.

The browser compares component identifiers and versions, shows evidence fields that the scanner included, and lets you export a JSON audit. A **Not observed** result means the scanner did not report the declaration; it is not proof that the component is absent. Review firmware extraction coverage, encrypted regions, and ambiguous component identities before treating a difference as confirmed.

The current comparison supports CycloneDX JSON components. It recognizes software libraries, cryptographic assets, and ML model component types already present in the input BOMs. It does not yet independently discover cryptographic usage or AI models from firmware; those findings depend on the upstream scanner's output. The sample audit is illustrative, not measured evaluation data.

## Upstream project

- [BomLens](https://github.com/sktelecom/bomlens) scans firmware and emits CycloneDX SBOMs. BOMProof uses that output as the observed inventory and supplies the declared-versus-observed comparison layer.
- [EMBA](https://github.com/e-m-b-a/emba) is another firmware analysis project and can be used to produce a second observed inventory for manual or research comparison.
