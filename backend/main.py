from dotenv import load_dotenv

load_dotenv()

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import scan, stream, pr_review

app = FastAPI(title="PRISM Guardian AI", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(scan.router)
app.include_router(stream.router)
app.include_router(pr_review.router)


@app.get("/health")
async def health():
    return {"status": "ok", "service": "PRISM Guardian AI"}
