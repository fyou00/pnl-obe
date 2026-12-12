from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query

from app.api.dependencies import DB, CurrentUser, require_roles
from app.models import User
from app.schemas.followup import (
    FollowUpCreate,
    FollowUpResponse,
    FollowUpReview,
    FollowUpSubmit,
    NotificationFeedResponse,
    NotificationResponse,
)
from app.services import followup

Dosen = Annotated[User, Depends(require_roles("Dosen"))]
Mahasiswa = Annotated[User, Depends(require_roles("Mahasiswa"))]
router = APIRouter(tags=["tindak-lanjut-dan-notifikasi"])


@router.get("/kelas-mk/{kelas_mk_id}/tindak-lanjut", response_model=list[FollowUpResponse])
def read_class_followups(
    db: DB,
    user: CurrentUser,
    kelas_mk_id: UUID,
    mahasiswa_id: UUID | None = None,
):
    return followup.list_class_followups(db, user, kelas_mk_id, mahasiswa_id=mahasiswa_id)


@router.post(
    "/kelas-mk/{kelas_mk_id}/tindak-lanjut",
    response_model=FollowUpResponse,
    status_code=201,
)
def create_class_followup(
    db: DB,
    user: Dosen,
    kelas_mk_id: UUID,
    payload: FollowUpCreate,
):
    return followup.create_followup(db, user, kelas_mk_id, payload)


@router.patch("/tindak-lanjut/{followup_id}/review", response_model=FollowUpResponse)
def review_class_followup(
    db: DB,
    user: Dosen,
    followup_id: UUID,
    payload: FollowUpReview,
):
    return followup.review_followup(db, user, followup_id, payload)


@router.delete("/tindak-lanjut/{followup_id}", response_model=FollowUpResponse)
def cancel_class_followup(db: DB, user: Dosen, followup_id: UUID):
    return followup.cancel_followup(db, user, followup_id)


@router.get("/mahasiswa/tindak-lanjut", response_model=list[FollowUpResponse])
def read_student_followups(
    db: DB,
    user: Mahasiswa,
    periode_id: UUID | None = None,
):
    return followup.list_student_followups(db, user, periode_id=periode_id)


@router.post("/mahasiswa/tindak-lanjut/{followup_id}/serahkan", response_model=FollowUpResponse)
def submit_student_followup(
    db: DB,
    user: Mahasiswa,
    followup_id: UUID,
    payload: FollowUpSubmit,
):
    return followup.submit_followup(db, user, followup_id, payload)


@router.get("/notifikasi", response_model=NotificationFeedResponse)
def read_notifications(
    db: DB,
    user: CurrentUser,
    limit: int = Query(default=30, ge=1, le=100),
):
    return followup.list_notifications(db, user, limit=limit)


@router.patch("/notifikasi/{notification_id}/baca", response_model=NotificationResponse)
def mark_read(db: DB, user: CurrentUser, notification_id: UUID):
    return followup.mark_notification_read(db, user, notification_id)


@router.post("/notifikasi/baca-semua")
def mark_all_read(db: DB, user: CurrentUser):
    return followup.mark_all_notifications_read(db, user)
