"""Arma el crew: 3 agentes, 3 tareas, proceso secuencial.

Conceptos de CrewAI que verás aquí:
  Agent     -> quién trabaja (rol, objetivo, historia, modelo)
  Task      -> qué se hace (descripción, resultado esperado, a qué agente le toca)
  context   -> qué resultados de tareas anteriores recibe una tarea
  Crew      -> el equipo + el proceso (sequential = una tarea tras otra)
  guardrail -> función de Python que valida (o limpia) la salida; si falla, el agente reintenta
               (ver guardrails.py)
"""
from pathlib import Path

import yaml
from crewai import Agent, Crew, Process, Task

from .esquemas import NotasOrganizadas, Posts, Ruta
from .guardrails import crear_guardrail_posts, crear_guardrail_ruta, limpiar_negocios
from .modelos import llm_para

CONFIG = Path(__file__).parent / "config"
REINTENTOS = 3  # cuántas veces puede corregir un agente antes de que la corrida falle


def _yaml(nombre: str) -> dict:
    return yaml.safe_load((CONFIG / nombre).read_text(encoding="utf-8"))


def armar_crew(fiestalogia_url: str) -> Crew:
    cfg_agentes = _yaml("agents.yaml")
    cfg_tareas = _yaml("tasks.yaml")

    agentes = {
        nombre: Agent(
            **cfg,
            llm=llm_para(nombre),
            allow_delegation=False,  # cada quien hace lo suyo: más predecible y barato
            max_iter=5,              # límite de vueltas = límite de costo
            verbose=True,
        )
        for nombre, cfg in cfg_agentes.items()
    }

    organizar = Task(
        **cfg_tareas["organizar_notas"],
        agent=agentes["organizador"],
        output_pydantic=NotasOrganizadas,
        guardrail=limpiar_negocios,          # limpia con código: WhatsApp, días, horario
        guardrail_max_retries=REINTENTOS,
    )

    curar = Task(
        **cfg_tareas["curar_ruta"],
        agent=agentes["curador"],
        context=[organizar],
        output_pydantic=Ruta,
        guardrail=crear_guardrail_ruta(organizar),   # solo negocios autorizados
        guardrail_max_retries=REINTENTOS,
    )

    redactar = Task(
        **cfg_tareas["redactar_posts"],
        agent=agentes["redactor"],
        context=[organizar, curar],  # necesita saber quién dio permiso de fotos
        output_pydantic=Posts,
        guardrail=crear_guardrail_posts(fiestalogia_url, organizar),  # idioma, enlaces, fotos, Fiestalogía
        guardrail_max_retries=REINTENTOS,
    )

    return Crew(
        agents=list(agentes.values()),
        tasks=[organizar, curar, redactar],
        process=Process.sequential,
        tracing=False,  # no preguntar ni subir trazas a CrewAI
        verbose=True,
    )
