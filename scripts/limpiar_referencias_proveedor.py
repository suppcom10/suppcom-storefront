#!/usr/bin/env python3
"""Quita menciones públicas al proveedor en productos de SUPPCOM.

Modo normal: simulación (sin cambios).
--apply: respalda título, subtítulo, descripción y handle; cambia solo los
          productos publicados, deja intactos SKU, precios, fotos y categorías.
--restore RUTA: restaura los campos del respaldo.

IMPORTANTE: desplegar primero el redirect de src/middleware.ts para que los
enlaces antiguos /products/deltron-SKU sigan funcionando tras renombrarlos.
No toca las URL de imágenes remotas ni metadatos internos de suministro.
"""
import argparse
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

import requests
from dotenv import dotenv_values

ROOT = Path("/root/suppcom-importador")
BACKUP_DIR = ROOT / "branding/respaldos_marca"
REPLACEMENT = re.compile(r"(?i)\bdeltron\b")
LEGACY_HANDLE = re.compile(r"^deltron-([a-z0-9-]+)$", re.I)


def clean_text(value):
    if not isinstance(value, str) or not REPLACEMENT.search(value):
        return value
    # Prefer removing supplier-only boilerplate lines entirely.
    lines = []
    for line in value.splitlines():
        if REPLACEMENT.search(line) and re.search(
            r"(?i)(?:distribuid[oa]|proveedor|mayorista|importado|fuente|contacto)", line
        ):
            continue
        line = REPLACEMENT.sub("", line)
        line = re.sub(r" {2,}", " ", line).strip(" \t-–:|,")
        if line:
            lines.append(line)
    return "\n".join(lines)


def request(session, method, url, **kwargs):
    resp = session.request(method, url, timeout=60, **kwargs)
    resp.raise_for_status()
    return resp.json()


def load_products(session, base):
    result = []
    offset = 0
    while True:
        data = request(
            session, "GET", base + "/admin/products",
            params={
                "limit": 100,
                "offset": offset,
                "fields": "id,title,subtitle,description,handle,status",
            },
        )
        batch = data.get("products", [])
        result.extend(batch)
        offset += len(batch)
        if not batch or offset >= data.get("count", offset):
            return result


def main():
    parser = argparse.ArgumentParser()
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--apply", action="store_true")
    modes.add_argument("--restore", type=Path)
    args = parser.parse_args()

    env = dotenv_values(ROOT / "branding/.env.medusa")
    base = (env.get("MEDUSA_BACKEND_URL") or "").rstrip("/")
    token = (env.get("MEDUSA_SECRET_API_KEY") or "").strip()
    if not base or not token:
        sys.exit("No se encontró la configuración .env.medusa.")

    s = requests.Session()
    s.auth = (token, "")
    s.headers.update({"Content-Type": "application/json"})

    if args.restore:
        source = args.restore.resolve()
        if not source.exists() or BACKUP_DIR.resolve() not in source.parents:
            sys.exit("Respaldo inexistente o fuera de branding/respaldos_marca.")
        records = json.loads(source.read_text(encoding="utf-8"))
        success = 0
        errors = 0
        for record in records:
            try:
                request(s, "POST", base + "/admin/products/" + record["id"],
                        json=record["before"])
                success += 1
            except requests.RequestException as exc:
                errors += 1
                print("Error de restauración:", record["id"], type(exc).__name__)
                if errors >= 5:
                    break
        print("Restaurados:", success, "Errores:", errors)
        return

    products = load_products(s, base)
    proposed = []
    published = 0
    drafts_with_supplier = 0
    handle_count = 0
    text_count = 0
    targets = set()
    all_handles = {p.get("handle") for p in products}

    for product in products:
        fields = ("title", "subtitle", "description", "handle")
        before = {k: product.get(k) for k in fields if product.get(k) is not None}
        after = {}
        handle = product.get("handle") or ""
        match = LEGACY_HANDLE.fullmatch(handle)
        if match:
            candidate = "sc-" + match.group(1).lower()
            if candidate != handle:
                if candidate in all_handles or candidate in targets:
                    print("COLISIÓN DE HANDLE, se omite:", candidate)
                    continue
                after["handle"] = candidate
                targets.add(candidate)
                handle_count += 1

        for field in ("title", "subtitle", "description"):
            value = product.get(field)
            cleaned = clean_text(value)
            if cleaned != value and cleaned is not None:
                after[field] = cleaned
                text_count += 1

        if not after:
            continue
        if product.get("status") != "published":
            drafts_with_supplier += 1
            continue
        published += 1
        proposed.append({
            "id": product["id"],
            "title": product.get("title"),
            "before": {key: before.get(key) for key in after},
            "after": after,
        })

    print("=== SUPPCOM: PRIVACIDAD COMERCIAL ===")
    print("Productos totales:", len(products))
    print("Productos publicados a actualizar:", len(proposed))
    print("Productos Draft omitidos:", drafts_with_supplier)
    print("Handles antiguos detectados:", handle_count)
    print("Campos de texto con referencia:", text_count)
    print("Ejemplos:")
    for record in proposed[:6]:
        print(record["title"], "=>", record["after"].get("handle", "(sin cambio de URL)"))

    if not args.apply:
        print("SIMULACION: 0 CAMBIOS")
        print("Para ejecutar: python limpiar_referencias_proveedor.py --apply")
        return

    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    backup = BACKUP_DIR / ("antes_limpiar_" + stamp + ".json")
    backup.write_text(
        json.dumps(proposed, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )
    print("Respaldo:", backup, flush=True)

    ok = 0
    errors = 0
    for index, record in enumerate(proposed, 1):
        try:
            request(
                s, "POST",
                base + "/admin/products/" + record["id"],
                json=record["after"],
            )
            ok += 1
        except requests.RequestException as exc:
            errors += 1
            print("ERROR:", record["id"], str(exc)[:180], flush=True)
            if errors >= 5:
                print("Proceso detenido por errores. Respaldo disponible.")
                break
        if index % 100 == 0 or index == len(proposed):
            print(f"Avance {index}/{len(proposed)} | OK {ok} | errores {errors}", flush=True)

    print("=== RESULTADO ===")
    print("Actualizados:", ok, "| Errores:", errors)
    print("Respaldo:", backup)
    print("Fotos, SKU, precios, categorías: SIN CAMBIOS")
    print("IMPORTANTE: las URL de fotos remotas aún pueden contener el proveedor.")


if __name__ == "__main__":
    main()
