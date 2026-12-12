#!/usr/bin/env bash
# Build Linear-Light and Linear-Dark from the Arc theme sources.
#
# Needs: curl, python3, meson, ninja, sassc, inkscape, glib-compile-resources
#   sudo apt install meson ninja-build sassc inkscape libglib2.0-bin
#
# Result: ./themes/Linear-Light, ./themes/Linear-Dark and the folder icon
# themes in ./icons (Linear-Indigo, Linear-Lavender, Linear-Graphite, Linear-Mono)
set -euo pipefail

ARC_VERSION=20221218
ARC_URL="http://archive.ubuntu.com/ubuntu/pool/universe/a/arc-theme/arc-theme_${ARC_VERSION}.orig.tar.gz"
ARC_SHA256=aa32825da7e2329fdaac64d35f0afab85e2e2f3c71cc41547bafafa379444ccf
CINNAMON_VERSION=5.4   # newest Cinnamon style in Arc; works with Cinnamon 6.x

here="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

echo "==> Arc ${ARC_VERSION} herunterladen"
curl -fsSL -o "$work/arc.tar.gz" "$ARC_URL"
echo "${ARC_SHA256}  $work/arc.tar.gz" | sha256sum -c --quiet
tar -xzf "$work/arc.tar.gz" -C "$work"
src="$work/arc-theme-${ARC_VERSION}"

echo "==> Linear-Farben und -Formen anwenden"
python3 "$here/tools/recolor.py" "$src"

echo "==> Bauen"
meson setup "$work/build" "$src" \
  --prefix="$work/install" \
  -Dthemes=cinnamon,gtk2,gtk3,gtk4,metacity \
  -Dvariants=light,lighter,dark \
  -Dtransparency=false \
  -Dcinnamon_version="$CINNAMON_VERSION" >/dev/null
ninja -C "$work/build" install >/dev/null

# Linear-Light: GTK parts come from Arc's "lighter" variant (light sidebars),
# Cinnamon and window frames from "light" (Cinnamon has no lighter variant).
out="$work/install/share/themes"
for part in gtk-2.0 gtk-3.0 gtk-4.0; do
  rm -rf "$out/Linear-Light/$part"
  cp -r "$out/Linear-Lighter/$part" "$out/Linear-Light/$part"
done

echo "==> Linear-Ergänzungen einspielen"
for variant in Light Dark; do
  theme="$work/install/share/themes/Linear-$variant"
  lower="$(echo "$variant" | tr 'A-Z' 'a-z')"
  cat "$here/extras/cinnamon-$lower.css" >> "$theme/cinnamon/cinnamon.css"
  for gtk in gtk-3.0 gtk-4.0; do
    cat "$here/extras/$gtk-$lower.css" >> "$theme/$gtk/gtk.css"
    if [ -f "$theme/$gtk/gtk-dark.css" ]; then
      cat "$here/extras/$gtk-dark.css" >> "$theme/$gtk/gtk-dark.css"
    fi
  done
  if [ -d "$here/extras/thumbnails/$variant" ]; then
    cp "$here/extras/thumbnails/$variant/cinnamon.png" "$theme/cinnamon/thumbnail.png"
  fi
done

rm -rf "$here/themes"
mkdir -p "$here/themes"
cp -r "$work/install/share/themes/Linear-Light" "$work/install/share/themes/Linear-Dark" "$here/themes/"
echo "==> Ordner-Icons erzeugen"
rm -rf "$here/icons"
python3 "$here/tools/folder_icons.py" "$here/icons"

echo "==> Fertig: $here/themes und $here/icons"
