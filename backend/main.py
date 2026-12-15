import uvicorn
from dotenv import load_dotenv

# Load environment variables from .env
load_dotenv()

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from api.routes import router as api_router
from core.database import engine, Base, SessionLocal
from models.orm import Organization, Role, User, UserRole
from core.security import hash_password

# Create database tables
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

        admin_email = "admin@pharmacomply.local"
        admin = db.query(User).filter(User.email == admin_email).first()
        if not admin:
            admin = User(
                organization_id=organization.id,
                email=admin_email,
                full_name="Local Administrator",
                password_hash=hash_password("ChangeMe123!"),
            )
            db.add(admin)
            db.flush()
            db.add(UserRole(user_id=admin.id, role_id=roles["Administrator"].id))
        db.commit()
    finally:
        db.close()


seed_local_demo()

app = FastAPI(title="PharmaComply AI API", version="1.0.0")

# Configure CORS so the React frontend can talk to the backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix="/api")

@app.get("/")
def read_root():
    return {"message": "AI Complaint Management API is running"}

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)

