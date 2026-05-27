from fastapi import APIRouter, Depends, HTTPException

from schemas.common import ClassCreateRequest, ClassUpdateRequest
from services.store import build_class_payload, get_optional_current_user, iso_now, make_id
from app import db

router = APIRouter(prefix="/classes", tags=["classes"])


@router.get("")
async def get_classes(current_user: dict = Depends(get_optional_current_user)):
    classes = db.list_classes()
    return [build_class_payload(class_item) for class_item in classes]


@router.post("")
async def create_class(payload: ClassCreateRequest, current_user: dict = Depends(get_optional_current_user)):
    if current_user["role"] not in {"admin", "teacher"}:
        raise HTTPException(status_code=403, detail="Not allowed")

    class_id = payload.class_id or make_id("CLS")
    if db.get_class(class_id):
        raise HTTPException(status_code=409, detail="Class ID already exists")
    class_item = {
        "id": class_id,
        "name": payload.name,
        "description": payload.description,
        "teacher_id": payload.teacher_id or current_user["id"],
        "student_ids": [],
        "created_at": iso_now(),
        "updated_at": iso_now(),
    }
    created = db.create_class(class_item)
    return build_class_payload(created)


@router.get("/{class_id}")
async def get_class_detail(class_id: str, current_user: dict = Depends(get_optional_current_user)):
    class_item = db.get_class(class_id)
    if not class_item:
        raise HTTPException(status_code=404, detail="Class not found")
    return build_class_payload(class_item, include_students=True)


@router.put("/{class_id}")
async def update_class(class_id: str, payload: ClassUpdateRequest, current_user: dict = Depends(get_optional_current_user)):
    if current_user["role"] not in {"admin", "teacher"}:
        raise HTTPException(status_code=403, detail="Not allowed")

    class_item = db.get_class(class_id)
    if not class_item:
        raise HTTPException(status_code=404, detail="Class not found")

    if payload.name is not None:
        class_item["name"] = payload.name
    if payload.description is not None:
        class_item["description"] = payload.description
    if payload.teacher_id is not None:
        class_item["teacher_id"] = payload.teacher_id
    updated = db.update_class(class_id, {"name": payload.name, "description": payload.description, "teacher_id": payload.teacher_id})
    return build_class_payload(updated)


@router.delete("/{class_id}")
async def delete_class(class_id: str, current_user: dict = Depends(get_optional_current_user)):
    if current_user["role"] not in {"admin", "teacher"}:
        raise HTTPException(status_code=403, detail="Not allowed")

    existed = db.delete_class(class_id)
    if not existed:
        raise HTTPException(status_code=404, detail="Class not found")
    # remove association in students handled by DB helper when needed
    return {"success": True, "deleted_class_id": class_id}


@router.post("/{class_id}/students")
async def add_student_to_class(class_id: str, payload: dict, current_user: dict = Depends(get_optional_current_user)):
    if current_user["role"] not in {"admin", "teacher"}:
        raise HTTPException(status_code=403, detail="Not allowed")

    class_item = db.get_class(class_id)
    if not class_item:
        raise HTTPException(status_code=404, detail="Class not found")
    student_id = payload.get("studentId") or payload.get("student_id")
    if not student_id or not db.get_student(student_id):
        raise HTTPException(status_code=404, detail="Student not found")
    db.add_student_to_class(class_id, student_id)
    class_item = db.get_class(class_id)
    return build_class_payload(class_item, include_students=True)


@router.delete("/{class_id}/students/{student_id}")
async def remove_student_from_class(class_id: str, student_id: str, current_user: dict = Depends(get_optional_current_user)):
    if current_user["role"] not in {"admin", "teacher"}:
        raise HTTPException(status_code=403, detail="Not allowed")

    class_item = db.get_class(class_id)
    if not class_item:
        raise HTTPException(status_code=404, detail="Class not found")
    db.remove_student_from_class(class_id, student_id)
    return {"success": True, "class_id": class_id, "student_id": student_id}
