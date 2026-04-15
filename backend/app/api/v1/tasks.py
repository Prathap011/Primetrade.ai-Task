import logging
from typing import Optional
from uuid import UUID
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from app.database import get_db
from app.models.task import Task, TaskStatus, TaskPriority
from app.models.user import User, UserRole
from app.schemas.task import TaskCreate, TaskUpdate, TaskResponse, TaskStats
from app.schemas.common import PaginatedResponse
from app.core.dependencies import get_current_active_user, get_current_admin_user

router = APIRouter(prefix="/tasks", tags=["Tasks"])
logger = logging.getLogger(__name__)


@router.post(
    "/",
    response_model=TaskResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new task",
)
async def create_task(
    task_data: TaskCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    task = Task(**task_data.model_dump(), owner_id=current_user.id)
    db.add(task)
    await db.commit()
    await db.refresh(task)
    logger.info(f"Task '{task.title}' created by {current_user.username}")
    return task


@router.get(
    "/stats",
    response_model=TaskStats,
    summary="Get task statistics for current user",
)
async def get_task_stats(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    base = select(Task).where(
        Task.owner_id == current_user.id, Task.is_deleted == False
    )

    total_r = await db.execute(select(func.count()).select_from(base.subquery()))
    total = total_r.scalar()

    def count_q(s):
        return select(func.count()).select_from(
            base.where(Task.status == s).subquery()
        )

    todo_r = await db.execute(count_q(TaskStatus.TODO))
    ip_r = await db.execute(count_q(TaskStatus.IN_PROGRESS))
    done_r = await db.execute(count_q(TaskStatus.DONE))
    can_r = await db.execute(count_q(TaskStatus.CANCELLED))

    now = datetime.now(timezone.utc)
    overdue_q = select(func.count()).select_from(
        base.where(Task.due_date < now, Task.status != TaskStatus.DONE).subquery()
    )
    overdue_r = await db.execute(overdue_q)

    return TaskStats(
        total=total,
        todo=todo_r.scalar(),
        in_progress=ip_r.scalar(),
        done=done_r.scalar(),
        cancelled=can_r.scalar(),
        overdue=overdue_r.scalar(),
    )


@router.get(
    "/",
    response_model=PaginatedResponse[TaskResponse],
    summary="List my tasks with filters",
)
async def list_tasks(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    task_status: Optional[TaskStatus] = Query(None, alias="status"),
    priority: Optional[TaskPriority] = None,
    category: Optional[str] = None,
    search: Optional[str] = None,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    query = select(Task).where(
        Task.owner_id == current_user.id, Task.is_deleted == False
    )

    if task_status:
        query = query.where(Task.status == task_status)
    if priority:
        query = query.where(Task.priority == priority)
    if category:
        query = query.where(Task.category.ilike(f"%{category}%"))
    if search:
        query = query.where(
            or_(
                Task.title.ilike(f"%{search}%"),
                Task.description.ilike(f"%{search}%"),
            )
        )

    count_result = await db.execute(
        select(func.count()).select_from(query.subquery())
    )
    total = count_result.scalar()

    offset = (page - 1) * per_page
    result = await db.execute(
        query.offset(offset).limit(per_page).order_by(Task.created_at.desc())
    )
    tasks = result.scalars().all()

    return PaginatedResponse(
        items=tasks,
        total=total,
        page=page,
        per_page=per_page,
        pages=(total + per_page - 1) // per_page,
    )


@router.get("/{task_id}", response_model=TaskResponse, summary="Get a single task")
async def get_task(
    task_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Task).where(Task.id == UUID(task_id), Task.is_deleted == False)
    )
    task = result.scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if task.owner_id != current_user.id and current_user.role != UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not authorized to access this task")
    return task


@router.put("/{task_id}", response_model=TaskResponse, summary="Update a task")
async def update_task(
    task_id: str,
    task_data: TaskUpdate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Task).where(Task.id == UUID(task_id), Task.is_deleted == False)
    )
    task = result.scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if task.owner_id != current_user.id and current_user.role != UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not authorized to update this task")

    update_dict = task_data.model_dump(exclude_unset=True)
    for key, value in update_dict.items():
        setattr(task, key, value)
    task.updated_at = datetime.now(timezone.utc)

    await db.commit()
    await db.refresh(task)
    return task


@router.delete(
    "/{task_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a task (soft delete)",
)
async def delete_task(
    task_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Task).where(Task.id == UUID(task_id), Task.is_deleted == False)
    )
    task = result.scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if task.owner_id != current_user.id and current_user.role != UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Not authorized to delete this task")

    task.is_deleted = True
    await db.commit()
    logger.info(f"Task '{task.title}' soft-deleted by {current_user.username}")


# ─── Admin Endpoints ──────────────────────────────────────────────────────────


@router.get(
    "/admin/all",
    response_model=PaginatedResponse[TaskResponse],
    summary="[Admin] List all tasks across all users",
)
async def list_all_tasks(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    task_status: Optional[TaskStatus] = Query(None, alias="status"),
    priority: Optional[TaskPriority] = None,
    search: Optional[str] = None,
    admin_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
):
    query = select(Task).where(Task.is_deleted == False)

    if task_status:
        query = query.where(Task.status == task_status)
    if priority:
        query = query.where(Task.priority == priority)
    if search:
        query = query.where(
            or_(
                Task.title.ilike(f"%{search}%"),
                Task.description.ilike(f"%{search}%"),
            )
        )

    count_result = await db.execute(
        select(func.count()).select_from(query.subquery())
    )
    total = count_result.scalar()

    offset = (page - 1) * per_page
    result = await db.execute(
        query.offset(offset).limit(per_page).order_by(Task.created_at.desc())
    )
    tasks = result.scalars().all()

    return PaginatedResponse(
        items=tasks,
        total=total,
        page=page,
        per_page=per_page,
        pages=(total + per_page - 1) // per_page,
    )
