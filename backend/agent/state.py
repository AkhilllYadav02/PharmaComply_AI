from typing import TypedDict, Optional
from models.schemas import ComplaintBase

class GraphState(TypedDict):
    """
    Represents the state of our agent.
    """
    document_text: str
    extracted_data: Optional[dict]
    missing_fields: list[str]
    is_complete: bool

    # Bonus feature results
    completeness_result: Optional[dict]
    root_cause_result: Optional[dict]
    duplicate_result: Optional[dict]
    capa_result: Optional[dict]
    summary_result: Optional[str]
    risk_result: Optional[dict]
