from typing import Any, Literal, Optional

from pydantic import BaseModel, Field


class OnboardingWebhookPayload(BaseModel):
    applicantType: Literal["club", "dhanda"]
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=254)
    phone: str = Field(default="", max_length=30)
    instagram: str = Field(default="", max_length=100)
    department: str = Field(default="", max_length=120)
    batch: str = Field(default="", max_length=60)
    clubOrBusinessName: str = Field(min_length=2, max_length=150)
    category: str = Field(default="", max_length=80)
    website: str = Field(default="", max_length=500)
    promotionInterest: str = Field(default="", max_length=200)
    notes: str = Field(default="", max_length=1000)
    rawPayload: dict[str, Any] = Field(default_factory=dict)


class ProvisionAccountRequest(BaseModel):
    username: str = Field(min_length=3, max_length=60)
    email: str = Field(min_length=5, max_length=254)
    fullName: str = Field(min_length=2, max_length=120)
    role: Literal["club_lead", "dhanda_vendor", "superadmin"]
    password: Optional[str] = Field(default=None, min_length=8, max_length=128)
    phone: str = Field(default="", max_length=30)
    instagram: str = Field(default="", max_length=100)
    department: str = Field(default="", max_length=120)
    batch: str = Field(default="", max_length=60)
    clubId: Optional[str] = Field(default=None, max_length=80)
    businessName: Optional[str] = Field(default=None, max_length=150)
    category: Optional[str] = Field(default=None, max_length=80)
    website: Optional[str] = Field(default=None, max_length=500)
    applicationId: Optional[str] = Field(default=None, max_length=80)
    provisionClerk: bool = False


class AccountStatusRequest(BaseModel):
    status: Literal["active", "paused"]


class PasswordResetRequest(BaseModel):
    password: Optional[str] = Field(default=None, min_length=8, max_length=128)
