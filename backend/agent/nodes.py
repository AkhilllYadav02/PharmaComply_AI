import os
import json
import re
from langchain_groq import ChatGroq
from langchain_core.messages import HumanMessage, SystemMessage
from agent.state import GraphState
from models.schemas import ComplaintBase
from dotenv import load_dotenv

load_dotenv()

MODEL_NAME = "llama-3.3-70b-versatile"

# Primary LLM for structured extraction
llm = ChatGroq(model=MODEL_NAME, temperature=0)
structured_llm = llm.with_structured_output(ComplaintBase)

# Secondary LLM for risk assessment (plain text response)
risk_llm = ChatGroq(model=MODEL_NAME, temperature=0)

# LLM for bonus features (slightly higher temperature for richer responses)
bonus_llm = ChatGroq(model=MODEL_NAME, temperature=0.3)

# Valid enum values expected for severity and priority
VALID_SEVERITY = {"Critical", "High", "Medium", "Low"}
VALID_PRIORITY = {"Immediate", "High", "Normal", "Low"}

EMPTY_SENTINEL = "not provided"

REQUIRED_FIELDS = [
    "complaintSource", "customerName", "productName", "productStrength",
    "batchNumber", "manufacturingDate", "expiryDate", "quantityAffected",
    "complaintType", "complaintDate", "description", "severity", "priority",
]

FIELD_LABELS = {
    "complaintSource": "Complaint Source",
    "customerName": "Customer Name",
    "productName": "Product Name",
    "productStrength": "Product Strength",
    "batchNumber": "Batch/Lot Number",
    "manufacturingDate": "Manufacturing Date",
    "expiryDate": "Expiry Date",
    "quantityAffected": "Quantity Affected",
    "complaintType": "Complaint Type",
    "complaintDate": "Complaint Date",
    "description": "Description",
    "severity": "Severity",
    "priority": "Priority",
}


def _is_empty(value: str) -> bool:
    """Return True if the value is missing or a sentinel 'Not Provided' string."""
    return not value or value.strip().lower() == EMPTY_SENTINEL


def _parse_json_response(content: str) -> dict:
    """Robustly extract JSON from LLM response text."""
    json_match = re.search(r'\{.*\}', content, re.DOTALL)
    if json_match:
        return json.loads(json_match.group())
    raise ValueError("No JSON found in LLM response")


# ─────────────────────────────────────────────
#  Core nodes (existing)
# ─────────────────────────────────────────────

def extract_information(state: GraphState) -> GraphState:
    """
    Extracts structured complaint data from raw document text using an LLM.
    After extraction, populates missing_fields with any fields that could
    not be determined from the document.
    """
    document_text = state["document_text"]

    prompt = f"""You are an expert AI assistant for a pharmaceutical Quality Management System (QMS).
Your task is to extract customer complaint details from the provided document text.
If a field is not explicitly mentioned or cannot be inferred, output exactly "Not Provided".

For the 'severity' field, choose ONE of: Critical, High, Medium, Low
For the 'priority' field, choose ONE of: Immediate, High, Normal, Low

Document Text:
{document_text}
"""

    try:
        extracted: ComplaintBase = structured_llm.invoke(prompt)
        state["extracted_data"] = extracted.model_dump()
    except Exception as e:
        print(f"Extraction error: {e}")
        state["extracted_data"] = None
        state["missing_fields"] = list(ComplaintBase.model_fields.keys())
        return state

    # Identify fields that were not found in the document
    missing = [
        field
        for field, value in state["extracted_data"].items()
        if _is_empty(str(value))
    ]
    state["missing_fields"] = missing

    return state


def assess_risk(state: GraphState) -> GraphState:
    """
    Validates and normalises the severity and priority fields extracted by the
    LLM. If either value is not a recognised enum, a second LLM call is made to
    re-derive a valid classification based on the complaint description.
    """
    extracted = state.get("extracted_data")
    if not extracted:
        state["is_complete"] = True
        return state

    severity = extracted.get("severity", "").strip()
    priority = extracted.get("priority", "").strip()
    description = extracted.get("description", "")

    needs_reassessment = (
        severity not in VALID_SEVERITY or priority not in VALID_PRIORITY
    )

    if needs_reassessment:
        prompt = f"""You are a pharmaceutical QMS risk analyst.
Based on the following complaint description, classify the risk:

Description: {description}

Respond with ONLY a JSON object in this exact format (no markdown, no extra text):
{{"severity": "<Critical|High|Medium|Low>", "priority": "<Immediate|High|Normal|Low>"}}
"""
        try:
            messages = [
                SystemMessage(content="You are a precise risk classification assistant. Output only valid JSON."),
                HumanMessage(content=prompt),
            ]
            response = risk_llm.invoke(messages)
            risk_data = _parse_json_response(response.content)
            if risk_data.get("severity") in VALID_SEVERITY:
                extracted["severity"] = risk_data["severity"]
            if risk_data.get("priority") in VALID_PRIORITY:
                extracted["priority"] = risk_data["priority"]
            state["extracted_data"] = extracted
        except Exception as e:
            print(f"Risk assessment error: {e}")

    state["is_complete"] = True
    return state


# ─────────────────────────────────────────────
#  Bonus feature nodes
# ─────────────────────────────────────────────

def check_completeness(state: GraphState) -> GraphState:
    """
    Bonus: Complaint Completeness Checker.
    Evaluates whether each required field has meaningful content.
    Returns a per-field breakdown and an overall completeness score.
    """
    complaint_data = state.get("extracted_data") or {}

    field_status = {}
    filled_count = 0
    for field in REQUIRED_FIELDS:
        value = complaint_data.get(field, "")
        is_filled = bool(value) and not _is_empty(str(value))
        field_status[field] = {
            "label": FIELD_LABELS.get(field, field),
            "filled": is_filled,
            "value": value if is_filled else None,
        }
        if is_filled:
            filled_count += 1

    score = round((filled_count / len(REQUIRED_FIELDS)) * 100)

    # Ask LLM for a qualitative completeness assessment
    summary_prompt = f"""You are a pharmaceutical QMS compliance analyst.
A customer complaint form has been filled with the following data:

{json.dumps(complaint_data, indent=2)}

Provide a brief (2-3 sentence) professional assessment of the complaint completeness.
Mention which critical fields are missing (if any) and what impact that could have on the investigation.
Be direct and concise.
"""
    try:
        response = bonus_llm.invoke(summary_prompt)
        ai_assessment = response.content.strip()
    except Exception:
        ai_assessment = "Unable to generate assessment at this time."

    state["completeness_result"] = {
        "score": score,
        "filled": filled_count,
        "total": len(REQUIRED_FIELDS),
        "fields": field_status,
        "assessment": ai_assessment,
    }
    return state


def recommend_root_cause(state: GraphState) -> GraphState:
    """
    Bonus: Root Cause Recommendation.
    Suggests probable root causes based on complaint type, description, and product info.
    """
    complaint_data = state.get("extracted_data") or {}
    description = complaint_data.get("description", "No description provided")
    complaint_type = complaint_data.get("complaintType", "Unknown")
    product_name = complaint_data.get("productName", "Unknown")
    severity = complaint_data.get("severity", "Unknown")

    prompt = f"""You are a pharmaceutical QMS root cause analysis expert (trained in ICHQ10, ICH Q9, and 21 CFR Part 211).

A customer complaint has been received with the following details:
- Product: {product_name}
- Complaint Type: {complaint_type}
- Severity: {severity}
- Description: {description}

Analyze this complaint and provide a structured root cause analysis.
Respond with ONLY a valid JSON object in this exact format:
{{
  "primary_causes": ["cause 1", "cause 2", "cause 3"],
  "contributing_factors": ["factor 1", "factor 2"],
  "investigation_areas": ["area 1", "area 2", "area 3"],
  "regulatory_reference": "Brief mention of applicable regulation or guideline",
  "confidence": "High|Medium|Low"
}}
"""
    try:
        messages = [
            SystemMessage(content="You are a pharmaceutical QMS root cause analysis expert. Output only valid JSON."),
            HumanMessage(content=prompt),
        ]
        response = bonus_llm.invoke(messages)
        result = _parse_json_response(response.content)
        state["root_cause_result"] = result
    except Exception as e:
        print(f"Root cause error: {e}")
        state["root_cause_result"] = {
            "primary_causes": ["Unable to determine root cause — insufficient data"],
            "contributing_factors": [],
            "investigation_areas": [],
            "regulatory_reference": "N/A",
            "confidence": "Low",
        }
    return state


def detect_duplicate(state: GraphState) -> GraphState:
    """
    Bonus: Duplicate Complaint Detection.
    Compares the current complaint against existing complaints passed in state.
    """
    complaint_data = state.get("extracted_data") or {}
    existing_complaints = state.get("existing_complaints", [])

    if not existing_complaints:
        state["duplicate_result"] = {
            "is_duplicate": False,
            "matches": [],
            "message": "No existing complaints in the database to compare against.",
        }
        return state

    # Build a concise representation of existing complaints for LLM context
    existing_summary = []
    for c in existing_complaints[:20]:  # Limit to last 20 complaints
        existing_summary.append({
            "id": c.get("id"),
            "customerName": c.get("customerName"),
            "productName": c.get("productName"),
            "batchNumber": c.get("batchNumber"),
            "complaintType": c.get("complaintType"),
            "description": (c.get("description") or "")[:200],
        })

    prompt = f"""You are a pharmaceutical QMS duplicate complaint detection specialist.

NEW COMPLAINT:
{json.dumps({{
    "customerName": complaint_data.get("customerName"),
    "productName": complaint_data.get("productName"),
    "batchNumber": complaint_data.get("batchNumber"),
    "complaintType": complaint_data.get("complaintType"),
    "description": (complaint_data.get("description") or "")[:300],
}}, indent=2)}

EXISTING COMPLAINTS IN DATABASE:
{json.dumps(existing_summary, indent=2)}

Identify any complaints that are likely duplicates or highly similar to the new complaint.
Consider: same product + batch + similar issue = likely duplicate.

Respond ONLY with valid JSON:
{{
  "is_duplicate": true/false,
  "confidence": "High|Medium|Low",
  "matches": [
    {{
      "id": <complaint_id>,
      "similarity_score": <0-100>,
      "reason": "<brief reason why they are similar>"
    }}
  ],
  "summary": "<1-2 sentence summary of findings>"
}}
If no duplicates found, return empty matches array and is_duplicate: false.
"""
    try:
        messages = [
            SystemMessage(content="You are a duplicate complaint detection specialist. Output only valid JSON."),
            HumanMessage(content=prompt),
        ]
        response = bonus_llm.invoke(messages)
        result = _parse_json_response(response.content)
        state["duplicate_result"] = result
    except Exception as e:
        print(f"Duplicate detection error: {e}")
        state["duplicate_result"] = {
            "is_duplicate": False,
            "confidence": "Low",
            "matches": [],
            "summary": "Duplicate detection could not be completed due to an error.",
        }
    return state


def recommend_capa(state: GraphState) -> GraphState:
    """
    Bonus: CAPA (Corrective and Preventive Action) Recommendation.
    Suggests structured CAPA actions based on the complaint and root cause analysis.
    """
    complaint_data = state.get("extracted_data") or {}
    root_cause = state.get("root_cause_result") or {}

    description = complaint_data.get("description", "No description provided")
    complaint_type = complaint_data.get("complaintType", "Unknown")
    severity = complaint_data.get("severity", "Unknown")
    product_name = complaint_data.get("productName", "Unknown")
    primary_causes = root_cause.get("primary_causes", [])

    prompt = f"""You are a pharmaceutical QMS CAPA specialist trained in ICH Q10 and 21 CFR Part 211.

COMPLAINT DETAILS:
- Product: {product_name}
- Type: {complaint_type}
- Severity: {severity}
- Description: {description}
- Identified Root Causes: {', '.join(primary_causes) if primary_causes else 'Not yet determined'}

Generate a comprehensive CAPA recommendation.
Respond ONLY with valid JSON in this exact format:
{{
  "immediate_actions": ["action 1", "action 2"],
  "corrective_actions": [
    {{"action": "description", "owner": "department", "timeline": "e.g. 30 days"}}
  ],
  "preventive_actions": [
    {{"action": "description", "owner": "department", "timeline": "e.g. 60 days"}}
  ],
  "effectiveness_checks": ["check 1", "check 2"],
  "regulatory_obligations": "Brief note on any regulatory reporting requirements",
  "priority": "Immediate|High|Normal|Low"
}}
"""
    try:
        messages = [
            SystemMessage(content="You are a pharmaceutical CAPA specialist. Output only valid JSON."),
            HumanMessage(content=prompt),
        ]
        response = bonus_llm.invoke(messages)
        result = _parse_json_response(response.content)
        state["capa_result"] = result
    except Exception as e:
        print(f"CAPA recommendation error: {e}")
        state["capa_result"] = {
            "immediate_actions": ["Review and quarantine affected batch"],
            "corrective_actions": [],
            "preventive_actions": [],
            "effectiveness_checks": [],
            "regulatory_obligations": "Review applicable regulations.",
            "priority": "High",
        }
    return state


def summarize_complaint(state: GraphState) -> GraphState:
    """
    Bonus: Complaint Summary.
    Generates a professional QMS-style executive summary of the complaint.
    """
    complaint_data = state.get("extracted_data") or {}

    prompt = f"""You are a pharmaceutical QMS documentation specialist.

Generate a concise, professional executive summary of the following customer complaint
in the style of a pharmaceutical QMS document. The summary should be 4-6 sentences,
covering: the nature of the complaint, the product and batch involved, the reported
severity, and any immediate concerns.

COMPLAINT DATA:
{json.dumps(complaint_data, indent=2)}

Write only the summary paragraph — no headers, no bullet points, no markdown.
"""
    try:
        response = bonus_llm.invoke(prompt)
        state["summary_result"] = response.content.strip()
    except Exception as e:
        print(f"Summary error: {e}")
        state["summary_result"] = "Unable to generate summary at this time."
    return state


def classify_risk(state: GraphState) -> GraphState:
    """
    Bonus: AI Risk Classification.
    Provides a detailed risk matrix with patient safety, regulatory, and business impact scores.
    """
    complaint_data = state.get("extracted_data") or {}
    description = complaint_data.get("description", "")
    complaint_type = complaint_data.get("complaintType", "Unknown")
    severity = complaint_data.get("severity", "Unknown")
    product_name = complaint_data.get("productName", "Unknown")

    prompt = f"""You are a pharmaceutical risk management expert trained in ICH Q9 (Quality Risk Management).

Perform a comprehensive risk classification for the following complaint:
- Product: {product_name}
- Complaint Type: {complaint_type}
- Reported Severity: {severity}
- Description: {description}

Respond ONLY with valid JSON in this exact format:
{{
  "overall_risk": "Critical|High|Medium|Low",
  "risk_score": <integer 1-100>,
  "patient_safety": {{
    "level": "Critical|High|Medium|Low",
    "score": <1-10>,
    "rationale": "<brief rationale>"
  }},
  "regulatory_impact": {{
    "level": "Critical|High|Medium|Low",
    "score": <1-10>,
    "reportable": true/false,
    "rationale": "<brief rationale>"
  }},
  "business_impact": {{
    "level": "Critical|High|Medium|Low",
    "score": <1-10>,
    "rationale": "<brief rationale>"
  }},
  "recommended_response_time": "<e.g. Immediate / 24 hours / 3 days / 30 days>",
  "escalation_required": true/false,
  "risk_rationale": "<2-3 sentence overall risk rationale>"
}}
"""
    try:
        messages = [
            SystemMessage(content="You are a pharmaceutical risk classification expert. Output only valid JSON."),
            HumanMessage(content=prompt),
        ]
        response = bonus_llm.invoke(messages)
        result = _parse_json_response(response.content)
        state["risk_result"] = result
    except Exception as e:
        print(f"Risk classification error: {e}")
        state["risk_result"] = {
            "overall_risk": severity if severity in VALID_SEVERITY else "Unknown",
            "risk_score": 50,
            "patient_safety": {"level": "Unknown", "score": 5, "rationale": "Could not assess."},
            "regulatory_impact": {"level": "Unknown", "score": 5, "reportable": False, "rationale": "Could not assess."},
            "business_impact": {"level": "Unknown", "score": 5, "rationale": "Could not assess."},
            "recommended_response_time": "Review manually",
            "escalation_required": False,
            "risk_rationale": "Risk classification could not be completed due to an error.",
        }
    return state
