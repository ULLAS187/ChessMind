"""Store one immutable, versioned snapshot per completed game."""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None


def upgrade() -> None:
    op.create_table(
        "games",
        sa.Column("sequence", sa.Integer, primary_key=True),
        sa.Column("game_id", sa.String(36), nullable=False, unique=True),
        sa.Column("saved_at", sa.String(40), nullable=False),
        sa.Column("snapshot", sa.JSON, nullable=False),
    )


def downgrade() -> None:
    op.drop_table("games")
