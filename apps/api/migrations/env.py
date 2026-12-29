from alembic import context

from app.storage import database, games

with database.connect() as connection:
    context.configure(connection=connection, target_metadata=games.metadata)
    with context.begin_transaction():
        context.run_migrations()
