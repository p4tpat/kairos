from typing import List, Dict, Optional, Union
from pydantic import BaseModel, Field, EmailStr


class TimeslotSchema(BaseModel):
    id: int
    day_of_week: int
    slot_index: int = 0


class ClassEventSchema(BaseModel):
    event_id: int
    cohort_id: int
    subject_id: int
    units: int = 0

    is_pinned: bool = False
    pinned_timeslot: Optional[int] = None
    pinned_room: Optional[int] = None
    pinned_instructor: Optional[int] = None

    has_starting_state: bool = False
    starting_timeslot: Optional[int] = None
    starting_room: Optional[int] = None
    starting_instructor: Optional[int] = None


class InstructorSchema(BaseModel):
    id: int
    subjects: List[int]
    availabilities: List[int]
    max_units: int = 0


class RoomSchema(BaseModel):
    id: int
    modality_id: int
    availabilities: List[int]


class SchedulePreferencesSchema(BaseModel):
    entity_id: int
    entity_type: str = Field(
        ..., description="Must be either 'instructor' or 'student'"
    )
    day_preferences: Dict[int, int] = Field(
        default_factory=dict, description="Day index (0-4) -> rating (0-10)"
    )
    slot_preferences: Dict[int, int] = Field(
        default_factory=dict, description="Slot index (0-2) -> rating (0-10)"
    )
    gap_minimization_desire: int = Field(0, ge=0, le=10)
    dead_days_desire: int = Field(0, ge=0, le=10)
    day_weight: float = 0.0
    slot_weight: float = 0.0
    gap_weight: float = 0.0


class SolverConfigSchema(BaseModel):
    population_size: int = Field(50, ge=2, le=500, description="GA population size")
    max_generations: int = Field(
        1000, ge=1, le=100000, description="Maximum generation count"
    )
    stagnation_limit: int = Field(
        0,
        ge=0,
        description="Generations without improvement before early stopping (0 to disable)",
    )
    stagnate_on_hard_only: bool = Field(
        False,
        description="If true, stagnation triggers if hard violations stagnate. Otherwise, resets if either improves.",
    )
    lambda_initial: float = Field(
        100.0, ge=0.0, description="Initial hard penalty weight"
    )
    lambda_max: float = Field(
        10000.0, ge=0.0, description="Maximum hard penalty weight"
    )
    lambda_exponent: float = Field(
        2.0, ge=0.1, description="Penalty escalation exponent"
    )
    temperature_initial: float = Field(
        100.0, ge=0.0, description="SA initial temperature"
    )
    cooling_rate: float = Field(
        0.95, gt=0.0, lt=1.0, description="SA geometric cooling rate"
    )
    sa_micro_iterations: int = Field(
        5, ge=0, le=100, description="SA iterations per offspring"
    )
    tournament_size: int = Field(
        3, ge=2, le=20, description="Tournament selection size"
    )
    mutation_threshold: float = Field(
        0.1, ge=0.0, description="Minimum penalty to trigger mutation"
    )
    mutation_rate: float = Field(
        0.05, ge=0.0, le=1.0, description="Base mutation rate for GA"
    )
    crossover_probability: float = Field(
        0.5, ge=0.0, le=1.0, description="Per-gene crossover probability"
    )
    diversity_sharing_radius: float = Field(
        0.1, ge=0.0, le=1.0, description="Niche sharing similarity radius fraction"
    )
    instructor_preference_weight: float = Field(
        1.0,
        ge=0.0,
        le=50.0,
        description="Global multiplier for instructor time preferences",
    )
    cohort_preference_weight: float = Field(
        1.0,
        ge=0.0,
        le=50.0,
        description="Global multiplier for cohort time preferences",
    )
    cohort_gap_weight: float = Field(
        1.0,
        ge=0.0,
        le=50.0,
        description="Global multiplier for student cohort idle gap minimization",
    )
    room_stability_weight: float = Field(
        0.5,
        ge=0.0,
        le=50.0,
        description="Soft weight penalizing consecutive same-day room changes per cohort",
    )
    instructor_workload_balance_weight: float = Field(
        0.5,
        ge=0.0,
        le=50.0,
        description="Soft weight penalizing uneven unit distribution across instructors",
    )


class ScheduleRequestSchema(BaseModel):
    timeslots: List[Union[int, TimeslotSchema]] = Field(
        ...,
        description="Master list of all valid Timeslots (integer ID or full schema)",
    )
    events: List[ClassEventSchema]
    instructors: List[InstructorSchema]
    rooms: List[RoomSchema]
    subject_modalities: Dict[int, int] = Field(
        ..., description="Subject ID -> Modality ID mapping"
    )
    instructor_preferences: Optional[List[SchedulePreferencesSchema]] = None
    cohort_preferences: Optional[List[SchedulePreferencesSchema]] = None
    config: Optional[SolverConfigSchema] = None


class SolverRunRequestSchema(BaseModel):
    term_id: str
    config: Optional[SolverConfigSchema] = None
    starting_timetable_id: Optional[str] = None
    target_timetable_id: Optional[str] = None
    respect_pins: bool = True


# Authentication Request & Response Schemas
class LoginRequest(BaseModel):
    email: str
    password: str
    role: Optional[str] = "admin"


class ForgotPasswordRequest(BaseModel):
    email: str


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str


class ActivateAccountRequest(BaseModel):
    token: str
    new_password: str


class ActionTokenStatusResponse(BaseModel):
    valid: bool
    purpose: Optional[str] = None
    email: Optional[str] = None
    full_name: Optional[str] = None
    role: Optional[str] = None
    detail: Optional[str] = None


class AdminInviteRequest(BaseModel):
    role: str
    entity_id: str


class AdminInviteResponse(BaseModel):
    status: str
    account_status: str
    email_status: str
    message: str


class EmailStatusResponse(BaseModel):
    mode: str
    provider: str
    smtp_host: Optional[str] = None
    smtp_port: int = 587
    use_tls: bool = True
    use_ssl: bool = False
    from_email: str
    frontend_url: str
    credentials_configured: bool


class TestEmailRequest(BaseModel):
    to_email: Optional[str] = None


class TestEmailResponse(BaseModel):
    status: str
    mode: str
    to_email: str
    detail: str


class UserResponse(BaseModel):
    id: str
    email: str
    full_name: str
    role: str
    is_verified: bool = False
    must_change_password: bool = False
    is_irregular: bool = False


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class TestAccountItem(BaseModel):
    id: str
    name: str
    email: str
    cohort: Optional[str] = None
    is_irregular: bool = False


class TestAccountsResponse(BaseModel):
    enabled: bool = True
    instructors: List[TestAccountItem] = Field(default_factory=list)
    students: List[TestAccountItem] = Field(default_factory=list)
