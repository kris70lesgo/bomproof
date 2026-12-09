#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BOMLENS_DIR="${BOMLENS_HOME:-$ROOT/vendor/bomlens}"
FIRMWARE="${1:-}"
PROJECT="${2:-IoTDevice}"
VERSION="${3:-1.0.0}"

if [[ -z "$FIRMWARE" || ! -f "$FIRMWARE" ]]; then
  printf 'Usage: %s <firmware-file> [project-name] [version]\n' "$0" >&2
  exit 2
fi
if [[ ! "$PROJECT" =~ ^[A-Za-z0-9._-]+$ || ! "$VERSION" =~ ^[A-Za-z0-9._-]+$ ]]; then
  printf 'Project and version may contain letters, numbers, dots, underscores, and hyphens only.\n' >&2
  exit 2
fi
if [[ ! -x "$BOMLENS_DIR/scripts/scan-sbom.sh" ]]; then
  printf 'BomLens CLI files are missing from %s. Restore vendor/bomlens or set BOMLENS_HOME.\n' "$BOMLENS_DIR" >&2
  exit 1
fi
if ! command -v docker >/dev/null 2>&1; then
  printf 'Docker is required by BomLens.\n' >&2
  exit 1
fi

FIRMWARE_ABS="$(cd "$(dirname "$FIRMWARE")" && pwd)/$(basename "$FIRMWARE")"
OUTPUT_ROOT="${BOMPROOF_OUTPUT_DIR:-$ROOT/artifacts}"
DEST="$OUTPUT_ROOT/${PROJECT}_${VERSION}"
if [[ -e "$DEST" ]]; then
  printf 'Output already exists: %s\nChoose a new version or remove it manually.\n' "$DEST" >&2
  exit 1
fi

mkdir -p "$OUTPUT_ROOT"
WORKDIR="$(mktemp -d "$OUTPUT_ROOT/.bomproof-scan.XXXXXX")"
cleanup() { rm -rf "$WORKDIR"; }
trap cleanup EXIT

printf 'Scanning firmware with BomLens. The first run may pull Docker images.\n'
(
  cd "$WORKDIR"
  "$BOMLENS_DIR/scripts/scan-sbom.sh" \
    --project "$PROJECT" \
    --version "$VERSION" \
    --target "$FIRMWARE_ABS" \
    --firmware \
    --all \
    --generate-only
)

RESULT="$WORKDIR/${PROJECT}_${VERSION}"
if [[ ! -s "$RESULT/${PROJECT}_${VERSION}_bom.json" ]]; then
  printf 'BomLens finished without producing a CycloneDX BOM. See its scan output above.\n' >&2
  exit 1
fi
mv "$RESULT" "$DEST"
printf '\nFirmware-derived BOM: %s/%s_%s_bom.json\n' "$DEST" "$PROJECT" "$VERSION"
printf 'Upload that JSON as the observed BOM in the /bomproof dashboard.\n'
