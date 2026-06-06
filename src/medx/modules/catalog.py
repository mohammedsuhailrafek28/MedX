from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class ModuleDefinition:
    key: str
    name: str
    owner: str
    status: str


MODULES: tuple[ModuleDefinition, ...] = (
    ModuleDefinition("landing", "Product Landing", "product", "planned"),
    ModuleDefinition("dashboard", "Mission Dashboard", "product", "planned"),
    ModuleDefinition("identity", "Role and Access Model", "platform", "foundation"),
    ModuleDefinition("fedmed", "FedMed Research Integration", "research", "placeholder"),
    ModuleDefinition("evidence", "Evidence Dashboard", "research", "planned"),
    ModuleDefinition("audit", "Audit Readiness", "governance", "planned"),
)
