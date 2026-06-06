from __future__ import annotations

from dataclasses import dataclass
from enum import StrEnum


class Role(StrEnum):
    ADMIN = "admin"
    HOSPITAL = "hospital"
    RESEARCHER = "researcher"


@dataclass(frozen=True)
class PermissionSet:
    dashboard: bool
    organization_settings: bool
    hospital_workspace: bool
    research_workspace: bool
    evidence_read: bool
    fedmed_jobs: bool


ROLE_PERMISSIONS: dict[Role, PermissionSet] = {
    Role.ADMIN: PermissionSet(
        dashboard=True,
        organization_settings=True,
        hospital_workspace=True,
        research_workspace=True,
        evidence_read=True,
        fedmed_jobs=True,
    ),
    Role.HOSPITAL: PermissionSet(
        dashboard=True,
        organization_settings=False,
        hospital_workspace=True,
        research_workspace=False,
        evidence_read=True,
        fedmed_jobs=False,
    ),
    Role.RESEARCHER: PermissionSet(
        dashboard=True,
        organization_settings=False,
        hospital_workspace=False,
        research_workspace=True,
        evidence_read=True,
        fedmed_jobs=True,
    ),
}


def permissions_for(role: Role | str) -> PermissionSet:
    return ROLE_PERMISSIONS[Role(role)]
