"""Crew de contenido de Antojitos MXL.

Uso (desde la carpeta agentes/):
  python main.py --revisar                 # arma el crew sin llamar a ningún modelo
  python main.py                           # usa entrada/notas_ejemplo.md, Ruta de la Asada
  python main.py --notas entrada/mis_notas.md --tema "de la Torta"
"""
import argparse
import csv
import json
import sys
from pathlib import Path

from dotenv import load_dotenv

sys.stdout.reconfigure(encoding="utf-8")  # acentos bien en la consola de Windows

# Usa los certificados de Windows. Necesario si un antivirus o proxy revisa las conexiones
# HTTPS (si no, las APIs en la nube fallan con CERTIFICATE_VERIFY_FAILED).
import truststore  # noqa: E402

truststore.inject_into_ssl()

AQUI = Path(__file__).parent
load_dotenv(AQUI / ".env")

from crew_contenido.crew import armar_crew  # noqa: E402  (después de cargar .env)
from crew_contenido.modelos import nombre_modelo  # noqa: E402

FIESTALOGIA_URL = "https://fiestalogia.com"  # TODO: confirmar URL real

# Mismas columnas que data/negocios.plantilla.csv -> se convierte a SQL con scripts/csv-a-sql.mjs
COLUMNAS_CSV = ["nombre", "categoria", "lat", "lng", "colonia", "horario", "dias", "precio_rango",
                "whatsapp", "facebook", "acepta_tarjeta", "permiso_fotos", "notas", "autorizado"]


def si_no(valor):
    return "" if valor is None else ("si" if valor else "no")


def guardar(crew, salida: Path):
    salida.mkdir(exist_ok=True)
    organizar, curar, redactar = (t.output.pydantic for t in crew.tasks)

    # 1) CSV de negocios
    with open(salida / "negocios.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=COLUMNAS_CSV)
        w.writeheader()
        for n in organizar.negocios:
            faltantes = [f"FALTA {d}" for d in n.datos_faltantes]
            w.writerow({
                "nombre": n.nombre, "categoria": n.categoria,
                "lat": n.lat if n.lat is not None else "", "lng": n.lng if n.lng is not None else "",
                "colonia": n.colonia or "", "horario": n.horario or "", "dias": n.dias or "",
                "precio_rango": n.precio_rango or "", "whatsapp": n.whatsapp or "", "facebook": "",
                "acepta_tarjeta": si_no(n.acepta_tarjeta), "permiso_fotos": si_no(n.permiso_fotos),
                "notas": "; ".join(filter(None, [n.notas, *faltantes])),
                "autorizado": si_no(n.autorizado),
            })

    # 2) Ruta en Markdown
    lineas = [f"# {curar.nombre}", "", curar.descripcion, "", f"**Horario ideal:** {curar.horario_ideal}", ""]
    lineas += [f"{p.orden}. **{p.nombre}** — {p.tip_local}" for p in curar.paradas]
    if curar.pendientes_de_verificar:
        lineas += ["", "## Pendiente de verificar en campo", *(f"- {x}" for x in curar.pendientes_de_verificar)]
    (salida / f"ruta-{curar.slug}.md").write_text("\n".join(lineas), encoding="utf-8")

    # 3) Posts
    (salida / "posts.json").write_text(redactar.model_dump_json(indent=2), encoding="utf-8")
    md = []
    for p in redactar.posts:
        md += [f"## {p.red}", "", p.texto, "", f"📷 **Foto sugerida ({p.foto_negocio or 'sin negocio'}):** {p.foto_sugerida}",
               "", " ".join(p.hashtags), ""]
    (salida / "posts.md").write_text("\n".join(md), encoding="utf-8")

    # 4) Uso de tokens (observabilidad básica: cuánto costó esta corrida)
    uso = crew.usage_metrics
    (salida / "uso.json").write_text(json.dumps(uso.model_dump(), indent=2), encoding="utf-8")
    print(f"\nListo. Revisa la carpeta {salida}")
    print(f"Tokens usados: {uso.total_tokens}")


def main():
    p = argparse.ArgumentParser(description="Crew de contenido de Antojitos MXL")
    p.add_argument("--notas", default=str(AQUI / "entrada" / "notas_ejemplo.md"))
    p.add_argument("--tema", default="de la Asada")
    p.add_argument("--revisar", action="store_true", help="Solo arma el crew, sin llamar modelos")
    args = p.parse_args()

    crew = armar_crew(FIESTALOGIA_URL)
    print("\nEnjambre armado:")
    for clave, agente in zip(["organizador", "curador", "redactor"], crew.agents):
        print(f"  - {agente.role.strip():<35} -> {nombre_modelo(clave)}")
    if args.revisar:
        print("Modo --revisar: no se llamó a ningún modelo.")
        return

    crew.kickoff(inputs={
        "notas": Path(args.notas).read_text(encoding="utf-8"),
        "tema": args.tema,
        "fiestalogia_url": FIESTALOGIA_URL,
    })
    guardar(crew, AQUI / "salida")


if __name__ == "__main__":
    main()
