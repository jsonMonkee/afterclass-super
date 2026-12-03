from dataclasses import dataclass
from time import sleep
from uuid import uuid4

import httpx

from app.core.config import Settings


@dataclass
class PublishResult:
    remote_id: str
    permalink: str | None = None


class ProviderError(RuntimeError):
    pass


def _response_json(response: httpx.Response) -> dict:
    try:
        payload = response.json()
        return payload if isinstance(payload, dict) else {}
    except ValueError:
        return {}


def _check(response: httpx.Response, platform: str) -> dict:
    if response.is_success:
        return _response_json(response)
    payload = _response_json(response)
    message = payload.get("message") or payload.get("error") or payload.get("error_description")
    if isinstance(message, dict):
        message = message.get("message") or message.get("userMessage")
    detail = f" ({str(message)[:180]})" if message else ""
    raise ProviderError(f"{platform} API returned HTTP {response.status_code}{detail}")


def _client() -> httpx.Client:
    return httpx.Client(timeout=httpx.Timeout(30.0, connect=10.0))


def _meta_token(settings: Settings, platform: str) -> str:
    token = settings.meta_access_token
    if platform == "threads":
        token = settings.threads_access_token or token
    else:
        token = settings.instagram_access_token or token
    if not token:
        raise ProviderError(f"{platform.title()} access token is not configured.")
    return token


def _publish_meta(settings: Settings, platform: str, user_id: str, payload: dict) -> PublishResult:
    token = _meta_token(settings, platform)
    graph_url = f"https://graph.facebook.com/{settings.meta_graph_version}"
    with _client() as client:
        created = client.post(
            f"{graph_url}/{user_id}/media" if platform == "instagram" else f"{graph_url}/{user_id}/threads",
            data={**payload, "access_token": token},
        )
        container_id = _check(created, platform).get("id")
        if not container_id:
            raise ProviderError(f"{platform.title()} did not return a media container.")

        status = "PENDING"
        for _ in range(8):
            if status in {"FINISHED", "PUBLISHED"}:
                break
            if status in {"ERROR", "EXPIRED", "FAILED"}:
                raise ProviderError(f"{platform.title()} rejected the media container ({status}).")
            sleep(2)
            checked = client.get(
                f"{graph_url}/{container_id}",
                params={"fields": "status,status_code,error_message", "access_token": token},
            )
            status_data = _check(checked, platform)
            status = status_data.get("status_code") or status_data.get("status") or "ERROR"
            if status == "ERROR" and status_data.get("error_message"):
                raise ProviderError(f"{platform.title()}: {str(status_data['error_message'])[:180]}")

        if status not in {"FINISHED", "PUBLISHED"}:
            raise ProviderError(f"{platform.title()} media processing timed out. Check the app before retrying.")

        published = client.post(
            f"{graph_url}/{user_id}/media_publish" if platform == "instagram" else f"{graph_url}/{user_id}/threads_publish",
            data={"creation_id": container_id, "access_token": token},
        )
        remote_id = _check(published, platform).get("id")
        if not remote_id:
            raise ProviderError(f"{platform.title()} did not return a published post ID.")

    base = "https://www.instagram.com/p/" if platform == "instagram" else "https://www.threads.net/t/"
    return PublishResult(str(remote_id), f"{base}{remote_id}")


def publish_x(settings: Settings, text: str) -> PublishResult:
    if not settings.x_access_token:
        raise ProviderError("X user access token is not configured.")
    with _client() as client:
        response = client.post(
            "https://api.x.com/2/tweets",
            headers={"Authorization": f"Bearer {settings.x_access_token}"},
            json={"text": text},
        )
        post_id = _check(response, "X").get("data", {}).get("id")
    if not post_id:
        raise ProviderError("X did not return a post ID.")
    return PublishResult(str(post_id), f"https://x.com/i/status/{post_id}")


def publish_threads(settings: Settings, text: str) -> PublishResult:
    if not settings.threads_user_id:
        raise ProviderError("Threads user ID is not configured.")
    return _publish_meta(settings, "threads", settings.threads_user_id, {
        "media_type": "TEXT",
        "text": text,
    })


def publish_linkedin(settings: Settings, text: str) -> PublishResult:
    if not settings.linkedin_author_urn:
        raise ProviderError("LinkedIn author URN is not configured.")
    with _client() as client:
        response = client.post(
            "https://api.linkedin.com/rest/posts",
            headers={
                "Authorization": f"Bearer {settings.linkedin_access_token}",
                "Content-Type": "application/json",
                "LinkedIn-Version": "202501",
                "X-Restli-Protocol-Version": "2.0.0",
            },
            json={
                "author": settings.linkedin_author_urn,
                "commentary": text,
                "visibility": "PUBLIC",
                "distribution": {
                    "feedDistribution": "MAIN_FEED",
                    "targetEntities": [],
                    "thirdPartyDistributionChannels": [],
                },
                "lifecycleState": "PUBLISHED",
                "isReshareDisabledByAuthor": False,
            },
        )
        remote_id = response.headers.get("x-restli-id")
        _check(response, "LinkedIn")
    if not remote_id:
        raise ProviderError("LinkedIn did not return a post URN.")
    return PublishResult(remote_id, f"https://www.linkedin.com/feed/update/{remote_id}")


def _reddit_token(settings: Settings) -> str:
    with _client() as client:
        response = client.post(
            "https://www.reddit.com/api/v1/access_token",
            auth=(settings.reddit_client_id or "", settings.reddit_client_secret or ""),
            data={
                "grant_type": "password",
                "username": settings.reddit_username,
                "password": settings.reddit_password,
            },
            headers={"User-Agent": settings.reddit_user_agent},
        )
        token = _check(response, "Reddit").get("access_token")
    if not token:
        raise ProviderError("Reddit did not return an access token.")
    return token


def publish_reddit(settings: Settings, text: str, title: str, subreddit: str) -> PublishResult:
    token = _reddit_token(settings)
    with _client() as client:
        response = client.post(
            "https://oauth.reddit.com/api/v1/submit",
            headers={"Authorization": f"Bearer {token}", "User-Agent": settings.reddit_user_agent},
            data={
                "api_type": "json",
                "kind": "self",
                "sr": subreddit,
                "title": title,
                "text": text,
                "sendreplies": True,
            },
        )
        payload = _check(response, "Reddit")
    errors = payload.get("json", {}).get("errors", [])
    if errors:
        raise ProviderError(f"Reddit rejected the post: {str(errors[0])[:180]}")
    post = payload.get("json", {}).get("data", {}).get("url")
    if not post:
        raise ProviderError("Reddit did not return a post URL.")
    remote_id = str(post).rstrip("/").split("/")[-1]
    return PublishResult(remote_id, post)


def publish_instagram(settings: Settings, caption: str, image_url: str) -> PublishResult:
    if not settings.instagram_user_id:
        raise ProviderError("Instagram user ID is not configured.")
    return _publish_meta(settings, "instagram", settings.instagram_user_id, {
        "image_url": image_url,
        "caption": caption,
    })


def demo_result(platform: str) -> PublishResult:
    remote_id = f"demo-{platform}-{uuid4().hex[:12]}"
    return PublishResult(remote_id)
