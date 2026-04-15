"""
Script to create the first admin user.
Run once after setting up the database:

    cd backend
    python create_admin.py
"""
import asyncio
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.database import AsyncSessionLocal, create_tables
from app.models.user import User, UserRole
from app.core.security import get_password_hash
from sqlalchemy import select


async def create_admin():
    await create_tables()

    print("\n=== Create Admin User ===")
    email = input("Admin email: ").strip()
    username = input("Admin username: ").strip()
    password = input("Admin password (min 8 chars): ").strip()
    full_name = input("Full name (optional): ").strip() or None

    async with AsyncSessionLocal() as db:
        result = await db.execute(
            select(User).where((User.email == email) | (User.username == username))
        )
        existing = result.scalar_one_or_none()
        if existing:
            print(f"\n[ERROR] User with email '{email}' or username '{username}' already exists.")
            return

        admin = User(
            email=email,
            username=username,
            full_name=full_name,
            hashed_password=get_password_hash(password),
            role=UserRole.ADMIN,
            is_active=True,
            is_verified=True,
        )
        db.add(admin)
        await db.commit()
        await db.refresh(admin)
        print(f"\n[SUCCESS] Admin user '{username}' created with ID: {admin.id}")


if __name__ == "__main__":
    asyncio.run(create_admin())
