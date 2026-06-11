from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.app.db import Base


class EvidenceReview(Base):
    __tablename__ = "evidence_reviews"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    artifact_id: Mapped[int] = mapped_column(ForeignKey("artifacts.id"), nullable=False, index=True)
    evidence_strength: Mapped[str] = mapped_column(String(40), nullable=False)
    privacy_status: Mapped[str] = mapped_column(String(40), nullable=False)
    explainability_status: Mapped[str] = mapped_column(String(40), nullable=False)
    calibration_status: Mapped[str] = mapped_column(String(40), nullable=False)
    clinical_validation_status: Mapped[str] = mapped_column(String(80), nullable=False)
    deployment_readiness: Mapped[str] = mapped_column(String(80), nullable=False)
    recommendation: Mapped[str] = mapped_column(Text, nullable=False)
    confidence: Mapped[int] = mapped_column(nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    artifact = relationship("Artifact", back_populates="reviews")
    action_plans = relationship("ActionPlan", back_populates="review", cascade="all, delete-orphan")
