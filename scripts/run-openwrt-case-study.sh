#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VERSION="24.10.4"
TARGET="x86/64"
BASE="https://downloads.openwrt.org/releases/${VERSION}/targets/${TARGET}"
FIXTURE="$ROOT/artifacts/public-fixtures/openwrt-${VERSION}"
OUTPUT="${BOMPROOF_OUTPUT_DIR:-$ROOT/artifacts/evaluation}"
mkdir -p "$FIXTURE" "$OUTPUT"

fetch_verified() {
  local name="$1" expected="$2"
  local path="$FIXTURE/$name"
  if [[ ! -s "$path" ]]; then curl -fL --retry 3 -o "$path" "$BASE/$name"; fi
  local actual
  if command -v sha256sum >/dev/null 2>&1; then
    actual="$(sha256sum "$path" | awk '{print $1}')"
  else
    actual="$(shasum -a 256 "$path" | awk '{print $1}')"
  fi
  if [[ "$actual" != "$expected" ]]; then
    printf 'SHA-256 mismatch for %s: expected %s, received %s\n' "$name" "$expected" "$actual" >&2
    exit 1
  fi
}

fetch_verified "rootfs.tar.gz" "e7f8ab84eef55c7eb23492de7b0517dbc23fbedaa4abbb680fe64720c309dc03"
fetch_verified "vendor.bom.cdx.json" "c35c542daff86733081d685ea4ee7f44f24a9094cf84bfd99e6eee32a45e9f99"
fetch_verified "openwrt-${VERSION}-x86-64.manifest" "989e9ce44f7e9f8cf4c278d68b300c91a48e3d44980d60afe98fdd37c49a3b65"

export BOMPROOF_OUTPUT_DIR="$OUTPUT"
export SBOM_FIRMWARE_IMAGE="ghcr.io/sktelecom/bomlens-firmware@sha256:98bbfc1e26f7d89f09ba51a96f1de7e948da7e3603cabaab54d09ea57b3d10a2"
"$ROOT/scripts/scan-firmware-bom.sh" "$FIXTURE/rootfs.tar.gz" "OpenWrt_x86_64" "$VERSION"
node --experimental-strip-types "$ROOT/scripts/evaluate-boms.mjs" \
  "$FIXTURE/vendor.bom.cdx.json" \
  "$OUTPUT/OpenWrt_x86_64_${VERSION}/OpenWrt_x86_64_${VERSION}_bom.json" \
  "$OUTPUT/OpenWrt_x86_64_${VERSION}_comparison.json"
