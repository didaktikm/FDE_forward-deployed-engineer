"""Модель данных. Item — одна публикация из одного источника; Story — новость после дедупликации."""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime

# Категории каталога и их вес в ранжировании (1.0 — нейтрально).
# Alda: модели, API, инструкции и исследования выше; графика, видео, дизайн ниже.
CATEGORIES: dict[str, tuple[str, float]] = {
    "models": ("Модели", 1.3),
    "api": ("API и платформы", 1.25),
    "dev-tools": ("Инструменты разработчика", 1.2),
    "agents": ("Агенты", 1.2),
    "guides": ("Инструкции и практики", 1.15),
    "research": ("Исследования", 1.1),
    "open-models": ("Открытые модели", 1.15),
    "infra": ("Железо и инфраструктура", 0.9),
    "industry": ("Индустрия и деньги", 0.85),
    "safety": ("Безопасность и регулирование", 0.9),
    "graphics": ("Графика и видео", 0.55),
    "design": ("Дизайн", 0.5),
    "other": ("Прочее", 0.7),
}


@dataclass
class Item:
    source: str            # имя источника из sources.yaml
    tier: int              # 1 первоисточник, 2 СМИ, 3 Telegram
    url: str
    title: str
    text: str = ""
    published: datetime | None = None
    lang: str = "en"
    links: list[str] = field(default_factory=list)  # ссылки из тела (для Telegram — путь к первоисточнику)


@dataclass
class Story:
    id: str
    items: list[Item]
    category: str = "other"
    interest: float = 5.0   # 0..10 от LLM-триажа; без LLM — эвристика
    headline_ru: str = ""
    teaser_ru: str = ""     # анонс: тезис и пара строк
    full_ru: str = ""       # полный перевод первоисточника, по кнопке
    score: float = 0.0

    @property
    def primary(self) -> Item:
        """Главная публикация: самый «первичный» источник, при равенстве — самая ранняя."""
        far = datetime.max
        return min(self.items, key=lambda i: (i.tier, (i.published.replace(tzinfo=None) if i.published else far)))

    @property
    def sources(self) -> list[str]:
        return sorted({i.source for i in self.items})

    @property
    def published(self) -> datetime | None:
        dates = [i.published for i in self.items if i.published]
        return min(dates) if dates else None
