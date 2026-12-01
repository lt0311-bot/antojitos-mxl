# Laboratorio de agentes — Crew de contenido (CrewAI)

Tu primer enjambre **en código**. Tres agentes, cada uno con su tarea y (si quieres)
cada uno con un modelo de una compañía distinta:

```
notas de campo ──► 🗂️ Organizador ──► 🗺️ Curador ──► 📣 Redactor
                     (NotasOrganizadas)   (Ruta)        (Posts)
                                            ▲
                                  guardrail en Python:
                          ¿todas las paradas están autorizadas?
```

Resultado en `salida/`:
- `negocios.csv`: listo para `scripts/csv-a-sql.mjs`.
- `ruta-<slug>.md`: la ruta.
- `posts.json`: los posts.
- `uso.json`: cuántos tokens costó la corrida.

---

## 1. Instalación (una sola vez)

En PowerShell, dentro de la carpeta `agentes/`:

```powershell
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```

> **Si pip falla con `InvalidChunkLength` o errores de certificado**, en tu PC hay un
> antivirus o proxy que revisa las conexiones HTTPS. Instala con `uv` usando los
> certificados del sistema:
> `pip install uv` y luego `uv pip install --system-certs -r requirements.txt`

### Modelo gratis y local: Ollama
1. Descarga Ollama desde https://ollama.com e instálalo.
2. Baja el modelo con `ollama pull qwen2.5:7b` (unos 4.7 GB; con tus 16 GB de RAM corre bien).
3. Listo. Por defecto, los tres agentes usan este modelo.

## 2. Correrlo

```powershell
python main.py --revisar          # arma el enjambre sin gastar nada (prueba de que todo está bien)
python main.py                    # corre con las notas de ejemplo → Ruta de la Asada
python main.py --notas entrada\mis_notas.md --tema "de la Torta"
```

## 3. Enjambre multicompañía

En `.env`, elige un modelo por agente:

```
MODELO_ORGANIZADOR=ollama/qwen2.5:7b          # local, gratis
MODELO_CURADOR=ollama/qwen2.5:7b              # local, gratis
MODELO_REDACTOR=gemini/gemini-flash-latest    # Google, nivel gratuito (o anthropic/claude-haiku-5-5)
MODELO_RESPALDO=ollama/qwen2.5:7b             # si la nube falla, se usa este
```

**Respaldo automático:** los proveedores en la nube a veces fallan ("503: high demand",
sin internet, sin cuota). Cuando pasa, verás `⚠️ ... falló. Usando respaldo` y la corrida
sigue con Ollama. Está en `LLMConRespaldo` dentro de `modelos.py`.

> Gemini con un antivirus que revisa HTTPS: si ves `CERTIFICATE_VERIFY_FAILED`, ya está
> resuelto con `truststore` en `main.py` (usa los certificados de Windows).

Cambiar de compañía es cambiar una línea. Eso funciona porque CrewAI usa **LiteLLM**
por debajo, y LiteLLM habla con casi cualquier proveedor. Los nombres exactos de los
modelos cambian con el tiempo; revisa la documentación de cada proveedor.

---

## 4. Qué aprender de cada archivo (en este orden)

| Archivo | Concepto |
|---|---|
| `crew_contenido/config/agents.yaml` | **Agente** = rol + objetivo + historia. Mientras más concreta la historia, mejor se comporta. |
| `crew_contenido/config/tasks.yaml` | **Tarea** = descripción + resultado esperado. Las `{llaves}` se llenan con `inputs`. |
| `crew_contenido/esquemas.py` | **Salidas estructuradas** (Pydantic): el agente llena un formulario en lugar de escribir texto libre. |
| `crew_contenido/modelos.py` | **Un modelo por agente** + **respaldo automático** si la nube falla. |
| `crew_contenido/limpieza.py` | **Lo mecánico, con código**: WhatsApp a `52XXXXXXXXXX`, días a `lun,mar,...`, horario válido. Cero tokens. |
| `crew_contenido/guardrails.py` | **Guardrails**: limpiar datos del organizador, ruta solo con negocios autorizados, posts en español, sin enlaces inventados, Fiestalogía solo como "¿organizas una fiesta?", fotos sin personas y solo de negocios con permiso. |
| `crew_contenido/crew.py` | **Crew + context + guardrails + proceso secuencial.** |
| `main.py` | **kickoff**, guardar resultados y medir tokens. |

## 5. Buenas prácticas que ya tiene este crew

1. **Configuración separada del código.** Los prompts viven en YAML y el código en Python.
2. **Salidas validadas.** Se usa `output_pydantic`; nunca se confía en texto libre.
3. **Guardrail en código.** Lo que se puede verificar sin IA, se verifica sin IA. Aquí el
   guardrail revisa que la ruta use solo negocios autorizados, y si falla, el agente reintenta.
4. **Sin delegación** (`allow_delegation=False`). Más predecible y más barato.
5. **Límite de vueltas** (`max_iter=5`). Así el costo nunca se dispara.
6. **Temperatura según el rol.** Baja (0.2) para datos y alta (0.7) para el redactor.
7. **No inventar datos.** Lo que falta queda vacío y marcado como `FALTA ...`.
8. **Humano al final.** El crew **no publica nada**; tú revisas `salida/` antes de subir algo.
9. **Medir el costo.** Cada corrida guarda `uso.json`.
10. **Respaldo.** Si un proveedor en la nube falla, la corrida no se cae: usa el modelo local.
11. **Los permisos vienen de los datos, no de la IA.** El guardrail del redactor revisa los
    permisos de fotos con lo que capturó el organizador.

## 6. Ejercicios (para aprender haciendo)

1. **Cambia un modelo.** Pon el redactor en Gemini y compara los posts contra Ollama.
2. **Agrega un agente "Revisor"** que lea los posts y rechace los que propongan fotos de personas
   o mencionen Fiestalogía más de una vez. Pista: nueva entrada en los dos YAML, más una `Task`
   con `context=[redactar]`.
3. **Prueba `Process.hierarchical`.** Un agente gerente decide el orden. Compara el costo en `uso.json`.
4. **Agrega una herramienta (`@tool`)** que lea `data/negocios.csv` para que el curador use
   negocios reales.
5. **Rompe el guardrail a propósito.** Cambia una nota para que un negocio no autorizado sea el
   mejor, y mira cómo el curador reintenta.

## 7. Después de CrewAI → LangGraph

CrewAI te da la intuición: roles, tareas y equipo. LangGraph te da el control: un grafo con
estado, condiciones, pausas para tu aprobación y reanudar donde se quedó. El siguiente
laboratorio será la **moderación de reseñas y fotos** con LangGraph.
