#!/usr/bin/env python3
"""Diagnóstico de asignación real de categorías SUPPCOM, solo lectura.

Ejecutar en VPS:
cd /root/suppcom-importador/branding
source .venv/bin/activate
python diagnosticar_categorias_medusa.py

No imprime tokens ni API keys, y no modifica productos.
"""
from collections import Counter
from pathlib import Path
import requests
from dotenv import dotenv_values

ROOT = Path("/root/suppcom-importador/branding")
config = dotenv_values(ROOT / ".env.medusa")
base = (config.get("MEDUSA_BACKEND_URL") or "").rstrip("/")
key = config.get("MEDUSA_SECRET_API_KEY")
if not base or not key:
    raise SystemExit("Falta MEDUSA_BACKEND_URL o MEDUSA_SECRET_API_KEY en branding/.env.medusa")

s = requests.Session()
s.auth = (key, "")
s.headers.update({"Accept": "application/json"})
totals = Counter()
examples = []

def api(path, **params):
    response = s.get(base + path, params=params, timeout=45)
    if not response.ok:
        print("ERROR API:", path, response.status_code, response.text[:250])
        raise SystemExit(1)
    return response.json()

categories = api("/admin/product-categories", limit=100).get("product_categories", [])
category_names = {c.get("id"): c.get("name") for c in categories}
print("Categorías del Admin:", len(category_names))
print("Laptops:", [(k,v) for k,v in category_names.items() if "laptop" in (v or "").lower()])

offset = 0
while True:
    result = api("/admin/products", offset=offset, limit=100, fields="id,title,*variants,*categories")
    chunk = result.get("products") or []
    if not chunk:
        break
    for product in chunk:
        categories_here = product.get("categories") or []
        names = [category_names.get(c.get("id"), c.get("id")) for c in categories_here]
        totals["products"] += 1
        if categories_here:
            totals["with_categories"] += 1
        else:
            totals["without_categories"] += 1
        for name in names:
            totals["category:" + str(name)] += 1
        variants = product.get("variants") or []
        sku = str(variants[0].get("sku") or "") if variants else ""
        if (sku.startswith("NB") or "laptop" in (product.get("title") or "").lower()) and len(examples)<12:
            examples.append((product.get("id"), sku, str(product.get("title") or "")[:70], names))
    offset += len(chunk)
    if offset >= result.get("count", offset):
        break

print("\n=== ESTADO DE CATEGORIZACIÓN ===")
for key, number in sorted(totals.items()):
    print(key, number)
print("\n=== MUESTRAS DE LAPTOPS ===")
for product in examples:
    print("ID:", product[0], "| SKU:", product[1], "| TITULO:", product[2], "| CATEGORIAS:", product[3])
print("\nCAMBIOS REALIZADOS: 0")
