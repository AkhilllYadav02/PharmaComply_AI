from sqlalchemy import Column, Integer, String, Text
from core.database import Base

class Complaint(Base):
    __tablename__ = "complaints"

    id = Column(Integer, primary_key=True, index=True)
    complaintSource = Column(String)
    customerName = Column(String)
    productName = Column(String)
    productStrength = Column(String)
    batchNumber = Column(String)
    manufacturingDate = Column(String)
    expiryDate = Column(String)
    quantityAffected = Column(String)
    complaintType = Column(String)
    complaintDate = Column(String)
    description = Column(Text)
    severity = Column(String)
    priority = Column(String)
