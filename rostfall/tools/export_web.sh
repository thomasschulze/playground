#!/usr/bin/env bash
# Web-Export für das Hosting als Artifact (Grenze 32 MiB pro Datei):
#   1. headless Export des Presets "Web" (ohne Threads) nach build/web/
#   2. Kopie nach build/web_artifact/; index.wasm (~38 MB) und index.pck werden gzip-komprimiert und
#      Base64-kodiert als index.wasm.b64.txt / index.pck.b64.txt abgelegt (das Hosting erlaubt nur
#      bekannte Dateitypen, max. 32 MiB pro Datei; .pck und .gz gehören nicht dazu)
#   3. index.html: fetch-Shim vor index.js, der *.wasm / *.pck aus der .b64.txt lädt, dekodiert und im
#      Browser per DecompressionStream entpackt; ensureCrossOriginIsolationHeaders=false (kein Service-Worker)
#   tools/export_web.sh            # Export + Nachbearbeitung
#   tools/export_web.sh --no-export   # nur Nachbearbeitung eines vorhandenen build/web/
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$ROOT/build/web"
OUT="$ROOT/build/web_artifact"
GODOT="${GODOT:-godot}"

# build/ liegt im Projekt: .gdignore verhindert, dass der Editor die exportierten PNGs importiert (index.png.import …)
mkdir -p "$ROOT/build"
touch "$ROOT/build/.gdignore"
if [[ "${1:-}" != "--no-export" ]]; then
	mkdir -p "$SRC"
	"$GODOT" --headless --path "$ROOT" --export-release Web "$SRC/index.html"
fi
[[ -f "$SRC/index.wasm" ]] || { echo "Kein Web-Export in $SRC" >&2; exit 1; }

rm -rf "$OUT"
mkdir -p "$OUT"
cp "$SRC"/index.* "$OUT"/
rm -f "$OUT"/*.import
for f in index.wasm index.pck; do
	gzip -9 -n -c "$OUT/$f" | base64 -w 0 > "$OUT/$f.b64.txt"
	rm "$OUT/$f"
done

python3 - "$OUT/index.html" <<'PY'
import re, sys
path = sys.argv[1]
html = open(path, encoding="utf-8").read()
shim = """<script>
// ROSTFALL: index.wasm und index.pck liegen gzip+Base64-kodiert als *.b64.txt neben der Seite
// (Dateityp- und Größenlimit des Hostings); hier werden sie dekodiert und entpackt.
(function () {
	const nativeFetch = window.fetch.bind(window);
	const TYPES = { wasm: 'application/wasm', pck: 'application/octet-stream' };
	function decode(b64) {
		const bin = atob(b64.trim());
		const bytes = new Uint8Array(bin.length);
		for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
		return bytes;
	}
	window.fetch = function (input, init) {
		const url = typeof input === 'string' ? input : (input instanceof URL ? input.href : input.url);
		const m = /\\.(wasm|pck)(\\?.*)?$/.exec(url);
		if (!m) return nativeFetch(input, init);
		const packed = url.slice(0, m.index) + '.' + m[1] + '.b64.txt' + (m[2] || '');
		return nativeFetch(packed, init).then(function (r) {
			if (!r.ok) throw new Error(packed + ': HTTP ' + r.status);
			return r.text();
		}).then(function (text) {
			const stream = new Blob([decode(text)]).stream().pipeThrough(new DecompressionStream('gzip'));
			return new Response(stream, { headers: { 'Content-Type': TYPES[m[1]] } });
		});
	};
})();
</script>
"""
tag = '<script src="index.js"></script>'
assert tag in html, "index.js-Tag nicht gefunden"
html = html.replace(tag, shim + "\t\t" + tag, 1)
html, n = re.subn(r'"ensureCrossOriginIsolationHeaders":\s*true', '"ensureCrossOriginIsolationHeaders":false', html)
assert n == 1, "GODOT_CONFIG.ensureCrossOriginIsolationHeaders nicht gefunden"
open(path, "w", encoding="utf-8").write(html)
PY

echo "Web-Artifact: $OUT"
find "$OUT" -type f -printf '%s %f\n' | sort -rn | awk '{printf "  %-32s %8.1f MB\n", $2, $1/1048576}'
largest=$(find "$OUT" -type f -printf '%s\n' | sort -n | tail -1)
(( largest < 32 * 1024 * 1024 )) || { echo "Datei über 32 MiB!" >&2; exit 1; }
