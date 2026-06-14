from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.app.db import Base


class HealthcareModel(Base):
    __tablename__ = "healthcare_models"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    slug: Mapped[str] = mapped_column(String(140), nullable=False, unique=True, index=True)
    name: Mapped[str] = mapped_column(String(180), nullable=False)
    version: Mapped[str] = mapped_column(String(40), nullable=False)
    modality: Mapped[str] = mapped_column(String(80), nullable=False)
    collaboration_type: Mapped[str] = mapped_column(String(80), default="Multi Institution", nullable=False)
    workspace_id: Mapped[int] = mapped_column(ForeignKey("workspaces.id"), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(60), nullable=False)
    evidence_status: Mapped[str] = mapped_column(String(80), nullable=False)
    explainability_status: Mapped[str] = mapped_column(String(80), nullable=False)
    privacy_status: Mapped[str] = mapped_column(String(120), nullable=False)
    monitoring_status: Mapped[str] = mapped_column(String(80), nullable=False)
    confidence: Mapped[int] = mapped_column(nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    workspace = relationship("Workspace", back_populates="models")
