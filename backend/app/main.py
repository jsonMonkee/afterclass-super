import time

from fastapi import FastAPI, HTTPException, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import get_settings
from app.core.security import session_from_request
from app.modules.admin import router as admin_router
from app.modules.admin_accounts.router import router as admin_accounts_router
from app.modules.apikeys.router import router as apikeys_router
from app.modules.auth.router import router as auth_router
from app.modules.clubs.router import router as clubs_router
from app.modules.dhanda.router import router as dhanda_router
from app.modules.diagnostics.router import router as diagnostics_router
from app.modules.events.router import router as events_router
from app.modules.forms.router import router as forms_router
from app.modules.health.router import router as health_router
from app.modules.monitoring.router import router as monitoring_router
from app.modules.monitoring.service import record_activity, record_error
from app.modules.notices.router import router as notices_router
from app.modules.opportunities.router import router as opportunities_router
from app.modules.payments.router import router as payments_router
from app.modules.socials.router import router as socials_router
from app.modules.systemsettings.router import router as systemsettings_router
from app.modules.uploads.router import router as uploads_router

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    docs_url="/docs" if settings.app_env.lower() != "production" else None,
    redoc_url=None,
)


@app.exception_handler(HTTPException)
async def api_http_error(request: Request, exc: HTTPException) -> JSONResponse:
    message = exc.detail if isinstance(exc.detail, str) else "The request could not be completed."
    if exc.status_code >= 500:
        record_error(
            method=request.method,
            path=request.url.path,
            status_code=exc.status_code,
            error_type="HTTPException",
            message=message,
            user=session_from_request(request),
        )
    return JSONResponse(
        {"success": False, "error": message, "detail": exc.detail},
        status_code=exc.status_code,
        headers=exc.headers,
    )


@app.exception_handler(RequestValidationError)
async def api_validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
    return JSONResponse(
        {"success": False, "error": "Invalid request payload.", "detail": jsonable_encoder(exc.errors())},
        status_code=422,
    )


@app.middleware("http")
async def telemetry_middleware(request: Request, call_next):
    path = request.url.path
    if path in {"/health", "/docs", "/openapi.json"}:
        return await call_next(request)

    started = time.perf_counter()
    user = session_from_request(request)
    try:
        response = await call_next(request)
    except Exception as exc:
        duration_ms = int((time.perf_counter() - started) * 1000)
        record_error(
            method=request.method,
            path=path,
            status_code=500,
            error_type=type(exc).__name__,
            message=str(exc) or "Unhandled server exception",
            user=user,
        )
        raise

    duration_ms = int((time.perf_counter() - started) * 1000)
    if request.method in {"POST", "PATCH", "DELETE"} or (user and path.startswith("/api/v1/")):
        record_activity(
            method=request.method,
            path=path,
            action=f"{request.method} {path}",
            status_code=response.status_code,
            duration_ms=duration_ms,
            user=user,
        )
    if response.status_code >= 500:
        record_error(
            method=request.method,
            path=path,
            status_code=response.status_code,
            error_type="ServerResponseError",
            message=f"Server returned {response.status_code} on {request.method} {path}",
            user=user,
        )
    return response


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Admin-Token", "X-Diagnostics-Token", "X-Webhook-Token"],
)
app.include_router(health_router)
app.include_router(auth_router, prefix=settings.api_prefix)
app.include_router(clubs_router, prefix=settings.api_prefix)
app.include_router(diagnostics_router, prefix=settings.api_prefix)
app.include_router(opportunities_router, prefix=settings.api_prefix)
app.include_router(dhanda_router, prefix=settings.api_prefix)
app.include_router(payments_router, prefix=settings.api_prefix)
app.include_router(uploads_router, prefix=settings.api_prefix)
app.include_router(socials_router, prefix=settings.api_prefix)
app.include_router(notices_router, prefix=settings.api_prefix)
app.include_router(forms_router, prefix=settings.api_prefix)
app.include_router(apikeys_router, prefix=settings.api_prefix)
app.include_router(systemsettings_router, prefix=settings.api_prefix)
app.include_router(events_router, prefix=settings.api_prefix)
app.include_router(admin_router, prefix=settings.api_prefix)
app.include_router(admin_accounts_router, prefix=settings.api_prefix)
app.include_router(monitoring_router, prefix=settings.api_prefix)
