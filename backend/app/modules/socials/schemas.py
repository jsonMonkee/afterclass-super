from typing import Literal

from pydantic import AnyHttpUrl, BaseModel, ConfigDict, Field, field_validator

BroadcastPlatform = Literal["twitter", "threads", "linkedin", "reddit"]


class SocialBroadcastRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    text: str = Field(min_length=1, max_length=3000)
    platforms: list[BroadcastPlatform] = Field(min_length=1, max_length=4)
    reddit_title: str | None = Field(default=None, max_length=300)
    subreddit: str | None = Field(default=None, max_length=100)
    client_request_id: str | None = Field(default=None, max_length=80)

    @field_validator("text")
    @classmethod
    def clean_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Write a post before publishing.")
        return value

    @field_validator("platforms")
    @classmethod
    def unique_platforms(cls, value: list[str]) -> list[str]:
        return list(dict.fromkeys(value))

    @field_validator("subreddit")
    @classmethod
    def clean_subreddit(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip().removeprefix("r/").strip("/")
        if not value or not value.replace("_", "").isalnum():
            raise ValueError("Enter a valid subreddit name, such as amityuniversity.")
        return value


class InstagramPublishRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    caption: str = Field(default="", max_length=2200)
    image_url: AnyHttpUrl
    client_request_id: str | None = Field(default=None, max_length=80)

    @field_validator("caption")
    @classmethod
    def clean_caption(cls, value: str) -> str:
        return value.strip()
