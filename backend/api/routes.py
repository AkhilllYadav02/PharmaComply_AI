from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session
from core.database import get_db
from models.schemas import ComplaintCreate, ComplaintResponse, ChatRequest
from models.orm import Complaint
from agent.graph import app as agent_app
from agent.nodes import (
    check_completeness,
    recommend_root_cause,
    detect_duplicate,
    recommend_capa,
    summarize_complaint,
    classify_risk,
)
from langchain_groq import ChatGroq
from langchain_core.messages import HumanMessage, AIMessage, SystemMessage
from pydantic import BaseModel
from typing import Optional, List

import fitz  # PyMuPDF
import docx  # python-docx
import io

router = APIRouter()

MODEL_NAME = "llama-3.3-70b-versatile"
MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB

llm = ChatGroq(model=MODEL_NAME, temperature=0.2)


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


# ─────────────────────────────────────────────
#  Core routes (existing)
# ─────────────────────────────────────────────

@router.post("/extract")
async def extract_complaint(file: UploadFile = File(None), text: str = Form(None)):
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
async def chat_with_assistant(request: ChatRequest):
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
def create_complaint(complaint: ComplaintCreate, db: Session = Depends(get_db)):
    """
    Saves a reviewed complaint to the database.
    """
    db_complaint = Complaint(**complaint.model_dump())
    db.add(db_complaint)
    db.commit()
    db.refresh(db_complaint)
    return db_complaint


@router.get("/complaints", response_model=List[ComplaintResponse])
def get_complaints(db: Session = Depends(get_db)):
    """
    Returns all saved complaints from the database.
    Used by the duplicate detection feature.
    """
    return db.query(Complaint).order_by(Complaint.id.desc()).all()


# ─────────────────────────────────────────────
#  Bonus Feature Routes
# ─────────────────────────────────────────────

@router.post("/ai/completeness-check")
async def completeness_check(request: ComplaintDataRequest):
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
        result_state = check_completeness(state)
        return result_state["completeness_result"]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Completeness check failed: {str(e)}")


@router.post("/ai/root-cause")
async def root_cause_analysis(request: ComplaintDataRequest):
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
        result_state = recommend_root_cause(state)
        return result_state["root_cause_result"]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Root cause analysis failed: {str(e)}")


@router.post("/ai/duplicate-check")
async def duplicate_check(request: DuplicateCheckRequest):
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
        result_state = detect_duplicate(state)
        return result_state["duplicate_result"]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Duplicate check failed: {str(e)}")


@router.post("/ai/capa")
async def capa_recommendation(request: CAPARequest):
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
        result_state = recommend_capa(state)
        return result_state["capa_result"]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"CAPA recommendation failed: {str(e)}")


@router.post("/ai/summarize")
async def summarize(request: ComplaintDataRequest):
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
        result_state = summarize_complaint(state)
        return {"summary": result_state["summary_result"]}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Summary generation failed: {str(e)}")


@router.post("/ai/risk-classify")
async def risk_classify(request: ComplaintDataRequest):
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
        result_state = classify_risk(state)
        return result_state["risk_result"]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Risk classification failed: {str(e)}")
