from __future__ import annotations

from datetime import datetime
from sqlalchemy import Column, String, Integer, DateTime, Float, Text
from sqlalchemy.ext.declarative import declarative_base


Base = declarative_base()


class User(Base):
    __tablename__ = "users"
    id = Column(String, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=True)
    password = Column(String, nullable=True)
    full_name = Column(String, nullable=True)
    role = Column(String, nullable=True)
    status = Column(String, nullable=True)
    created_at = Column(DateTime, nullable=True)
    updated_at = Column(DateTime, nullable=True)


class Student(Base):
    __tablename__ = "students"
    id = Column(String, primary_key=True, index=True)
    student_code = Column(String, index=True, nullable=True)
    full_name = Column(String, nullable=True)
    email = Column(String, nullable=True)
    class_ids = Column(String, nullable=True)  # comma-separated
    user_id = Column(String, nullable=True)
    face_status = Column(String, nullable=True)
    face_vector_id = Column(String, nullable=True)
    face_image_url = Column(String, nullable=True)
    created_at = Column(DateTime, nullable=True)
    updated_at = Column(DateTime, nullable=True)


class Class(Base):
    __tablename__ = "classes"
    id = Column(String, primary_key=True, index=True)
    name = Column(String, nullable=True)
    description = Column(Text, nullable=True)
    teacher_id = Column(String, nullable=True)
    student_ids = Column(String, nullable=True)  # comma-separated
    created_at = Column(DateTime, nullable=True)
    updated_at = Column(DateTime, nullable=True)


class Session(Base):
    __tablename__ = "sessions"
    id = Column(String, primary_key=True, index=True)
    session_name = Column(String, nullable=True)
    class_id = Column(String, nullable=True)
    status = Column(String, nullable=True)
    started_at = Column(DateTime, nullable=True)
    closed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, nullable=True)
    updated_at = Column(DateTime, nullable=True)


class Attendance(Base):
    __tablename__ = "attendance"
    id = Column(String, primary_key=True, index=True)
    session_id = Column(String, nullable=True)
    class_id = Column(String, nullable=True)
    student_id = Column(String, nullable=True)
    student_code = Column(String, nullable=True)
    student_name = Column(String, nullable=True)
    status = Column(String, nullable=True)
    confidence = Column(Float, nullable=True)
    image_url = Column(String, nullable=True)
    recognized_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, nullable=True)
    updated_at = Column(DateTime, nullable=True)
    marked_by = Column(String, nullable=True)
    note = Column(Text, nullable=True)
