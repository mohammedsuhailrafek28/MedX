from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.models.artifact import Artifact


class ArtifactRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def create(self, **values: object) -> Artifact:
        artifact = Artifact(**values)
        self.session.add(artifact)
        await self.session.commit()
        await self.session.refresh(artifact)
        return artifact

    async def list(self) -> list[Artifact]:
        result = await self.session.execute(select(Artifact).order_by(Artifact.uploaded_at.desc()))
        return list(result.scalars().all())

    async def get(self, artifact_id: int) -> Artifact | None:
        return await self.session.get(Artifact, artifact_id)

    async def update_status(self, artifact: Artifact, status: str) -> Artifact:
        artifact.status = status
        await self.session.commit()
        await self.session.refresh(artifact)
        return artifact
