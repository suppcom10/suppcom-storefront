#!/usr/bin/env python3
"""SUPPCOM: audita precios de todo el catálogo SIN cambiar Medusa.

python auditar_precios_suppcom.py
python auditar_precios_suppcom.py --refresh

--refresh consulta una sola vez /api/inicio-dia de Deltron con credenciales
DELTRON_API_KEY / DELTRON_API_SECRET en variables de entorno o archivo
/root/suppcom-importador/.env.deltron, sin imprimir secretos.
Si falla la actualización NO afirma que el precio sea actual.

La salida CSV separa: coste USD sin IGV, precio en S/ con IGV importado,
tipo de cambio, margen calculado, fuentes/fechas y alertas. La referencia
de precios importados procede del CSV; NO equivale a lectura de Medusa hoy.
"""
import argparse
import csv
import json
import os
from collections import Counter
from datetime import datetime
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from pathlib import Path

import requests
from dotenv import dotenv_values

ROOT = Path("/root/suppcom-importador")
CATALOG = ROOT / "proveedores/deltron/catalogo_deltron.json"
CSV = ROOT / "reportes/suppcom_catalogo_masivo.csv"
REPORT = ROOT / "reportes/auditoria_precios"
API_BASE = "https://api.deltron.com.pe/vadhsgytGn/partner-service"
SPECIAL_SKU = "ME16GHP2E2M732"


def decimal(value):
    try:
        if value is None or str(value).strip() == "":
            return None
        return Decimal(str(value).replace(",", "").replace("$", "").strip())
    except (InvalidOperation, ValueError):
        return None


def money(value):
    return str(value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)) if value is not None else ""


def load_catalog():
    obj = json.loads(CATALOG.read_text(encoding="utf-8"))
    return obj["result"]["items"]


def credentials():
    env = {}
    for path in (ROOT / ".env.deltron", ROOT / "proveedores/deltron/.env", ROOT / ".env"):
        if path.is_file():
            env.update({k: v for k, v in dotenv_values(path).items() if v})
    env.update(os.environ)
    return env.get("DELTRON_API_KEY"), env.get("DELTRON_API_SECRET")


def get_fresh_prices():
    key, secret = credentials()
    if not key or not secret:
        print("NO HAY CREDENCIALES DELTRON. No se puede validar precio actual.")
        print("Configura DELTRON_API_KEY y DELTRON_API_SECRET solo en el VPS.")
        return None, None
    session = requests.Session()
    response = session.post(
        API_BASE + "/api/auth/token",
        json={"api_key": key, "api_secret": secret},
        timeout=30,
    )
    response.raise_for_status()
    token = response.json().get("result", {}).get("token")
    if not token:
        raise ValueError("El servidor no devolvió token.")
    response = session.get(
        API_BASE + "/api/inicio-dia",
        headers={"Authorization": "Bearer " + token, "Accept-Encoding": "gzip"},
        timeout=300,
    )
    response.raise_for_status()
    data = response.json().get("result", {})
    items = data.get("items")
    if not isinstance(items, list) or not items:
        raise ValueError("Inicio del día sin items; se mantiene catálogo local.")
    return {
        str(p.get("sku", "")).strip().upper(): p
        for p in items if p.get("sku")
    }, str(data.get("fecha") or "NO INFORMADA")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--refresh", action="store_true",
                        help="Solicita el corte diario de precios a Deltron.")
    parser.add_argument("--fx", type=Decimal, default=Decimal("3.50"))
    parser.add_argument("--margin", type=Decimal, default=Decimal("0.12"))
    args = parser.parse_args()
    if not Decimal("3.0") <= args.fx <= Decimal("5.0"):
        raise SystemExit("Tipo de cambio fuera de límites razonables.")
    if not Decimal("0") <= args.margin < Decimal("0.60"):
        raise SystemExit("Margen fuera de rango.")

    REPORT.mkdir(parents=True, exist_ok=True)
    filedate = datetime.now().strftime("%Y%m%d_%H%M%S")
    catalog = load_catalog()
    by_sku = {str(p.get("sku") or "").strip().upper(): p for p in catalog}
    fresh, fresh_date = None, None

    if args.refresh:
        try:
            fresh, fresh_date = get_fresh_prices()
        except (requests.RequestException, ValueError) as exc:
            print("AVISO: No se pudo actualizar:", type(exc).__name__)
            print("Continuamos con costos históricos sin dar por vigentes los precios.")

    updated = None
    if fresh:
        updated = REPORT / ("corte_deltron_" + filedate + ".json")
        updated.write_text(
            json.dumps({"date": fresh_date, "items": list(fresh.values())},
                       ensure_ascii=False),
            encoding="utf-8",
        )
        print("Corte actualizado:", fresh_date, "SKU:", len(fresh))
        print("Respaldo corte:", updated)

    if not CSV.exists():
        raise SystemExit("Falta CSV masivo: " + str(CSV))

    vat = Decimal("1.18")
    stats = Counter()
    flagged = []
    rows = []
    sku_seen = set()
    with CSV.open(newline="", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        if not {"Variant SKU", "Variant Price PEN"}.issubset(reader.fieldnames or []):
            raise SystemExit("CSV sin columnas Variant SKU y Variant Price PEN.")
        for record in reader:
            sku = (record.get("Variant SKU") or "").strip().upper()
            if not sku or sku in sku_seen:
                stats["sku_vacio_o_duplicado"] += 1
                continue
            sku_seen.add(sku)
            product = by_sku.get(sku)
            if not product:
                stats["sku_no_en_catalogo"] += 1
                continue
            category = str(product.get("category_id") or "").upper()
            title = str(product.get("name") or "")
            old_cost = decimal(product.get("price"))
            latest = fresh.get(sku) if fresh else None
            fresh_cost = decimal(latest.get("price")) if latest else None
            cost = fresh_cost if fresh_cost is not None else old_cost
            sell = decimal(record.get("Variant Price PEN"))
            flags = []

            if cost is None or cost <= 0:
                flags.append("SIN_COSTO_PROVEEDOR")
            if sell is None or sell <= 0:
                flags.append("SIN_PRECIO_EN_CSV")
            if fresh and not latest:
                flags.append("NO_EN_CORTE_ACTUAL")
            if not fresh:
                flags.append("PRECIO_PROVEEDOR_NO_ACTUALIZADO")

            expected = None
            margin = None
            if cost is not None and cost > 0:
                expected = cost * args.fx / (Decimal(1) - args.margin) * vat
            if cost is not None and cost > 0 and sell is not None and sell > 0:
                margin = Decimal(1) - ((cost * args.fx) / (sell / vat))
                if margin < 0:
                    flags.append("VENTA_DEBAJO_COSTO")
                elif margin < args.margin:
                    flags.append("MARGEN_INFERIOR_OBJETIVO")
                if fresh_cost is not None and old_cost and fresh_cost > old_cost * Decimal("1.10"):
                    flags.append("AUMENTO_COSTO_MAS_10PCT")
            # Revisión comercial: señal orientativa, NO precio mínimo legal
            # ni regla para incrementar automáticamente.
            ram_capacity = any(t in title.upper() for t in ["16G", "16GB", "16 GB"])
            if category == "MEM" and ram_capacity and sell is not None and sell < Decimal("200"):
                flags.append("RAM_16GB_PRECIO_MUY_BAJO_REVISAR_MERCADO")

            output = {
                "sku": sku,
                "nombre": title,
                "categoria": category,
                "precio_publicado_csv_soles_igv": money(sell),
                "coste_usd_historico_sin_igv": money(old_cost),
                "coste_usd_corte_reciente_sin_igv": money(fresh_cost),
                "coste_usd_utilizado": money(cost),
                "fx_operativo": str(args.fx),
                "objetivo_margen_sobre_venta": str(args.margin),
                "precio_teorico_soles_igv": money(expected),
                "margen_estimado": str(margin.quantize(Decimal("0.0001"))) if margin is not None else "",
                "fuente_actualizada": fresh_date or "NO",
                "alertas": ";".join(flags),
            }
            rows.append(output)
            stats["analizados"] += 1
            for alert in flags:
                stats[alert] += 1
            if len(flags) > 1 or (
                flags and flags != ["PRECIO_PROVEEDOR_NO_ACTUALIZADO"]
            ):
                flagged.append(output)

    output = REPORT / ("auditoria_" + filedate + ".csv")
    with output.open("w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)
    alerts = REPORT / ("alertas_" + filedate + ".csv")
    with alerts.open("w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(flagged)

    print("\n=== AUDITORIA SUPPCOM: RESULTADOS ===")
    print("Catalogo histórico, mtime:", datetime.fromtimestamp(CATALOG.stat().st_mtime))
    print("FX OPERATIVO:", args.fx, "IGV:", vat)
    print("Datos proveedor actualizados:", "SI " + str(fresh_date) if fresh else "NO")
    for key, count in sorted(stats.items()):
        print(key, "=", count)
    for row in rows:
        if row["sku"] == SPECIAL_SKU:
            print("\n=== HP RAM 16GB " + SPECIAL_SKU + " ===")
            for field, value in row.items():
                print(field + ":", value)
    print("\nReportes:", output, alerts)
    print("CAMBIOS EN MEDUSA: 0")
    print("NO ACTUALICES PRECIOS PUBLICOS HASTA CONFIRMAR EL CORTE DEL PROVEEDOR.")


if __name__ == "__main__":
    main()
