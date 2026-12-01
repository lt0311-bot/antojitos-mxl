"""Salidas estructuradas (buena práctica #1).

En lugar de pedirle texto libre al modelo, le pedimos que llene estos modelos de
Pydantic. Así el resultado se puede validar y usar desde código (CSV, base de datos...).
"""
from pydantic import BaseModel, Field


class NegocioCampo(BaseModel):
    nombre: str
    categoria: str
    colonia: str | None = None
    lat: float | None = None
    lng: float | None = None
    horario: str | None = Field(None, description="Formato 24 h, ej. 20:00-02:00")
    dias: str | None = Field(None, description="ej. vie,sab")
    precio_rango: int | None = Field(None, ge=1, le=3, description="1 barato, 3 caro")
    whatsapp: str | None = None
    acepta_tarjeta: bool | None = None
    permiso_fotos: bool = False
    autorizado: bool = False
    notas: str | None = None
    datos_faltantes: list[str] = []


class NotasOrganizadas(BaseModel):
    negocios: list[NegocioCampo]
    duplicados_posibles: list[str] = []


class Parada(BaseModel):
    orden: int
    nombre: str
    tip_local: str


class Ruta(BaseModel):
    slug: str
    nombre: str
    descripcion: str
    horario_ideal: str
    paradas: list[Parada]
    pendientes_de_verificar: list[str] = []


class Post(BaseModel):
    red: str = Field(description="Facebook, Instagram o TikTok")
    texto: str
    foto_sugerida: str = Field("", description="Qué fotografiar: comida, puesto, letrero o menú. Nunca personas.")
    foto_negocio: str = Field("", description="Nombre EXACTO del negocio donde se toma la foto (debe tener permiso_fotos).")
    hashtags: list[str] = []


class Posts(BaseModel):
    posts: list[Post]
