"""
Genera el mapa de revelado de una plantilla de video (uno por país).

El mapa es un PNG del mismo tamaño que el video, embebido como data URI:
  - Canal R: fotograma a partir del cual cada píxel queda "descubierto"
             (el papel rasgado ya no lo tapa). 0 = nunca se usa.
  - Canal G: máscara del hueco de la foto (255 = dentro del marco negro).

Uso (desde la carpeta del proyecto):
  python tools/generar_mapa.py <pais> <video>
  python tools/generar_mapa.py ecuador assets/ecuador-plantilla.mp4
  -> crea js/mapas/ecuador.js

Requiere: pip install opencv-python numpy
Luego registra el país en "plantillas" dentro de js/config.js.
"""
import base64
import os
import sys

import cv2
import numpy as np

if len(sys.argv) < 3:
    sys.exit(__doc__)
pais = sys.argv[1].strip().lower()
src = sys.argv[2]
out = os.path.join("js", "mapas", pais + ".js")
START = int(sys.argv[3]) if len(sys.argv) > 3 else None  # opcional: fotograma donde empieza la transición
THRESH = 30                                               # diferencia máx. para "igual al final"

cap = cv2.VideoCapture(src)
fps = cap.get(cv2.CAP_PROP_FPS) or 30
frames = []
while True:
    ok, f = cap.read()
    if not ok:
        break
    frames.append(f)
if not frames:
    sys.exit("No se pudo leer el video: " + src)

n = len(frames)
last = frames[-1]
if START is None:
    # inicio = primer fotograma que cambia claramente respecto del primero (entra la mano / el rasgado)
    f0 = frames[0].astype(np.int16)
    START = next((i for i in range(n) if np.abs(frames[i].astype(np.int16) - f0).mean() > 10), 0)
clean = cv2.GaussianBlur(last, (5, 5), 0).astype(np.int16)

# Fotograma de revelado = último fotograma en que el píxel difiere del final + 1
reveal = np.full(last.shape[:2], START, np.int32)
for i in range(START, n):
    d = np.abs(cv2.GaussianBlur(frames[i], (5, 5), 0).astype(np.int16) - clean).max(axis=2)
    reveal[d > THRESH] = i + 1
if reveal.max() > 255:
    sys.exit("La transición termina después del fotograma 255; ajusta el formato del mapa.")
reveal = reveal.astype(np.uint8)
k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
reveal = cv2.medianBlur(cv2.morphologyEx(reveal, cv2.MORPH_CLOSE, k), 5)

# Máscara del hueco negro de la foto (borde suave)
lum = last.max(axis=2).astype(np.float32)
hole = np.clip((80 - lum) / 60, 0, 1)
# quedarse solo con la región negra más grande (evita sombras sueltas)
num, lab, stats, _ = cv2.connectedComponentsWithStats((lum < 25).astype(np.uint8))
big = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
region = cv2.dilate((lab == big).astype(np.uint8), np.ones((9, 9), np.uint8))
hole = (hole * region * 255).astype(np.uint8)
x, y, w, h = stats[big, :4]

img = np.dstack([np.zeros_like(reveal), hole, reveal])  # BGR -> R=reveal, G=hole
ok, png = cv2.imencode(".png", img)
b64 = base64.b64encode(png.tobytes()).decode()

os.makedirs(os.path.dirname(out), exist_ok=True)
with open(out, "w", encoding="utf-8") as fh:
    fh.write("// Generado por tools/generar_mapa.py: no editar a mano.\n")
    fh.write("window.PLANTILLA_MAPS = window.PLANTILLA_MAPS || {};\n")
    fh.write(f"window.PLANTILLA_MAPS['{pais}'] = {{\n")
    fh.write(f"  width: {last.shape[1]}, height: {last.shape[0]}, fps: {fps:g},\n")
    fh.write(f"  revealFrom: {int(reveal.min())}, revealTo: {int(reveal.max())},\n")
    fh.write(f"  photoBox: {{ x: {x}, y: {y}, width: {w}, height: {h} }},\n")
    fh.write(f"  src: 'data:image/png;base64,{b64}'\n")
    fh.write("};\n")

print(f"{out}: inicio analisis {START}, {last.shape[1]}x{last.shape[0]} @ {fps:g}fps, revelado {reveal.min()}-{reveal.max()}, "
      f"foto x={x} y={y} {w}x{h}, {len(b64)//1024} KB")
