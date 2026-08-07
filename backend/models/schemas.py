from pydantic import BaseModel
from typing import Optional

class ComplaintBase(BaseModel):
    complaintSource: str
    customerName: str
    productName: str
    productStrength: str
    batchNumber: str
    manufacturingDate: str
    expiryDate: str
    quantityAffected: str
    complaintType: str
    complaintDate: str
    description: str
    severity: str
    priority: str

class ComplaintCreate(ComplaintBase):
    pass

class ComplaintResponse(ComplaintBase):
    id: int

    class Config:
        from_attributes = True

class ChatMessage(BaseModel):
    sender: str
    text: str

class ChatRequest(BaseModel):
    history: list[ChatMessage]
    message: str
    context: Optional[str] = None
    formState: Optional[dict] = None  # current form values so LLM can suggest updates
