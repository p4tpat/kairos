import strawberry
import uuid
from typing import Optional
from .types import RoomType, SubjectType, ModalityType, InstructorType, TermType
from kairos.models import Room, Subject, Modality, Instructor, Term


@strawberry.type
class Mutation:
    # --- Modality Mutations ---
    @strawberry.mutation
    def create_modality(self, info: strawberry.Info, label: str) -> ModalityType:
        db = info.context.db
        mod = Modality(label=label)
        db.add(mod)
        db.commit()
        return ModalityType(id=str(mod.id), label=mod.label)

    # --- Room Mutations ---
    @strawberry.mutation
    def create_room(
        self, info: strawberry.Info, code: str, modality_id: strawberry.ID
    ) -> RoomType:
        db = info.context.db
        room = Room(code=code, modality_id=uuid.UUID(str(modality_id)))
        db.add(room)
        db.commit()
        return room

    @strawberry.mutation
    def update_room(
        self,
        info: strawberry.Info,
        id: strawberry.ID,
        code: Optional[str] = None,
        modality_id: Optional[strawberry.ID] = None,
    ) -> RoomType:
        db = info.context.db
        room = db.get(Room, uuid.UUID(str(id)))
        if room is None:
            raise Exception("Room not found")
        if code is not None:
            room.code = code
        if modality_id is not None:
            room.modality_id = uuid.UUID(str(modality_id))
        db.commit()
        return room

    @strawberry.mutation
    def delete_room(self, info: strawberry.Info, id: strawberry.ID) -> bool:
        db = info.context.db
        room = db.get(Room, uuid.UUID(str(id)))
        if room is None:
            return False
        db.delete(room)
        db.commit()
        return True

    # --- Subject Mutations ---
    @strawberry.mutation
    def create_subject(
        self,
        info: strawberry.Info,
        code: str,
        description: str,
        units: int,
        modality_id: strawberry.ID,
    ) -> SubjectType:
        db = info.context.db
        subject = Subject(
            code=code,
            description=description,
            units=units,
            modality_id=uuid.UUID(str(modality_id)),
        )
        db.add(subject)
        db.commit()
        return subject

    # --- Instructor Mutations ---
    @strawberry.mutation
    def create_instructor(
        self,
        info: strawberry.Info,
        first_name: str,
        last_name: str,
        employment_type: str,
        max_units: int,
        middle_name: Optional[str] = None,
        suffix: Optional[str] = None,
        email: Optional[str] = None,
    ) -> InstructorType:
        from kairos.models import EmploymentType

        db = info.context.db
        instructor = Instructor(
            first_name=first_name,
            last_name=last_name,
            employment_type=EmploymentType(employment_type),
            max_units=max_units,
            middle_name=middle_name,
            suffix=suffix,
            email=email,
        )
        db.add(instructor)
        db.commit()
        return instructor

    # --- Term Mutations ---
    @strawberry.mutation
    def create_term(
        self, info: strawberry.Info, name: str, start_date: str, end_date: str
    ) -> TermType:
        from datetime import date

        db = info.context.db
        term = Term(
            name=name,
            start_date=date.fromisoformat(start_date),
            end_date=date.fromisoformat(end_date),
        )
        db.add(term)
        db.commit()
        return term
