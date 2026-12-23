from fastapi import FastAPI
from fastapi import Response
from fastapi.middleware.cors import CORSMiddleware
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest

from app.api.routes import api_router
from app.core import request_service
from app.services import author_funnel
from app.core.config import settings

app = FastAPI(title="SVOD Surveys API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    # Keep local frontend development stable even when env list is missing/misconfigured.
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)


@app.middleware("http")
async def remember_calling_service(request, call_next):
    if "X-Support-Session" in request.headers:
        import re
        path=request.url.path
        read=request.method=="GET" and re.fullmatch(r"/admin/support-view/[^/]+", path)
        end=request.method=="POST" and re.fullmatch(r"/admin/support-sessions/[0-9a-f-]+/end",path)
        if not (read or end):
            return Response(status_code=403,headers={"Cache-Control":"no-store"})
    # Links in answers and emails lead to the front end the request came from
    request_service.set_service(request.headers.get(request_service.SERVICE_HEADER))
    state = author_funnel.start_request(request)
    context = author_funnel.browser.set(state)
    try:
        response = await call_next(request)
        author_funnel.apply_cookies(state, request, response)
    finally:
        author_funnel.browser.reset(context)
    if "X-Support-Session" in request.headers:
        response.headers["Cache-Control"]="private, no-store"
    return response


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/metrics", include_in_schema=False)
async def metrics() -> Response:
    return Response(content=generate_latest(), media_type=CONTENT_TYPE_LATEST)
