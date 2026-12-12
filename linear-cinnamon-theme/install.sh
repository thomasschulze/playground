#!/usr/bin/env bash
# Install the Linear themes and folder icons for the current user.
#
#   ./install.sh                     copy themes to ~/.themes and icons to ~/.icons
#   ./install.sh dark [ICONS]        ... and switch Cinnamon to Linear-Dark
#   ./install.sh light [ICONS]       ... and switch Cinnamon to Linear-Light
#   ./install.sh remove              delete everything again
#
# ICONS: indigo (default), lavender, graphite, mono or keep (leave icons as they are)
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
themes="$HOME/.themes"   # read by Cinnamon, Muffin and GTK alike
icons="$HOME/.icons"
icon_sets=(Linear-Indigo Linear-Lavender Linear-Graphite Linear-Mono)

remove() {
  rm -rf "$themes/Linear-Light" "$themes/Linear-Dark"
  for set in "${icon_sets[@]}"; do rm -rf "${icons:?}/$set"; done
  echo "Linear-Themes und -Icons entfernt."
}

install_all() {
  mkdir -p "$themes" "$icons"
  for theme in Linear-Light Linear-Dark; do
    rm -rf "${themes:?}/$theme"
    cp -r "$here/themes/$theme" "$themes/$theme"
  done
  for set in "${icon_sets[@]}"; do
    rm -rf "${icons:?}/$set"
    cp -r "$here/icons/$set" "$icons/$set"
  done
  gtk-update-icon-cache -q -f -t "$icons"/Linear-* 2>/dev/null || true
  echo "Installiert: Themes in $themes, Ordner-Icons in $icons"
}

apply() {
  local theme="$1" scheme="$2" icon_choice="$3"
  gsettings set org.cinnamon.theme name "$theme"
  gsettings set org.cinnamon.desktop.interface gtk-theme "$theme"
  gsettings set org.cinnamon.desktop.wm.preferences theme "$theme"
  # libadwaita apps only follow the light/dark preference
  gsettings set org.x.apps.portal color-scheme "$scheme" 2>/dev/null || true
  gsettings set org.gnome.desktop.interface color-scheme "$scheme" 2>/dev/null || true
  if [ "$icon_choice" != keep ]; then
    local name="Linear-${icon_choice^}"
    gsettings set org.cinnamon.desktop.interface icon-theme "$name"
    echo "Icons: $name"
  fi
  echo "Aktiv: $theme"
}

check_icons() {
  case "${1:-indigo}" in
    indigo|lavender|graphite|mono|keep) ;;
    *) echo "Unbekannte Icon-Farbe: $1 (indigo, lavender, graphite, mono, keep)"; exit 1 ;;
  esac
}

case "${1:-}" in
  "")     install_all ;;
  dark)   check_icons "${2:-}"; install_all; apply Linear-Dark prefer-dark "${2:-indigo}" ;;
  light)  check_icons "${2:-}"; install_all; apply Linear-Light prefer-light "${2:-indigo}" ;;
  remove) remove ;;
  *)      sed -n '2,10p' "$0"; exit 1 ;;
esac
