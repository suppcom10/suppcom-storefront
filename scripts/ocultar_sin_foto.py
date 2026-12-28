#!/usr/bin/env python3
"""SUPPCOM: ocultar (draft) productos sin fotos reales, de forma reversible.

Requiere requests y python-dotenv del .venv existente del importador.
Sin flags: simulación, no modifica Medusa.
--apply: guarda respaldo JSON y cambia published -> draft solo para productos
         cuyas imágenes sean exclusivamente referenciales o estén vacías.
--restore RUTA: restaura los estados publicados guardados en ese respaldo.

NO elimina productos, variantes, SKU, imágenes ni precios.
"""
import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import requests
from dotenv import dotenv_values

ROOT = Path("/root/suppcom-importador")
ENV = ROOT / "branding/.env.medusa"
BACKUPS = ROOT / "branding/respaldos_fotos"
PLACEHOLDERS = (
    "imagen-referencial-v1.jpg",
    "imagen_referencial",
    "blanco.jpg",
    "placeholder",
)
PILOTS = {
    "NBASX1504VBQ569",
    "NBHPDJ2Z8AT",
    "NBHPDJ1L0AT",
    "NBWHPDK9V8LTABM",
    "NBWHPDM4H4LTABM",
}


def api(session, method, url, **kwargs):
    response = session.request(method, url, timeout=60, **kwargs)
    response.raise_for_status()
    return response.json()


def list_products(session, base):
    products = []
    offset = 0
    while True:
        data = api(
            session,
            "GET",
            base + "/admin/products",
            params={
                "limit": 100,
                "offset": offset,
                "fields": "id,title,status,thumbnail,*images,*variants",
            },
        )
        batch = data.get("products", [])
        products.extend(batch)
        offset += len(batch)
        print("Leídos:", offset, flush=True)
        if not batch or offset >= data.get("count", offset):
            return products


def real_image(url):
    return (
        isinstance(url, str)
        and url.startswith(("https://", "http://"))
        and not any(marker in url.lower() for marker in PLACEHOLDERS)
    )


def urls_for(product):
    urls = [product.get("thumbnail")]
    urls += [
        item.get("url")
        for item in (product.get("images") or [])
        if isinstance(item, dict)
    ]
    return [url for url in urls if isinstance(url, str) and url]


def main():
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--apply", action="store_true")
    mode.add_argument("--restore", type=Path)
    args = parser.parse_args()

    cfg = dotenv_values(ENV)
    base = (cfg.get("MEDUSA_BACKEND_URL") or "").rstrip("/")
    token = (cfg.get("MEDUSA_SECRET_API_KEY") or "").strip()
    if not base or not token:
        sys.exit("Falta configuración de Medusa en branding/.env.medusa")

    session = requests.Session()
    session.auth = (token, "")
    session.headers.update({"Content-Type": "application/json"})

    if args.restore:
        source = args.restore.resolve()
        if not source.is_file() or BACKUPS.resolve() not in source.parents:
            sys.exit("Respaldo fuera de branding/respaldos_fotos o inexistente.")
        records = json.loads(source.read_text(encoding="utf-8"))
        errors = 0
        restored = 0
        for record in records:
            try:
                api(session, "POST", base + "/admin/products/" + record["id"],
                    json={"status": record["before"]})
                restored += 1
            except requests.RequestException as exc:
                errors += 1
                print("Error restaurando:", record["id"], type(exc).__name__)
                if errors >= 5:
                    break
        print("Restaurados:", restored, "Errores:", errors)
        return

    products = list_products(session, base)
    targets = []
    with_photo = 0
    pilots = 0
    already_draft = 0
    for p in products:
        sku_set = {
            str(v.get("sku") or "").strip().upper()
            for v in p.get("variants") or []
        }
        if sku_set & PILOTS:
            pilots += 1
            continue
        if any(real_image(url) for url in urls_for(p)):
            with_photo += 1
            continue
        if p.get("status") != "published":
            already_draft += 1
            continue
        targets.append({
            "id": p["id"],
            "title": p.get("title"),
            "skus": sorted(sku_set),
            "before": p.get("status"),
            "after": "draft",
            "image_urls": urls_for(p),
        })

    print("=== FOTOS SUPPCOM ===")
    print("Productos Medusa:", len(products))
    print("Con alguna URL de imagen real:", with_photo)
    print("Pilotos protegidos:", pilots)
    print("Ya no publicados sin foto:", already_draft)
    print("Publicados sin foto real (candidatos):", len(targets))
    if not args.apply:
        print("SIMULACIÓN: 0 cambios. Usa --apply si decides ocultarlos.")
        return

    BACKUPS.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    backup = BACKUPS / f"ocultacion_fotos_{stamp}.json"
    backup.write_text(
        json.dumps(targets, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print("Respaldo creado:", backup)
    updated = 0
    errors = 0
    for index, record in enumerate(targets, 1):
        try:
            api(
                session,
                "POST",
                base + "/admin/products/" + record["id"],
                json={"status": "draft"},
            )
            updated += 1
        except requests.RequestException as exc:
            errors += 1
            print("Error:", record["id"], type(exc).__name__)
            if errors >= 5:
                print("Detenido tras 5 errores; restaurar desde el respaldo si procede.")
                break
        if index % 100 == 0:
            print(f"Procesados {index}/{len(targets)} | OK {updated} | Errores {errors}",
                  flush=True)
    print("RESULTADO | Ocultados:", updated, "| Errores:", errors)
    print("Restauración: python ocultar_sin_foto.py --restore", backup)


if __name__ == "__main__":
    main()
