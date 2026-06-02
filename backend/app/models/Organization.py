from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, Literal
from datetime import datetime
from typing_extensions import Annotated
from pydantic.functional_validators import BeforeValidator

PyObjectId = Annotated[str, BeforeValidator(str)]

CandidateRule = Literal["by_position", "by_name"]

class OrganizationCreate(BaseModel):
    name: str

    positions: list[str] = []

    voterCount: int

    logo_url: Optional[str] = None

    theme_color: str = "#1e40af"
    theme_text_color: str = "#ffffff"

    report_bg_url: Optional[str] = None

    admin_username: str
    admin_password: str

    min_age: int = 18

    candidate_rule: CandidateRule = "by_position"

        # Only relevant when candidate_rule = "by_name"
    # Limits how many candidates a voter can select in total
    max_selections: Optional[int] = None


    membership_required: bool = False
    allow_incomplete_membership: bool = True


class OrganizationUpdate(BaseModel):
    name: Optional[str] = None

    positions: Optional[list[str]] = None

    voterCount: Optional[int] = None

    logo_url: Optional[str] = None

    theme_color: Optional[str] = None
    theme_text_color: Optional[str] = None

    report_bg_url: Optional[str] = None

    min_age: Optional[int] = None

    candidate_rule: Optional[CandidateRule] = None

    max_selections: Optional[int] = None

    membership_required: Optional[bool] = None
    allow_incomplete_membership: Optional[bool] = None

    model_config = ConfigDict(populate_by_name=True)

class OrganizationResponse(BaseModel):
    id: Optional[PyObjectId] = Field(alias="_id", default=None)

    name: str

    voterCount: Optional[int] = None

    logo_url: Optional[str] = None

    theme_color: str
    theme_text_color: str

    candidate_rule: CandidateRule = "by_position"
 
    max_selections: Optional[int] = None

    report_bg_url: Optional[str] = None

    created_at: datetime = Field(default_factory=datetime.utcnow)

    model_config = ConfigDict(
        populate_by_name=True,
        from_attributes=True
    )