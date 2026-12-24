"""Checks everything that comes from outside before the rest of the code sees it."""
from datetime import datetime, timezone
from typing import Annotated, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

Name = Annotated[str, Field(min_length=1, max_length=60)]


class Evidence(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(pattern=r"^[A-Za-z0-9_-]{1,20}$")
    time: datetime
    time_meaning: Literal["happened_at", "collected_at", "reported_at"] = "happened_at"
    source: str = Field(min_length=1, max_length=60)
    type: str = Field(min_length=1, max_length=60)
    actor: str = Field(min_length=1, max_length=200)
    detail: str = Field(min_length=1, max_length=500)

    @field_validator("time")
    @classmethod
    def use_utc(cls, value):
        # Times without a zone are read as UTC, so everything sorts correctly.
        return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)

    @field_validator("source")
    @classmethod
    def not_reserved(cls, value):
        if value == "user_report":
            raise ValueError("user_report is reserved for questionnaire answers")
        return value


EvidenceList = Annotated[list[Evidence], Field(max_length=2000)]


def unique_ids(evidence):
    if len({e.id for e in evidence}) != len(evidence):
        raise ValueError("Two pieces of evidence have the same id")


class Account(BaseModel):
    model_config = ConfigDict(extra="forbid")  # also refuses a "password" field
    name: Name
    type: Literal["email", "bank", "work", "shopping", "social", "other"]
    two_factor: bool = False
    saved_on_device: bool = False
    signed_in_on_device: bool = False
    strange_activity: bool = False
    resets_through: Optional[Name] = None
    same_password_as: Optional[Name] = None


class Questionnaire(BaseModel):
    model_config = ConfigDict(extra="forbid")
    description: str = Field(default="", max_length=1000)
    device: Name = "My computer"
    hacked_account: Optional[Name] = None  # None means the device was hacked
    ran_suspicious_program: bool = False
    files_locked: bool = False
    accounts: Annotated[list[Account], Field(min_length=1, max_length=40)]
    evidence: EvidenceList = []

    @model_validator(mode="after")
    def names_match(self):
        names = [a.name for a in self.accounts]
        if len(set(names)) != len(names):
            raise ValueError("Give each account a different name")
        mentioned = [self.hacked_account] + [x for a in self.accounts
                                             for x in (a.resets_through, a.same_password_as)]
        missing = {m for m in mentioned if m} - set(names)
        if missing:
            raise ValueError(f"Not in your account list: {', '.join(sorted(missing))}")
        unique_ids(self.evidence)
        return self


class Rescan(BaseModel):
    model_config = ConfigDict(extra="forbid")
    outcome: Optional[Literal["clean", "threat_remains"]] = None
    evidence: Optional[EvidenceList] = None

    @model_validator(mode="after")
    def one_answer(self):
        if (self.outcome is None) == (self.evidence is None):
            raise ValueError("Send either an outcome or new evidence")
        unique_ids(self.evidence or [])
        return self
