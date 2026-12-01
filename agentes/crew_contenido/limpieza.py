"""Limpieza con código: lo mecánico NO se le pide a la IA.

Estas funciones son deterministas: mismo dato de entrada, mismo resultado, cero tokens.
Formatos de salida = los que espera scripts/csv-a-sql.mjs.
"""
import re
import unicodedata

DIAS = ["lun", "mar", "mie", "jue", "vie", "sab", "dom"]
_ALIAS_DIA = {
    "lunes": "lun", "martes": "mar", "miercoles": "mie", "jueves": "jue",
    "viernes": "vie", "sabado": "sab", "domingo": "dom",
}
_HORARIO = re.compile(r"^([01]\d|2[0-4]):[0-5]\d-([01]\d|2[0-4]):[0-5]\d$")


def sin_acentos(texto: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", texto) if unicodedata.category(c) != "Mn")


def normalizar_whatsapp(valor: str | None) -> str | None:
    """'686 000 0001' -> '526860000001'. Devuelve None si no es un número válido de México."""
    if not valor:
        return None
    digitos = re.sub(r"\D", "", valor)
    if len(digitos) == 10:
        return "52" + digitos
    if len(digitos) == 12 and digitos.startswith("52"):
        return digitos
    if len(digitos) == 13 and digitos.startswith("521"):  # formato viejo de celular
        return "52" + digitos[3:]
    return None


def _dia(token: str) -> str | None:
    t = sin_acentos(token.strip().lower()).rstrip(".")
    t = _ALIAS_DIA.get(t, t)
    return t if t in DIAS else None


def normalizar_dias(valor: str | None) -> str | None:
    """'lun-sab' / 'lunes a sábado' / 'vie y sab' -> 'lun,mar,mie,jue,vie,sab'. None si no se entiende."""
    if not valor:
        return None
    texto = sin_acentos(valor.lower())
    if texto.strip() in ("todos", "diario", "todos los dias", "toda la semana"):
        return ",".join(DIAS)
    texto = re.sub(r"\s+a\s+", "-", texto)          # "lunes a sabado" -> "lunes-sabado"
    partes = re.split(r"\s*(?:,|\by\b|/)\s*", texto)
    elegidos: set[str] = set()
    for parte in filter(None, (p.strip() for p in partes)):
        if "-" in parte:
            ini, fin = (_dia(x) for x in parte.split("-", 1))
            if not ini or not fin:
                return None
            i, f = DIAS.index(ini), DIAS.index(fin)
            rango = DIAS[i:f + 1] if i <= f else DIAS[i:] + DIAS[:f + 1]  # "vie-lun" cruza el domingo
            elegidos.update(rango)
        else:
            d = _dia(parte)
            if not d:
                return None
            elegidos.add(d)
    return ",".join(d for d in DIAS if d in elegidos) or None


def horario_valido(valor: str | None) -> bool:
    return bool(valor) and all(_HORARIO.match(t.strip()) for t in valor.split(";"))
