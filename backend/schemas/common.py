from pydantic import BaseModel, Field, AliasChoices, model_validator


class LoginRequest(BaseModel):
    email: str
    password: str


class RefreshRequest(BaseModel):
    refresh_token: str = Field(alias="refreshToken")


class StudentCreateRequest(BaseModel):
    student_code: str = Field(validation_alias=AliasChoices("studentCode", "studentId"), serialization_alias="studentCode")
    full_name: str = Field(alias="fullName")
    email: str | None = None
    password: str | None = None
    class_ids: list[str] = Field(default_factory=list, validation_alias=AliasChoices("classIds", "classId"), serialization_alias="classIds")

    @model_validator(mode="before")
    @classmethod
    def normalize_class_ids(cls, data):
        if not isinstance(data, dict):
            return data

        class_ids = data.get("classIds")
        class_id = data.get("classId")

        if class_ids is None and class_id is not None:
            data["classIds"] = [class_id] if isinstance(class_id, str) else class_id
        elif isinstance(class_ids, str):
            data["classIds"] = [class_ids]

        return data


class StudentUpdateRequest(BaseModel):
    student_code: str | None = Field(default=None, alias="studentCode")
    full_name: str | None = Field(default=None, alias="fullName")
    email: str | None = None
    class_ids: list[str] | None = Field(default=None, alias="classIds")

    @model_validator(mode="before")
    @classmethod
    def normalize_class_ids(cls, data):
        if not isinstance(data, dict):
            return data

        class_ids = data.get("classIds")
        class_id = data.get("classId")

        if class_ids is None and class_id is not None:
            data["classIds"] = [class_id] if isinstance(class_id, str) else class_id
        elif isinstance(class_ids, str):
            data["classIds"] = [class_ids]

        return data


class ClassCreateRequest(BaseModel):
    class_id: str | None = Field(default=None, alias="classId")
    name: str
    description: str | None = None
    teacher_id: str | None = Field(default=None, alias="teacherId")


class ClassUpdateRequest(BaseModel):
    name: str | None = None
    description: str | None = None
    teacher_id: str | None = Field(default=None, alias="teacherId")


class SessionCreateRequest(BaseModel):
    session_name: str = Field(alias="sessionName")
    class_id: str = Field(alias="classId")


class ChallengePayload(BaseModel):
    class_id: str = Field(alias="classId")
    session_id: str = Field(alias="sessionId")


class RecognizePayload(ChallengePayload):
    challenge_id: str = Field(alias="challengeId", pattern=r"^[a-zA-Z0-9_-]{32}$")
    images: list[str] = Field(min_length=3, max_length=3)


class ManualAttendanceRequest(BaseModel):
    session_id: str = Field(alias="sessionId")
    student_id: str = Field(alias="studentId")
    status: str
    note: str | None = None
    confidence: float | None = None


class AttendanceStatusUpdateRequest(BaseModel):
    status: str
    note: str | None = None
