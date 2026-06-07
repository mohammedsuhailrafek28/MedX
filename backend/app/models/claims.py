from __future__ import annotations

from pydantic import BaseModel


class Boundary(BaseModel):
    title: str
    description: str


class ClaimsSurface(BaseModel):
    claims: list[str]
    nonClaims: list[str]
    boundaries: list[Boundary]
