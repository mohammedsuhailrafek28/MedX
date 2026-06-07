from __future__ import annotations

from pydantic import BaseModel


class WorkspaceMember(BaseModel):
    name: str
    role: str


class WorkspaceModel(BaseModel):
    name: str
    evidence: str
    explainability: str
    privacyStrength: str
    researchStatus: str
    quality: str


class WorkspaceCollaboration(BaseModel):
    title: str
    description: str
    activity: str


class Workspace(BaseModel):
    slug: str
    name: str
    status: str
    description: str
    members: list[WorkspaceMember]
    models: list[WorkspaceModel]
    collaborations: list[WorkspaceCollaboration]
    evidenceReports: int
    privacyStatus: str
    timeline: list[str]
    readiness: str
