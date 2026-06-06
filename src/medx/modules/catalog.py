from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class ModuleDefinition:
    key: str
    name: str
    owner: str
    status: str


MODULES: tuple[ModuleDefinition, ...] = (
    ModuleDefinition("landing", "Product Landing", "product", "mvp"),
    ModuleDefinition("dashboard", "Mission Dashboard", "product", "mvp"),
    ModuleDefinition("identity", "Role and Access Model", "platform", "foundation"),
    ModuleDefinition("fedmed", "FedMed Research Integration", "research", "placeholder"),
    ModuleDefinition("results", "FedMed Results Viewer", "research", "mvp"),
    ModuleDefinition("compliance", "Compliance Gap Tracker", "governance", "mvp"),
    ModuleDefinition("artifacts", "Research Artifact Explorer", "research", "mvp"),
    ModuleDefinition("design", "Healthcare AI Design System", "product", "foundation"),
    ModuleDefinition("audit", "Audit Readiness", "governance", "planned"),
)
