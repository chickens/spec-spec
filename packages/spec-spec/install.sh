#!/bin/sh
# Installs the spec-spec binary from the latest GitHub release.
#
#   sh install.sh                 the latest release, into ~/.local/bin
#   sh install.sh v0.2.0          one release
#   SPEC_SPEC_BIN=/usr/local/bin sh install.sh
#
# It downloads with the GitHub CLI (gh) when that is installed, which also
# works while the repository is private, and with curl otherwise.
set -eu

repo="chickens/spec-spec"
tag="${1:-}"
bin="${SPEC_SPEC_BIN:-$HOME/.local/bin}"

case "$(uname -s)" in
  Darwin) os=darwin ;;
  Linux) os=linux ;;
  *) echo "install.sh: no binary for $(uname -s); see the release page for Windows" >&2; exit 1 ;;
esac
case "$(uname -m)" in
  arm64 | aarch64) arch=arm64 ;;
  x86_64 | amd64) arch=x64 ;;
  *) echo "install.sh: no binary for $(uname -m)" >&2; exit 1 ;;
esac
asset="spec-spec-$os-$arch.tar.gz"

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

if command -v gh >/dev/null 2>&1; then
  # With no tag, gh downloads from the latest release.
  gh release download $tag --repo "$repo" --pattern "$asset" --dir "$tmp"
else
  if [ -n "$tag" ]; then path="download/$tag"; else path="latest/download"; fi
  curl --fail --location --silent --show-error --output "$tmp/$asset" "https://github.com/$repo/releases/$path/$asset"
fi

tar -xzf "$tmp/$asset" -C "$tmp"
mkdir -p "$bin"
mv "$tmp/spec-spec" "$bin/spec-spec"
chmod +x "$bin/spec-spec"

echo "Installed $("$bin/spec-spec" --version) at $bin/spec-spec"
case ":$PATH:" in
  *":$bin:"*) ;;
  *) echo "Add $bin to your PATH to run it as spec-spec" ;;
esac
