from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session
from core.database import get_db
from models.schemas import ComplaintCreate, ComplaintResponse, ChatRequest
from models.orm import Complaint
from pydantic import BaseModel
from typing import Optional, List
import hashlib
import imaplib
import email
import os
import re
import uuid
from datetime import datetime, timedelta, timezone
from email import policy
from email.parser import BytesParser
from core.security import (
    create_session_token,
    decrypt_secret,
    encrypt_secret,
    get_current_user,
    hash_password,
    hash_token,
    require_role,
    verify_password,
)
from models.orm import (
    AuditEvent,
    EmailAccount,
    EmailAttachment,
    IncomingMessage,
    Organization,
    Role,
    User,
    UserRole,
)

import fitz  # PyMuPDF
import docx  # python-docx
import io

router = APIRouter()

MODEL_NAME = "llama-3.3-70b-versatile"
MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB


# ─────────────────────────────────────────────
#  Pydantic request schemas for bonus features
# ─────────────────────────────────────────────

class ComplaintDataRequest(BaseModel):
    complaint_data: dict

class DuplicateCheckRequest(BaseModel):
    complaint_data: dict
    existing_complaints: Optional[List[dict]] = []

class CAPARequest(BaseModel):
    complaint_data: dict
    root_cause_result: Optional[dict] = None


# ─────────────────────────────────────────────
#  Helpers
# ─────────────────────────────────────────────

def _extract_text_from_pdf(content: bytes) -> str:
    """Extract all text from a PDF file using PyMuPDF."""
    text_parts = []
    with fitz.open(stream=content, filetype="pdf") as doc:
        for page in doc:
            text_parts.append(page.get_text())
    return "\n".join(text_parts)


def _extract_text_from_docx(content: bytes) -> str:
    """Extract all paragraph text from a DOCX file using python-docx."""
    doc = docx.Document(io.BytesIO(content))
    return "\n".join(paragraph.text for paragraph in doc.paragraphs if paragraph.text.strip())


class LoginRequest(BaseModel):
    email: str
    password: str


class EmailAccountCreate(BaseModel):
    name: str
    mailbox_address: str
    imap_host: str
    imap_port: int = 993
    username: str
    password: str
    use_ssl: bool = True
    sync_enabled: bool = False
    poll_interval_seconds: int = 120


def _audit(db: Session, user: User | None, action: str, entity_type: str, entity_id: str | None, details: str | None = None):
    if not user:
        return
    db.add(AuditEvent(
        organization_id=user.organization_id,
        actor_id=user.id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        details=details,
    ))


@router.post("/auth/login")
def login(request: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == request.email.lower(), User.is_active.is_(True)).first()
    if not user or not verify_password(request.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    token = create_session_token()
    user.session_token_hash = hash_token(token)
    user.session_expires_at = datetime.now(timezone.utc) + timedelta(hours=12)
    _audit(db, user, "login", "User", user.id)
    db.commit()
    roles = [role.name for role in db.query(Role).join(UserRole, Role.id == UserRole.role_id).filter(UserRole.user_id == user.id).all()]
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {"id": user.id, "email": user.email, "full_name": user.full_name, "roles": roles},
    }


@router.post("/auth/logout")
def logout(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    user.session_token_hash = None
    user.session_expires_at = None
    _audit(db, user, "logout", "User", user.id)
    db.commit()
    return {"message": "Logged out"}


@router.get("/auth/me")
def get_me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    roles = [role.name for role in db.query(Role).join(UserRole, Role.id == UserRole.role_id).filter(UserRole.user_id == user.id).all()]
    return {"id": user.id, "email": user.email, "full_name": user.full_name, "roles": roles}


@router.get("/email-accounts")
def list_email_accounts(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    accounts = db.query(EmailAccount).filter(EmailAccount.organization_id == user.organization_id).all()
    return [{
        "id": a.id,
        "name": a.name,
        "mailbox_address": a.mailbox_address,
        "imap_host": a.imap_host,
        "imap_port": a.imap_port,
        "use_ssl": a.use_ssl,
        "sync_enabled": a.sync_enabled,
        "poll_interval_seconds": a.poll_interval_seconds,
        "last_sync_at": a.last_sync_at,
        "last_sync_status": a.last_sync_status,
        "last_sync_error": a.last_sync_error,
    } for a in accounts]


@router.post("/email-accounts")
def create_email_account(
    request: EmailAccountCreate,
    user: User = Depends(require_role("Administrator")),
    db: Session = Depends(get_db),
):
    account = EmailAccount(
        organization_id=user.organization_id,
        name=request.name,
        mailbox_address=request.mailbox_address,
        imap_host=request.imap_host,
        imap_port=request.imap_port,
        username=request.username,
        credential_encrypted=encrypt_secret(request.password),
        use_ssl=request.use_ssl,
        sync_enabled=request.sync_enabled,
        poll_interval_seconds=max(30, request.poll_interval_seconds),
    )
    db.add(account)
    db.flush()
    _audit(db, user, "email_account_create", "EmailAccount", account.id)
    db.commit()
    db.refresh(account)
    return {"id": account.id, "name": account.name, "mailbox_address": account.mailbox_address}


def _open_imap(account: EmailAccount):
    connection = imaplib.IMAP4_SSL(account.imap_host, account.imap_port) if account.use_ssl else imaplib.IMAP4(account.imap_host, account.imap_port)
    connection.login(account.username, decrypt_secret(account.credential_encrypted))
    connection.select("INBOX")
    return connection


@router.post("/email-accounts/{account_id}/test")
def test_email_account(
    account_id: str,
    user: User = Depends(require_role("Administrator")),
    db: Session = Depends(get_db),
):
    account = db.query(EmailAccount).filter(
        EmailAccount.id == account_id,
        EmailAccount.organization_id == user.organization_id,
    ).first()
    if not account:
        raise HTTPException(status_code=404, detail="Email account not found")
    try:
        connection = _open_imap(account)
        connection.logout()
        account.last_sync_status = "Connection successful"
        account.last_sync_error = None
        db.commit()
        return {"status": "ok", "message": "IMAP connection successful"}
    except Exception as exc:
        account.last_sync_status = "Failed"
        account.last_sync_error = str(exc)
        db.commit()
        raise HTTPException(status_code=502, detail="Unable to connect to IMAP mailbox")


def _safe_filename(filename: str) -> str:
    filename = re.sub(r"[^A-Za-z0-9._-]", "_", os.path.basename(filename or "attachment"))
    return filename[:255]


@router.post("/email-accounts/{account_id}/sync")
def sync_email_account(
    account_id: str,
    user: User = Depends(require_role("Complaint Coordinator", "Administrator")),
    db: Session = Depends(get_db),
):
    account = db.query(EmailAccount).filter(
        EmailAccount.id == account_id,
        EmailAccount.organization_id == user.organization_id,
    ).first()
    if not account:
        raise HTTPException(status_code=404, detail="Email account not found")

    stored_count = 0
    try:
        connection = _open_imap(account)
        typ, data = connection.uid("search", None, "ALL")
        if typ != "OK":
            raise RuntimeError("Could not search mailbox")
        uids = data[0].split()[-50:]

        for uid in uids:
            typ, fetched = connection.uid("fetch", uid, "(RFC822)")
            if typ != "OK" or not fetched:
                continue
            raw_message = None
            for item in fetched:
                if isinstance(item, tuple):
                    raw_message = item[1]
                    break
            if not raw_message:
                continue

            parsed = BytesParser(policy=policy.default).parsebytes(raw_message)
            message_id = str(parsed.get("Message-ID", "")).strip() or None
            provider_id = f"{account.id}:{uid.decode()}"
            existing = db.query(IncomingMessage).filter(
                IncomingMessage.organization_id == user.organization_id,
                ((IncomingMessage.provider_message_id == provider_id) | (IncomingMessage.message_id == message_id if message_id else False)),
            ).first()
            if existing:
                continue

            thread_subject = re.sub(r"^(re|fw|fwd):\s*", "", str(parsed.get("Subject", "")), flags=re.I).strip()
            thread = db.query(EmailThread).filter(
                EmailThread.organization_id == user.organization_id,
                EmailThread.subject == thread_subject,
            ).first()
            if not thread:
                thread = EmailThread(organization_id=user.organization_id, subject=thread_subject)
                db.add(thread)
                db.flush()

            body_text = ""
            body_html = ""
            attachments = []
            if parsed.is_multipart():
                for part in parsed.walk():
                    content_disposition = part.get_content_disposition()
                    if content_disposition == "attachment" or part.get_filename():
                        attachments.append((part, part.get_filename() or "attachment"))
                        continue
                    if part.get_content_type() == "text/plain" and not body_text:
                        body_text = part.get_content()
                    elif part.get_content_type() == "text/html" and not body_html:
                        body_html = part.get_content()
            else:
                if parsed.get_content_type() == "text/html":
                    body_html = parsed.get_content()
                else:
                    body_text = parsed.get_content()

            try:
                received_at = datetime(*parsed.date.timetuple()[:6], tzinfo=timezone.utc)
            except Exception:
                received_at = datetime.now(timezone.utc)

            incoming = IncomingMessage(
                organization_id=user.organization_id,
                email_account_id=account.id,
                thread_id=thread.id,
                provider_message_id=provider_id,
                message_id=message_id,
                sender=str(parsed.get("From", "")),
                recipient=str(parsed.get("To", "")),
                cc=str(parsed.get("Cc", "")),
                subject=str(parsed.get("Subject", "")),
                body_text=body_text,
                body_html=body_html,
                received_at=received_at,
                processing_status="Received",
                review_status="Awaiting Human Review",
            )
            db.add(incoming)
            db.flush()

            storage_dir = os.path.join("storage", "emails", incoming.id)
            os.makedirs(storage_dir, exist_ok=True)
            with open(os.path.join(storage_dir, "source.eml"), "wb") as source_file:
                source_file.write(raw_message)

            for part, filename in attachments:
                content = part.get_payload(decode=True) or b""
                safe_filename = _safe_filename(filename)
                storage_path = os.path.join(storage_dir, safe_filename)
                with open(storage_path, "wb") as attachment_file:
                    attachment_file.write(content)
                db.add(EmailAttachment(
                    organization_id=user.organization_id,
                    message_id=incoming.id,
                    filename=safe_filename,
                    mime_type=part.get_content_type(),
                    size_bytes=len(content),
                    storage_path=storage_path,
                    sha256=hashlib.sha256(content).hexdigest(),
                    parse_status="Stored",
                ))
            stored_count += 1

        connection.logout()
        account.last_sync_at = datetime.now(timezone.utc)
        account.last_sync_status = "Succeeded"
        account.last_sync_error = None
        _audit(db, user, "email_sync", "EmailAccount", account.id, f"Stored {stored_count} new messages")
        db.commit()
        return {"status": "ok", "stored": stored_count}
    except Exception as exc:
        account.last_sync_status = "Failed"
        account.last_sync_error = str(exc)
        db.commit()
        raise HTTPException(status_code=502, detail="Email synchronization failed")


@router.get("/inbox/messages")
def list_inbox(
    status: str | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(IncomingMessage).filter(IncomingMessage.organization_id == user.organization_id)
    if status:
        query = query.filter(IncomingMessage.processing_status == status)
    messages = query.order_by(IncomingMessage.received_at.desc(), IncomingMessage.created_at.desc()).limit(200).all()
    return [{
        "id": m.id,
        "sender": m.sender,
        "recipient": m.recipient,
        "subject": m.subject,
        "received_at": m.received_at,
        "processing_status": m.processing_status,
        "review_status": m.review_status,
        "ai_intent": m.ai_intent,
        "ai_category": m.ai_category,
        "potential_safety_flag": m.potential_safety_flag,
        "linked_case_id": m.linked_case_id,
        "attachment_count": db.query(EmailAttachment).filter(EmailAttachment.message_id == m.id).count(),
    } for m in messages]


@router.get("/inbox/messages/{message_id}")
def get_inbox_message(
    message_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    message = db.query(IncomingMessage).filter(
        IncomingMessage.id == message_id,
        IncomingMessage.organization_id == user.organization_id,
    ).first()
    if not message:
        raise HTTPException(status_code=404, detail="Inbox message not found")
    attachments = db.query(EmailAttachment).filter(EmailAttachment.message_id == message.id).all()
    return {
        "id": message.id,
        "sender": message.sender,
        "recipient": message.recipient,
        "cc": message.cc,
        "subject": message.subject,
        "body_text": message.body_text,
        "body_html": message.body_html,
        "received_at": message.received_at,
        "message_id": message.message_id,
        "provider_message_id": message.provider_message_id,
        "processing_status": message.processing_status,
        "review_status": message.review_status,
        "ai_intent": message.ai_intent,
        "ai_category": message.ai_category,
        "potential_safety_flag": message.potential_safety_flag,
        "linked_case_id": message.linked_case_id,
        "processing_error": message.processing_error,
        "attachments": [{
            "id": a.id,
            "filename": a.filename,
            "mime_type": a.mime_type,
            "size_bytes": a.size_bytes,
            "parse_status": a.parse_status,
        } for a in attachments],
    }


class InboxActionRequest(BaseModel):
    reason: str | None = None


@router.post("/inbox/messages/{message_id}/mark-non-complaint")
def mark_non_complaint(
    message_id: str,
    request: InboxActionRequest,
    user: User = Depends(require_role("Complaint Coordinator", "Administrator")),
    db: Session = Depends(get_db),
):
    message = db.query(IncomingMessage).filter(
        IncomingMessage.id == message_id,
        IncomingMessage.organization_id == user.organization_id,
    ).first()
    if not message:
        raise HTTPException(status_code=404, detail="Inbox message not found")
    message.processing_status = "Non-Complaint"
    message.review_status = "Reviewed"
    _audit(db, user, "mark_non_complaint", "IncomingMessage", message.id, request.reason)
    db.commit()
    return {"status": "ok", "processing_status": message.processing_status}


@router.post("/inbox/messages/{message_id}/link-case")
def link_message_to_case(
    message_id: str,
    request: InboxActionRequest,
    user: User = Depends(require_role("Complaint Coordinator", "Administrator")),
    db: Session = Depends(get_db),
):
    if not request.reason:
        raise HTTPException(status_code=400, detail="case_id is required in reason")
    message = db.query(IncomingMessage).filter(
        IncomingMessage.id == message_id,
        IncomingMessage.organization_id == user.organization_id,
    ).first()
    if not message:
        raise HTTPException(status_code=404, detail="Inbox message not found")
    message.processing_status = "Linked to Case"
    message.review_status = "Reviewed"
    message.linked_case_id = request.reason
    _audit(db, user, "link_case", "IncomingMessage", message.id, request.reason)
    db.commit()
    return {"status": "ok", "linked_case_id": message.linked_case_id}


# ─────────────────────────────────────────────
#  Core routes (existing)
# ─────────────────────────────────────────────

@router.post("/extract")
async def extract_complaint(
    file: UploadFile = File(None),
    text: str = Form(None),
    user: User = Depends(get_current_user),
):
    """
    Extracts complaint details from an uploaded file (PDF, DOCX, TXT, EML)
    or raw pasted text.
    Returns extracted field values plus a list of fields that could not be found.
    """
    if not file and not text:
        raise HTTPException(status_code=400, detail="Must provide either a file or text.")

    document_text = text or ""

    if file:
        content = await file.read()

        # Enforce 10 MB file size limit
        if len(content) > MAX_FILE_SIZE_BYTES:
            raise HTTPException(
                status_code=413,
                detail=f"File too large. Maximum allowed size is 10 MB, received {len(content) / (1024*1024):.1f} MB."
            )

        filename = (file.filename or "").lower()

        if filename.endswith(".pdf"):
            try:
                document_text += _extract_text_from_pdf(content)
            except Exception as e:
                raise HTTPException(status_code=422, detail=f"Failed to parse PDF: {str(e)}")

        elif filename.endswith(".docx"):
            try:
                document_text += _extract_text_from_docx(content)
            except Exception as e:
                raise HTTPException(status_code=422, detail=f"Failed to parse DOCX: {str(e)}")

        else:
            # Plain text / EML / TXT
            try:
                document_text += content.decode("utf-8")
            except UnicodeDecodeError:
                try:
                    document_text += content.decode("latin-1")
                except Exception:
                    raise HTTPException(
                        status_code=400,
                        detail="Could not decode the uploaded file. Please upload a PDF, DOCX, TXT, or EML file."
                    )

    if not document_text.strip():
        raise HTTPException(status_code=400, detail="The provided document contains no readable text.")

    # Initialize graph state
    initial_state = {
        "document_text": document_text,
        "extracted_data": None,
        "missing_fields": [],
        "is_complete": False,
        "completeness_result": None,
        "root_cause_result": None,
        "duplicate_result": None,
        "capa_result": None,
        "summary_result": None,
        "risk_result": None,
    }

    # Run LangGraph workflow: extract → assess → END
    try:
        from agent.graph import app as agent_app
        final_state = agent_app.invoke(initial_state)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI Processing Error: {str(e)}")

    extracted_data = final_state.get("extracted_data")
    if not extracted_data:
        raise HTTPException(status_code=500, detail="Failed to extract data from the document.")

    return {
        "extracted": extracted_data,
        "missingFields": final_state.get("missing_fields", []),
    }


@router.post("/chat")
async def chat_with_assistant(
    request: ChatRequest,
    user: User = Depends(get_current_user),
):
    """
    Handles follow-up chat messages about the complaint.
    Always returns JSON: { "response": str, "updates": dict }
    where 'updates' is a (possibly empty) dict of form field changes.
    """
    VALID_FIELDS = {
        "complaintSource", "customerName", "productName", "productStrength",
        "batchNumber", "manufacturingDate", "expiryDate", "quantityAffected",
        "complaintType", "complaintDate", "description", "severity", "priority",
    }

    # Build the system prompt with current form state awareness
    form_summary = ""
    if request.formState:
        lines = "\n".join(
            f"  - {k}: {v}" for k, v in request.formState.items() if v
        )
        form_summary = f"\n\nCurrent complaint form state:\n{lines}"

    system_prompt = f"""You are an AI assistant helping a user manage a pharmaceutical quality complaint.
Be concise and professional.{form_summary}

IMPORTANT — you MUST respond ONLY with a valid JSON object in this exact format, no markdown, no extra text:
{{
  "response": "<your conversational reply to the user>",
  "updates": {{}}
}}

If the user asks you to change, set, update, or correct any form field, include those changes in "updates".
Valid field names are: complaintSource, customerName, productName, productStrength, batchNumber,
manufacturingDate, expiryDate, quantityAffected, complaintType, complaintDate, description, severity, priority.
If no field changes are needed, keep "updates" as an empty object {{}}.

Example — user says "set the batch number to ABC-999":
{{"response": "Done! I've updated the batch number to ABC-999.", "updates": {{"batchNumber": "ABC-999"}}}}"""

    messages = [SystemMessage(content=system_prompt)]

    for msg in request.history:
        if msg.sender == "user":
            messages.append(HumanMessage(content=msg.text))
        else:
            messages.append(AIMessage(content=msg.text))

    messages.append(HumanMessage(content=request.message))

    try:
        from langchain_groq import ChatGroq
        from langchain_core.messages import HumanMessage, AIMessage, SystemMessage
        llm = ChatGroq(model=MODEL_NAME, temperature=0.2)
        raw = llm.invoke(messages)
        content = raw.content.strip()

        # Extract JSON robustly — handles cases where LLM wraps output in markdown
        import re, json
        json_match = re.search(r'\{.*\}', content, re.DOTALL)
        if json_match:
            parsed = json.loads(json_match.group())
            response_text = parsed.get("response", content)
            raw_updates = parsed.get("updates", {})
            # Only pass through recognised field names
            updates = {k: v for k, v in raw_updates.items() if k in VALID_FIELDS and v}
        else:
            response_text = content
            updates = {}

        return {"response": response_text, "updates": updates}

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/complaints", response_model=ComplaintResponse)
def create_complaint(
    complaint: ComplaintCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Saves a reviewed complaint to the database.
    """
    db_complaint = Complaint(**complaint.model_dump())
    db.add(db_complaint)
    db.flush()
    _audit(db, user, "create_complaint", "Complaint", str(db_complaint.id))
    db.commit()
    db.refresh(db_complaint)
    return db_complaint


@router.get("/complaints", response_model=List[ComplaintResponse])
def get_complaints(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Returns all saved complaints from the database.
    Used by the duplicate detection feature.
    """
    return db.query(Complaint).order_by(Complaint.id.desc()).all()


# ─────────────────────────────────────────────
#  Bonus Feature Routes
# ─────────────────────────────────────────────

@router.post("/ai/completeness-check")
async def completeness_check(
    request: ComplaintDataRequest,
    user: User = Depends(get_current_user),
):
    """
    Bonus: Checks complaint form completeness.
    Returns per-field status and an overall score (0-100).
    """
    state = {
        "document_text": "",
        "extracted_data": request.complaint_data,
        "missing_fields": [],
        "is_complete": True,
        "completeness_result": None,
        "root_cause_result": None,
        "duplicate_result": None,
        "capa_result": None,
        "summary_result": None,
        "risk_result": None,
    }
    try:
        from agent.nodes import check_completeness
        result_state = check_completeness(state)
        return result_state["completeness_result"]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Completeness check failed: {str(e)}")


@router.post("/ai/root-cause")
async def root_cause_analysis(
    request: ComplaintDataRequest,
    user: User = Depends(get_current_user),
):
    """
    Bonus: Recommends probable root causes for the complaint.
    """
    state = {
        "document_text": "",
        "extracted_data": request.complaint_data,
        "missing_fields": [],
        "is_complete": True,
        "completeness_result": None,
        "root_cause_result": None,
        "duplicate_result": None,
        "capa_result": None,
        "summary_result": None,
        "risk_result": None,
    }
    try:
        from agent.nodes import recommend_root_cause
        result_state = recommend_root_cause(state)
        return result_state["root_cause_result"]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Root cause analysis failed: {str(e)}")


@router.post("/ai/duplicate-check")
async def duplicate_check(
    request: DuplicateCheckRequest,
    user: User = Depends(get_current_user),
):
    """
    Bonus: Checks if the current complaint is a duplicate of an existing one.
    """
    state = {
        "document_text": "",
        "extracted_data": request.complaint_data,
        "missing_fields": [],
        "is_complete": True,
        "existing_complaints": request.existing_complaints or [],
        "completeness_result": None,
        "root_cause_result": None,
        "duplicate_result": None,
        "capa_result": None,
        "summary_result": None,
        "risk_result": None,
    }
    try:
        from agent.nodes import detect_duplicate
        result_state = detect_duplicate(state)
        return result_state["duplicate_result"]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Duplicate check failed: {str(e)}")


@router.post("/ai/capa")
async def capa_recommendation(
    request: CAPARequest,
    user: User = Depends(get_current_user),
):
    """
    Bonus: Generates CAPA (Corrective and Preventive Action) recommendations.
    """
    state = {
        "document_text": "",
        "extracted_data": request.complaint_data,
        "missing_fields": [],
        "is_complete": True,
        "root_cause_result": request.root_cause_result,
        "completeness_result": None,
        "duplicate_result": None,
        "capa_result": None,
        "summary_result": None,
        "risk_result": None,
    }
    try:
        from agent.nodes import recommend_capa
        result_state = recommend_capa(state)
        return result_state["capa_result"]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"CAPA recommendation failed: {str(e)}")


@router.post("/ai/summarize")
async def summarize(
    request: ComplaintDataRequest,
    user: User = Depends(get_current_user),
):
    """
    Bonus: Generates a professional QMS-style complaint summary.
    """
    state = {
        "document_text": "",
        "extracted_data": request.complaint_data,
        "missing_fields": [],
        "is_complete": True,
        "completeness_result": None,
        "root_cause_result": None,
        "duplicate_result": None,
        "capa_result": None,
        "summary_result": None,
        "risk_result": None,
    }
    try:
        from agent.nodes import summarize_complaint
        result_state = summarize_complaint(state)
        return {"summary": result_state["summary_result"]}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Summary generation failed: {str(e)}")


@router.post("/ai/risk-classify")
async def risk_classify(
    request: ComplaintDataRequest,
    user: User = Depends(get_current_user),
):
    """
    Bonus: Performs detailed AI risk classification with multi-dimensional scoring.
    """
    state = {
        "document_text": "",
        "extracted_data": request.complaint_data,
        "missing_fields": [],
        "is_complete": True,
        "completeness_result": None,
        "root_cause_result": None,
        "duplicate_result": None,
        "capa_result": None,
        "summary_result": None,
        "risk_result": None,
    }
    try:
        from agent.nodes import classify_risk
        result_state = classify_risk(state)
        return result_state["risk_result"]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Risk classification failed: {str(e)}")
