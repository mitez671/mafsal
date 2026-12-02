"""Bundle the offline workshop into one file."""
import base64
from pathlib import Path
import sys

assets = Path(__file__).resolve().parent / "app/src/main/assets"
html = (assets / "index.html").read_text(encoding="utf-8")
style = (assets / "board.css").read_text(encoding="utf-8")
font = base64.b64encode((assets / "arabic.woff").read_bytes()).decode("ascii")
style = style.replace('url("arabic.woff")', f'url(data:font/woff;base64,{font})')
html = html.replace('<link rel="stylesheet" href="board.css">', f'<style>\n{style}\n</style>')
for name in ("mechanics.js", "graph.js", "board.js"):
    html = html.replace(f'<script defer src="{name}"></script>', "")
    script = (assets / name).read_text(encoding="utf-8")
    html = html.replace("</body>", f"<script>\n{script}\n</script>\n</body>")
Path(sys.argv[1]).write_text(html, encoding="utf-8")
