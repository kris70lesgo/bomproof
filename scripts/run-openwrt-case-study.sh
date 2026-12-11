#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VERSION="${1:-24.10.4}"
TARGET="x86/64"
BASE="https://downloads.openwrt.org/releases/${VERSION}/targets/${TARGET}"
FIXTURE="${BOMPROOF_FIXTURE_DIR:-$ROOT/artifacts/public-fixtures/openwrt-${VERSION}}"
OUTPUT="${BOMPROOF_OUTPUT_DIR:-$ROOT/artifacts/evaluation}"
case "$VERSION" in
  24.10.4)
    ROOTFS_SHA256="e7f8ab84eef55c7eb23492de7b0517dbc23fbedaa4abbb680fe64720c309dc03"
    BOM_SHA256="c35c542daff86733081d685ea4ee7f44f24a9094cf84bfd99e6eee32a45e9f99"
    MANIFEST_SHA256="989e9ce44f7e9f8cf4c278d68b300c91a48e3d44980d60afe98fdd37c49a3b65"
    ;;
  25.12.0)
    ROOTFS_SHA256="11c2f26b9d48c02cbdb3b63d499e1f6413ed62bcdbbea78937b12279b95acb1e"
    BOM_SHA256="44be74b1c336de876a672ad7182ce141007045645056ec0b69465996468c1dea"
    MANIFEST_SHA256="8e94ceacc4813814fa5db300ca601e998f535c24bf5f80cfc0b247df27683d0c"
    ;;
  *)
    printf 'Supported OpenWrt releases: 24.10.4, 25.12.0\n' >&2
    exit 2
    ;;
esac
mkdir -p "$FIXTURE" "$OUTPUT"

fetch_verified() {
  local name="$1" expected="$2" remote_name="${3:-$1}"
  local path="$FIXTURE/$name"
  if [[ ! -s "$path" ]]; then curl -fL --retry 3 -o "$path" "$BASE/$remote_name"; fi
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

fetch_verified "rootfs.tar.gz" "$ROOTFS_SHA256" "openwrt-${VERSION}-x86-64-rootfs.tar.gz"
fetch_verified "vendor.bom.cdx.json" "$BOM_SHA256" "openwrt-${VERSION}-x86-64.bom.cdx.json"
fetch_verified "openwrt-${VERSION}-x86-64.manifest" "$MANIFEST_SHA256"

export BOMPROOF_OUTPUT_DIR="$OUTPUT"
export SBOM_FIRMWARE_IMAGE="ghcr.io/sktelecom/bomlens-firmware@sha256:98bbfc1e26f7d89f09ba51a96f1de7e948da7e3603cabaab54d09ea57b3d10a2"
"$ROOT/scripts/scan-firmware-bom.sh" "$FIXTURE/rootfs.tar.gz" "OpenWrt_x86_64" "$VERSION"
node --experimental-strip-types "$ROOT/scripts/evaluate-boms.mjs" \
  "$FIXTURE/vendor.bom.cdx.json" \
  "$OUTPUT/OpenWrt_x86_64_${VERSION}/OpenWrt_x86_64_${VERSION}_bom.json" \
  "$OUTPUT/OpenWrt_x86_64_${VERSION}_comparison.json"
