"""Reproduz validação do símbolo. Python 3 + cairosvg + Pillow.
Uso: python verify.py /caminho/fora-do-repo/exports
Script novo: validar em ambiente DEV antes de tratar como execução de QA.
"""
import hashlib
import io
import json
import sys
from pathlib import Path
from xml.etree import ElementTree as ET
import cairosvg
from PIL import Image

BASE = Path(__file__).resolve().parent.parent
manifest = json.loads((BASE / "manifest.json").read_text(encoding="utf-8"))
out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
for filename, expected in manifest["sourceSha256"].items():
    matches = list(BASE.rglob(filename))
    assert len(matches) == 1, filename
    assert hashlib.sha256(matches[0].read_bytes()).hexdigest() == expected, filename

masks = {}
results = []
for variant in ("indigo", "grafite", "branco", "preto"):
    svg = BASE / "source" / "symbols" / f"simbolo-03c-{variant}.svg"
    tree = ET.parse(svg)
    assert tree.getroot().attrib["viewBox"] == "0 0 100 100"
    assert tree.getroot().find("{http://www.w3.org/2000/svg}path").attrib["d"] == manifest["geometry"]["path"]
    for size in (16, 24, 32, 48, 64, 128, 512):
        png = cairosvg.svg2png(url=str(svg), output_width=size, output_height=size)
        (out / f"simbolo-03c-{variant}-{size}.png").write_bytes(png)
        alpha = Image.open(io.BytesIO(png)).convert("RGBA").getchannel("A")
        raw = alpha.tobytes()
        if size in masks:
            assert masks[size] == raw, (variant, size)
        masks[size] = raw
        pixels = {(i % size, i // size) for i, v in enumerate(raw) if v >= 128}
        count = len(pixels)
        components = 0
        while pixels:
            components += 1
            queue = [pixels.pop()]
            while queue:
                x, y = queue.pop()
                for p in ((x-1,y),(x+1,y),(x,y-1),(x,y+1)):
                    if p in pixels:
                        pixels.remove(p)
                        queue.append(p)
        assert components == 1, (variant, size)
        results.append({"variante": variant, "px": size, "componentes_conectados": components, "pixels_opacos_ou_semicobertos": count, "bbox_alpha": list(alpha.getbbox())})
assert results == json.loads((BASE / "qa" / "resultados-reducao.json").read_text(encoding="utf-8")), "Renderização difere da evidência; verificar versão do renderizador"
(out / "resultados-reducao.json").write_text(json.dumps(results, indent=2), encoding="utf-8")
print("28/28: geometria, transparência, conectividade e métricas de redução conferidas. Não homologa o lettering.")
