from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class Problem(Exception):
    def __init__(self, status: int, code: str, detail: str):
        self.status = status
        self.code = code
        self.detail = detail


def install_problem_handlers(app: FastAPI) -> None:
    @app.exception_handler(Problem)
    async def application_problem(request: Request, error: Problem):
        headers = {"WWW-Authenticate": "Bearer"} if error.status == 401 else {}
        return JSONResponse(
            {"type": "about:blank", "title": error.code.replace("_", " ").capitalize(),
             "status": error.status, "code": error.code, "detail": error.detail,
             "request_id": request.state.request_id},
            status_code=error.status, media_type="application/problem+json", headers=headers,
        )

    @app.exception_handler(RequestValidationError)
    async def validation_problem(request: Request, error: RequestValidationError):
        return JSONResponse(
            {"type": "about:blank", "title": "Invalid request", "status": 422,
             "code": "invalid_request", "detail": "Check the highlighted fields.",
             "request_id": request.state.request_id,
             "errors": [{"field": ".".join(map(str, issue["loc"])), "message": issue["msg"]}
                        for issue in error.errors()]},
            status_code=422, media_type="application/problem+json",
        )
