import os
import uvicorn
from dotenv import load_dotenv

# Load environment variables from .env (and root .env if running from backend/)
load_dotenv()
load_dotenv(os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env"))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from api.routes import router as api_router
from core.database import engine, Base, SessionLocal
from models.orm import Organization, Role, User, UserRole
from core.security import get_app_secret, hash_password

APP_ENV = os.getenv("APP_ENV", "development").strip().lower()

# Validate security configuration early on startup
get_app_secret()

# Create database tables when running without explicit external migration step
Base.metadata.create_all(bind=engine)


def seed_local_demo():
    db = SessionLocal()
    try:
        organization = db.query(Organization).first()
        if not organization:
            organization = Organization(name="Local PharmaComply Organization")
            db.add(organization)
            db.flush()

        role_names = [
            "Administrator",
            "Complaint Coordinator",
            "Quality Assurance",
            "Investigator",
            "Read-only Auditor",
        ]
        roles = {}
        for name in role_names:
            role = db.query(Role).filter(Role.name == name).first()
            if not role:
                role = Role(name=name)
                db.add(role)
                db.flush()
            roles[name] = role

        default_seed = "false" if APP_ENV == "production" else "true"
        should_seed_admin = os.getenv("SEED_DEMO_ADMIN", default_seed).strip().lower() in {"1", "true", "yes"}
        if should_seed_admin:
            admin_email = os.getenv("DEMO_ADMIN_EMAIL", "admin@pharmacomply.local").strip().lower()
            admin_password = os.getenv("DEMO_ADMIN_PASSWORD", "ChangeMe123!")
            admin = db.query(User).filter(User.email == admin_email).first()
            if not admin:
                admin = User(
                    organization_id=organization.id,
                    email=admin_email,
                    full_name="Local Administrator",
                    password_hash=hash_password(admin_password),
                )
                db.add(admin)
                db.flush()
                db.add(UserRole(user_id=admin.id, role_id=roles["Administrator"].id))
        db.commit()
    finally:
        db.close()


seed_local_demo()

app = FastAPI(title="PharmaComply AI API", version="1.0.0")

raw_origins = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000",
)
allowed_origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix="/api")


@app.get("/")
def read_root():
    return {"message": "AI Complaint Management API is running"}


@app.get("/health")
@app.get("/api/health")
def health_check():
    return {"status": "ok", "environment": APP_ENV}


if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=int(os.getenv("PORT", "8000")),
        reload=(APP_ENV == "development"),
    )
