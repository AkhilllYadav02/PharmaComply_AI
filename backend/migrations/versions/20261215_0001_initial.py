"""Initial application schema

Revision ID: 20261215_0001
Revises:
"""
from alembic import op
import sqlalchemy as sa

revision = "20261215_0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    import models.orm
    from core.database import Base
    bind = op.get_bind()
    Base.metadata.create_all(bind=bind)


def downgrade():
    from core.database import Base
    bind = op.get_bind()
    Base.metadata.drop_all(bind=bind)
