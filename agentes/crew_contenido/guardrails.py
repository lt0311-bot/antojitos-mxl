"""Guardrails: funciones de Python que revisan la salida de un agente.

Firma que espera CrewAI:  guardrail(resultado: TaskOutput) -> (bool, Any)
  (True, resultado)  -> aceptado (puede ir modificado: el guardrail también puede LIMPIAR)
  (False, "mensaje") -> rechazado; el agente recibe el mensaje y reintenta
                        (hasta guardrail_max_retries veces)

Regla de oro: si se puede revisar sin IA, se revisa sin IA.
"""
import re

from crewai.tasks.task_output import TaskOutput

from .esquemas import NotasOrganizadas, Posts, Ruta
from .limpieza import horario_valido, normalizar_dias, normalizar_whatsapp, sin_acentos

# Letras chinas, japonesas, coreanas, cirílicas, árabes...: síntoma de que el modelo "se le fue".
_ALFABETO_AJENO = re.compile(r"[Ѐ-ӿ؀-ۿ぀-ヿ㐀-鿿가-힯]")
_URL = re.compile(r"(https?://[^\s)\]]+|www\.[^\s)\]]+)", re.IGNORECASE)
# \b = inicio de palabra, así "cara" no choca con "caramelo" ni "nino" con "camino".
_PERSONAS = re.compile(
    r"\b(personas?|gente|clientes?|caras?|rostros?|selfies?|sonrisas?|familias?|nin[oa]s?"
    r"|duen[oa]s?|vendedor(a|es)?|taquer[oa]s?|cociner[oa]s?|placas?)\b"
)
REDES_REQUERIDAS = {"facebook", "instagram", "tiktok"}

# Inglés: mismo alfabeto, así que se detecta por palabras que NO existen en español.
# Con 2 o más distintas en un texto, se considera que el modelo se pasó al inglés.
# (Los hashtags no cuentan: #MexicaliFood es válido.)
_PALABRAS_INGLES = {
    "the", "and", "with", "your", "you", "tonight", "starting", "best", "this", "that",
    "for", "is", "are", "of", "to", "our", "from", "now", "enjoy", "delicious", "check",
    "out", "don't", "it's", "let's", "get", "here", "food", "night", "first", "stop",
}
_HASHTAG = re.compile(r"#\w+")
# @cuenta: nadie ha verificado las cuentas de los negocios, así que cualquier @ es inventada.
_ARROBA = re.compile(r"(?<![\w.])@\w+")


def palabras_en_ingles(texto: str) -> list[str]:
    palabras = re.findall(r"[a-z']+", _HASHTAG.sub(" ", texto.lower()))
    return sorted({p for p in palabras if p in _PALABRAS_INGLES})


def limpiar_negocios(resultado: TaskOutput):
    """Organizador: normaliza WhatsApp, días y horario con código.
    Lo que no se puede normalizar se borra y se marca como faltante (nunca se adivina)."""
    notas = resultado.pydantic
    if not isinstance(notas, NotasOrganizadas):
        return False, "La salida no tiene el formato de NotasOrganizadas. Vuelve a intentarlo."
    for n in notas.negocios:
        if n.whatsapp:
            limpio = normalizar_whatsapp(n.whatsapp)
            if not limpio:
                n.datos_faltantes.append(f"whatsapp ilegible ({n.whatsapp})")
            n.whatsapp = limpio
        if n.dias:
            limpio = normalizar_dias(n.dias)
            if not limpio:
                n.datos_faltantes.append(f"dias ilegibles ({n.dias})")
            n.dias = limpio
        if n.horario and not horario_valido(n.horario):
            n.datos_faltantes.append(f"horario ilegible ({n.horario})")
            n.horario = None
    # Lo que la siguiente tarea recibe como contexto es el texto "raw": lo actualizamos.
    resultado.raw = notas.model_dump_json()
    return True, resultado


def crear_guardrail_ruta(tarea_organizar):
    """Curador: la ruta solo puede usar negocios autorizados de la tarea anterior.
    Recibe la tarea del organizador porque necesita su resultado (closure)."""

    def solo_negocios_autorizados(resultado: TaskOutput):
        ruta = resultado.pydantic
        if not isinstance(ruta, Ruta):
            return False, "La salida no tiene el formato de Ruta. Vuelve a intentarlo."
        notas = tarea_organizar.output.pydantic if tarea_organizar.output else None
        autorizados = {n.nombre.strip().lower(): n.nombre for n in notas.negocios if n.autorizado} if notas else {}
        intrusos = [p.nombre for p in ruta.paradas if p.nombre.strip().lower() not in autorizados]
        if intrusos:
            return False, (
                f"Estas paradas no están autorizadas por su dueño o el nombre no coincide: {intrusos}. "
                f"Usa solo estos nombres exactos: {sorted(autorizados.values())}"
            )
        if not ruta.paradas:
            return False, "La ruta no tiene paradas."
        return True, resultado

    return solo_negocios_autorizados


def crear_guardrail_posts(fiestalogia_url: str, tarea_organizar):
    """Redactor: idioma, enlaces, uso de Fiestalogía, fotos sin personas y solo de negocios con permiso."""
    dominio = re.sub(r"^https?://(www\.)?", "", fiestalogia_url).rstrip("/").lower()

    def posts_seguros(resultado: TaskOutput):
        posts = resultado.pydantic
        if not isinstance(posts, Posts):
            return False, "La salida no tiene el formato de Posts. Vuelve a intentarlo."
        errores = []

        # Permisos de fotos: vienen de lo que organizó el primer agente, no de la IA que escribe.
        notas = tarea_organizar.output.pydantic if tarea_organizar.output else None
        negocios = notas.negocios if notas else []
        con_permiso = {n.nombre.strip().lower(): n.nombre for n in negocios if n.permiso_fotos}
        sin_permiso = [n.nombre for n in negocios if not n.permiso_fotos]

        redes = {sin_acentos(p.red).lower().replace(" ", "") for p in posts.posts}
        if len(posts.posts) != 3 or redes != REDES_REQUERIDAS:
            errores.append("Deben ser exactamente 3 posts: uno de Facebook, uno de Instagram y uno de TikTok.")

        con_fiestalogia = 0
        for p in posts.posts:
            todo = " ".join([p.texto, p.foto_sugerida, *p.hashtags])
            if _ALFABETO_AJENO.search(todo):
                errores.append(f"El post de {p.red} tiene texto en otro idioma. Escríbelo TODO en español.")
            ingles = palabras_en_ingles(" ".join([p.texto, p.foto_sugerida]))
            if len(ingles) >= 2:
                errores.append(f"El post de {p.red} tiene partes en inglés ({', '.join(ingles)}). Escríbelo TODO en español.")
            for cuenta in _ARROBA.findall(todo):
                errores.append(f"El post de {p.red} menciona la cuenta {cuenta}, que nadie ha verificado. "
                               "Quítala y usa solo el nombre del negocio, sin @.")
            for url in _URL.findall(todo):
                if dominio not in url.lower():
                    errores.append(f"El post de {p.red} trae un enlace inventado ({url}). Quítalo: solo se permite {fiestalogia_url}.")
            if "fiestalog" in sin_acentos(todo).lower():
                con_fiestalogia += 1
                errores += _revisar_uso_fiestalogia(p)

            foto = sin_acentos(p.foto_sugerida).lower()
            if not foto.strip():
                errores.append(f"Falta 'foto_sugerida' en el post de {p.red}.")
            elif _PERSONAS.search(foto):
                errores.append(f"La foto sugerida para {p.red} incluye personas. Solo comida, puesto, letrero o menú.")
            if negocios:
                errores += _revisar_permiso_foto(p, con_permiso, sin_permiso)

        if con_fiestalogia > 1:
            errores.append("Fiestalogía solo puede aparecer en UNO de los posts.")

        if errores:
            return False, "Corrige esto y vuelve a entregar los 3 posts:\n- " + "\n- ".join(errores)
        return True, resultado

    return posts_seguros


# Fiestalogía es otro sitio (fiestas y eventos): nunca debe parecer la página de la ruta.
_CONTEXTO_FIESTA = re.compile(r"fiest|event|celebr|reuni|cumplea|boda|posada|carnita|pachang|parrillada para")
_CONTEXTO_RUTA = re.compile(r"\b(ruta|recorrido|mapa|paradas?|guia)\b")


def _revisar_uso_fiestalogia(post) -> list[str]:
    errores = []
    oraciones = re.split(r"(?<=[.!?¡¿])\s+|\n+", sin_acentos(post.texto).lower())
    for oracion in (o for o in oraciones if "fiestalog" in o):
        if _CONTEXTO_RUTA.search(oracion) or not _CONTEXTO_FIESTA.search(oracion):
            errores.append(
                f"En el post de {post.red}, Fiestalogía parece ser la página de la ruta. Fiestalogía es "
                "otro sitio, para organizar fiestas y eventos: menciónalo SOLO en una oración aparte del "
                "estilo '¿Organizas una fiesta? Visita Fiestalogía', sin hablar de la ruta en esa oración."
            )
    return errores


def _revisar_permiso_foto(post, con_permiso: dict[str, str], sin_permiso: list[str]) -> list[str]:
    errores = []
    if not con_permiso:
        return errores  # nadie dio permiso: la foto sugerida queda genérica (la regla de personas sigue)
    if post.foto_negocio.strip().lower() not in con_permiso:
        errores.append(
            f"En el post de {post.red}, 'foto_negocio' es '{post.foto_negocio}'. Debe ser el nombre exacto "
            f"de un negocio con permiso de fotos: {sorted(con_permiso.values())}."
        )
    texto_foto = sin_acentos(post.foto_sugerida).lower()
    for nombre in sin_permiso:
        if sin_acentos(nombre).lower() in texto_foto:
            errores.append(f"La foto sugerida para {post.red} es de '{nombre}', que NO dio permiso de fotos.")
    return errores
