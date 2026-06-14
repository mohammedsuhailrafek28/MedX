from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.models.action_plan import ActionPlan
from backend.app.models.artifact import Artifact
from backend.app.models.audit_event import AuditEvent
from backend.app.models.evidence_review import EvidenceReview
from backend.app.models.healthcare_model import HealthcareModel
from backend.app.models.workspace import Workspace


class PlatformRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def create_audit(self, **values: object) -> AuditEvent:
        event = AuditEvent(**values)
        self.session.add(event)
        await self.session.commit()
        await self.session.refresh(event)
        return event

    async def list_audit(self) -> list[AuditEvent]:
        result = await self.session.execute(select(AuditEvent).order_by(AuditEvent.created_at.desc()))
        return list(result.scalars().all())

    async def list_workspaces(self) -> list[Workspace]:
        result = await self.session.execute(select(Workspace).order_by(Workspace.created_at.desc()))
        return list(result.scalars().all())

    async def get_workspace(self, slug: str) -> Workspace | None:
        result = await self.session.execute(select(Workspace).where(Workspace.slug == slug))
        return result.scalar_one_or_none()

    async def create_workspace(self, **values: object) -> Workspace:
        existing = await self.get_workspace(str(values["slug"]))
        if existing:
            return existing
        workspace = Workspace(**values)
        self.session.add(workspace)
        await self.session.commit()
        await self.session.refresh(workspace)
        await self.create_audit(
            event_type="workspace_created",
            entity_type="workspace",
            entity_id=workspace.id,
            title="Workspace created",
            description=f"{workspace.name} was created for demo collaboration.",
        )
        return workspace

    async def list_models(self) -> list[HealthcareModel]:
        result = await self.session.execute(select(HealthcareModel).order_by(HealthcareModel.created_at.desc()))
        return list(result.scalars().all())

    async def get_model(self, slug: str) -> HealthcareModel | None:
        result = await self.session.execute(select(HealthcareModel).where(HealthcareModel.slug == slug))
        return result.scalar_one_or_none()

    async def create_model(self, workspace_slug: str, **values: object) -> HealthcareModel:
        existing = await self.get_model(str(values["slug"]))
        if existing:
            return existing
        workspace = await self.get_workspace(workspace_slug)
        if workspace is None:
            workspace = await self.create_workspace(
                slug=workspace_slug,
                name="Apollo Collaborative Network",
                organization_type="Hospital Network",
                description="Hospital-led workspace for collaborative model review.",
                status="Active",
                privacy_status="Patient data remains local",
                evidence_count=0,
                model_count=0,
            )
        model = HealthcareModel(workspace_id=workspace.id, **values)
        self.session.add(model)
        workspace.model_count += 1
        await self.session.commit()
        await self.session.refresh(model)
        await self.create_audit(
            event_type="model_created",
            entity_type="healthcare_model",
            entity_id=model.id,
            title="Model created",
            description=f"{model.name} {model.version} was registered in {workspace.name}.",
        )
        return model

    async def live_summary(self) -> dict[str, object]:
        counts = {}
        for label, model in [
            ("workspaces", Workspace),
            ("models", HealthcareModel),
            ("artifacts", Artifact),
            ("evidence_reviews", EvidenceReview),
            ("action_plans", ActionPlan),
            ("audit_events", AuditEvent),
        ]:
            counts[label] = await self.session.scalar(select(func.count()).select_from(model)) or 0
        latest = await self.session.execute(select(AuditEvent.title).order_by(AuditEvent.created_at.desc()).limit(5))
        counts["latest_audit"] = list(latest.scalars().all())
        return counts
