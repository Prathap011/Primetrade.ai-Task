import logging
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.database import get_db
from app.models.user import User, UserRole
from app.schemas.user import UserResponse, UserUpdate, PasswordChange, UserAdminView
from app.schemas.common import PaginatedResponse, MessageResponse
from app.core.dependencies import get_current_active_user, get_current_admin_user
from app.core.security import verify_password, get_password_hash

router = APIRouter(prefix="/users", tags=["Users"])
logger = logging.getLogger(__name__)


@router.get("/me", response_model=UserResponse, summary="Get my profile")
async def get_my_profile(current_user: User = Depends(get_current_active_user)):
    """Returns the currently authenticated user's profile."""
    return current_user


@router.put("/me", response_model=UserResponse, summary="Update my profile")
async def update_my_profile(
    update_data: UserUpdate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    if update_data.email and update_data.email != current_user.email:
        result = await db.execute(select(User).where(User.email == update_data.email))
        if result.scalar_one_or_none():
            raise HTTPException(status_code=409, detail="Email already in use")
        current_user.email = update_data.email

    if update_data.full_name is not None:
        current_user.full_name = update_data.full_name

    await db.commit()
    await db.refresh(current_user)
    return current_user


@router.post(
    "/me/change-password",
    response_model=MessageResponse,
    summary="Change my password",
)
async def change_password(
    password_data: PasswordChange,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    if not verify_password(password_data.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=400, detail="Current password is incorrect"
        )
    current_user.hashed_password = get_password_hash(password_data.new_password)
    await db.commit()
    logger.info(f"Password changed for user: {current_user.username}")
    return {"message": "Password changed successfully"}


# ─── Admin Endpoints ──────────────────────────────────────────────────────────


@router.get(
    "/",
    response_model=PaginatedResponse[UserAdminView],
    summary="[Admin] List all users",
)
async def list_users(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    admin_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
):
    offset = (page - 1) * per_page

    total_result = await db.execute(select(func.count(User.id)))
    total = total_result.scalar()

    result = await db.execute(
        select(User).offset(offset).limit(per_page).order_by(User.created_at.desc())
    )
    users = result.scalars().all()

    return PaginatedResponse(
        items=users,
        total=total,
        page=page,
        per_page=per_page,
        pages=(total + per_page - 1) // per_page,
    )


@router.get(
    "/{user_id}",
    response_model=UserAdminView,
    summary="[Admin] Get user by ID",
)
async def get_user(
    user_id: str,
    admin_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(User).where(User.id == UUID(user_id)))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@router.patch(
    "/{user_id}/toggle-status",
    response_model=UserAdminView,
    summary="[Admin] Activate or deactivate a user",
)
async def toggle_user_status(
    user_id: str,
    admin_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
):
    if str(admin_user.id) == user_id:
        raise HTTPException(status_code=400, detail="Cannot deactivate your own account")

    result = await db.execute(select(User).where(User.id == UUID(user_id)))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.is_active = not user.is_active
    await db.commit()
    await db.refresh(user)
    action = "activated" if user.is_active else "deactivated"
    logger.info(f"Admin {admin_user.username} {action} user {user.username}")
    return user


@router.patch(
    "/{user_id}/promote",
    response_model=UserAdminView,
    summary="[Admin] Promote user to admin",
)
async def promote_to_admin(
    user_id: str,
    admin_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(User).where(User.id == UUID(user_id)))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.role = UserRole.ADMIN
    await db.commit()
    await db.refresh(user)
    logger.info(f"Admin {admin_user.username} promoted {user.username} to admin")
    return user


@router.patch(
    "/{user_id}/demote",
    response_model=UserAdminView,
    summary="[Admin] Demote admin to user",
)
async def demote_to_user(
    user_id: str,
    admin_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
):
    if str(admin_user.id) == user_id:
        raise HTTPException(status_code=400, detail="Cannot demote yourself")

    result = await db.execute(select(User).where(User.id == UUID(user_id)))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.role = UserRole.USER
    await db.commit()
    await db.refresh(user)
    return user
