"""Un modelo distinto por agente (el enjambre "multicompañía") + respaldo automático.

CrewAI elige el proveedor por el prefijo del nombre:
  ollama/qwen2.5:7b             -> local, gratis (necesita Ollama instalado)
  gemini/gemini-flash-latest    -> Google, tiene nivel gratuito (GEMINI_API_KEY)
  anthropic/claude-haiku-5-5    -> Anthropic, de pago por uso (ANTHROPIC_API_KEY)
  openai/gpt-4o-mini            -> OpenAI, de pago por uso (OPENAI_API_KEY)

Se configura en agentes/.env (ver .env.example). Cambiar de compañía = cambiar una línea.

Respaldo: si el modelo de un agente está en la nube y falla (saturado, sin internet,
se acabó la cuota), ese agente usa MODELO_RESPALDO (por defecto Ollama local) y la
corrida sigue. Los proveedores en la nube SIEMPRE fallan a veces: diséñalo desde el inicio.
"""
import os
from typing import Any

from crewai import LLM
from crewai.llms.base_llm import BaseLLM

MODELO_DEFAULT = "ollama/qwen2.5:7b"
TIMEOUT_NUBE_S = 90  # si la nube no contesta en este tiempo, se pasa al respaldo


def nombre_modelo(agente: str) -> str:
    return os.getenv(f"MODELO_{agente.upper()}") or os.getenv("MODELO_DEFAULT") or MODELO_DEFAULT


def nombre_respaldo() -> str:
    return os.getenv("MODELO_RESPALDO") or os.getenv("MODELO_DEFAULT") or MODELO_DEFAULT


def _crear(modelo: str, temperatura: float) -> BaseLLM:
    extra: dict[str, Any] = {}
    if modelo.startswith("ollama/"):
        extra["base_url"] = os.getenv("OLLAMA_URL", "http://localhost:11434")
    elif modelo.startswith("gemini/"):
        # El proveedor nativo de Gemini IGNORA "timeout": sin esto, si Google no contesta,
        # la corrida se queda colgada para siempre y el respaldo nunca entra.
        # El timeout va dentro de http_options y en MILISEGUNDOS. retry_options con
        # attempts=1 evita que el SDK reintente por su cuenta (eso lo hace el respaldo).
        from google.genai import types

        extra["client_params"] = {"http_options": types.HttpOptions(
            timeout=TIMEOUT_NUBE_S * 1000,
            retry_options=types.HttpRetryOptions(attempts=1),
        )}
    else:
        extra["timeout"] = TIMEOUT_NUBE_S
    return LLM(model=modelo, temperature=temperatura, **extra)


class LLMConRespaldo(BaseLLM):
    """Intenta con el modelo principal; si lanza un error, repite la llamada con el respaldo."""

    principal: BaseLLM
    respaldo: BaseLLM
    llm_type: str = "con_respaldo"

    def call(self, messages, tools=None, callbacks=None, available_functions=None,
             from_task=None, from_agent=None, response_model=None):
        argumentos = dict(messages=messages, tools=tools, callbacks=callbacks,
                          available_functions=available_functions, from_task=from_task,
                          from_agent=from_agent, response_model=response_model)
        try:
            return self.principal.call(**argumentos)
        except Exception as error:  # noqa: BLE001 - cualquier falla de la nube activa el respaldo
            print(f"\n⚠️  {self.principal.model} falló ({type(error).__name__}). "
                  f"Usando respaldo: {self.respaldo.model}\n")
            return self.respaldo.call(**argumentos)

    def supports_function_calling(self) -> bool:
        return self.principal.supports_function_calling()

    def get_context_window_size(self) -> int:
        return min(self.principal.get_context_window_size(), self.respaldo.get_context_window_size())


def llm_para(agente: str) -> BaseLLM:
    # Temperatura baja = respuestas más consistentes; el redactor puede ser más creativo.
    temperatura = 0.7 if agente == "redactor" else 0.2
    modelo, respaldo = nombre_modelo(agente), nombre_respaldo()
    principal = _crear(modelo, temperatura)
    if modelo == respaldo:
        return principal
    return LLMConRespaldo(model=modelo, temperature=temperatura,
                          principal=principal, respaldo=_crear(respaldo, temperatura))
