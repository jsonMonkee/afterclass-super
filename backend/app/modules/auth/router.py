from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from app.core.config import get_settings
from app.core.rate_limit import client_ip, login_limiter
from app.core.security import session_from_request
from app.modules.auth.schemas import LoginRequest
from app.modules.auth.service import AccountPausedError, authenticate

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login")
def login(payload: LoginRequest, request: Request) -> JSONResponse:
    login_limiter.check(f"login:{client_ip(request)}")
    try:
        result = authenticate(payload.username, payload.password)
    except AccountPausedError as exc:
        return JSONResponse({"success": False, "error": str(exc)}, status_code=403)
    if not result:
        return JSONResponse(
            {"success": False, "error": "Invalid credentials. Check your username or password."},
            status_code=401,
        )
    user, token = result
    public_user = {key: value for key, value in user.items() if key != "sessionVersion"}
    response = JSONResponse({"success": True, "message": f"Welcome back, {user['name']}!", "user": public_user})
    response.set_cookie(
        "afterclass_session", token, httponly=True,
        secure=get_settings().app_env.lower() == "production",
        samesite="lax", path="/", max_age=24 * 60 * 60,
    )
    return response


@router.get("/session")
def session(request: Request) -> dict:
    user = session_from_request(request)
    return {"authenticated": bool(user), "user": user}


@router.post("/logout")
def logout() -> JSONResponse:
    response = JSONResponse({"success": True, "message": "Signed out successfully."})
    response.delete_cookie("afterclass_session", path="/", httponly=True, samesite="lax")
    return response


@router.delete("/session")
@router.delete("/logout")
def delete_session() -> JSONResponse:
    return logout()
