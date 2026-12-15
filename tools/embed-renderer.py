"""Refresh the inline Three.js bundle from the pinned, vendored source.

Run from the project root: python3 tools/embed-renderer.py /path/to/esbuild
Tested with esbuild 0.25.12. No network or new dependencies at runtime.
"""
import re
import subprocess
import sys
from pathlib import Path

path = Path("index.html")
html = path.read_text()
before = "/* BEGIN EMBEDDED THREE.JS */"
after = "/* END EMBEDDED THREE.JS */"
start = html.index(before)
end = html.index(after, start) + len(after)
source = html[:start] + html[end:]
names = sorted(set(re.findall(r"\bTHREE\.([A-Za-z][A-Za-z0-9_]*)", source)))
entry = "export {" + ",".join(names) + "} from './assets/three.js';\n"
bundle = subprocess.run(
    [sys.argv[1], "--bundle", "--format=iife", "--global-name=EmbeddedThree",
     "--minify", "--target=es2020", "--legal-comments=inline"],
    input=entry, text=True, check=True, stdout=subprocess.PIPE,
).stdout.strip()
if "</script" in bundle.lower():
    raise RuntimeError("Unsafe raw script boundary in generated bundle")
generated = ("\nconst embeddedThree=()=>{\n" + bundle +
             "\nreturn EmbeddedThree;\n};\n")
path.write_text(html[:start] + before + generated + after + html[end:])
