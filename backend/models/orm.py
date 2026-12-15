import uuid
from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship
from core.database import Base


def utcnow():
    return datetime.now(timezone.utc)


def uuid_string():
    return str(uuid.uuid4())


class Organization(Base):
    __tablename__ = "organizations"

    id = Column(String(36), primary_key=True, default=uuid_string)
    name = Column(String(255), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class Role(Base):
    __tablename__ = "roles"

    id = Column(String(36), primary_key=True, default=uuid_string)
    name = Column(String(100), unique=True, nullable=False)
    description = Column(String(255))


class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=uuid_string)
    organization_id = Column(String(36), ForeignKey("organizations.id"), nullable=False, index=True)
    email = Column(String(255), unique=True, nullable=False)
    full_name = Column(String(255), nullable=False)
    password_hash = Column(String(255), nullable=False)
    session_token_hash = Column(String(64), nullable=True)
    session_expires_at = Column(DateTime(timezone=True), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    organization = relationship("Organization")


class UserRole(Base):
    __tablename__ = "user_roles"

    user_id = Column(String(36), ForeignKey("users.id"), primary_key=True)
    role_id = Column(String(36), ForeignKey("roles.id"), primary_key=True)


class EmailAccount(Base):
    __tablename__ = "email_accounts"

    id = Column(String(36), primary_key=True, default=uuid_string)
    organization_id = Column(String(36), ForeignKey("organizations.id"), nullable=False, index=True)
    name = Column(String(255), nullable=False)
    mailbox_address = Column(String(255), nullable=False)
    imap_host = Column(String(255), nullable=False)
    imap_port = Column(Integer, default=993, nullable=False)
    username = Column(String(255), nullable=False)
    credential_encrypted = Column(Text, nullable=False)
    use_ssl = Column(Boolean, default=True, nullable=False)
    sync_enabled = Column(Boolean, default=False, nullable=False)
    poll_interval_seconds = Column(Integer, default=120, nullable=False)
    last_sync_at = Column(DateTime(timezone=True), nullable=True)
    last_sync_status = Column(String(50), nullable=True)
    last_sync_error = Column(Text, nullable=True)


class EmailThread(Base):
    __tablename__ = "email_threads"

    id = Column(String(36), primary_key=True, default=uuid_string)
    organization_id = Column(String(36), ForeignKey("organizations.id"), nullable=False, index=True)
    subject = Column(String(500))
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class IncomingMessage(Base):
    __tablename__ = "incoming_messages"

    id = Column(String(36), primary_key=True, default=uuid_string)
    organization_id = Column(String(36), ForeignKey("organizations.id"), nullable=False, index=True)
    email_account_id = Column(String(36), ForeignKey("email_accounts.id"), nullable=True)
    thread_id = Column(String(36), ForeignKey("email_threads.id"), nullable=True)
    provider_message_id = Column(String(500), nullable=True, index=True)
    message_id = Column(String(500), nullable=True, index=True)
    sender = Column(String(255))
    recipient = Column(String(255))
    cc = Column(Text)
    subject = Column(String(500))
    body_text = Column(Text)
    body_html = Column(Text)
    received_at = Column(DateTime(timezone=True), nullable=True)
    processing_status = Column(String(50), default="Received", nullable=False, index=True)
    review_status = Column(String(50), default="Awaiting Human Review", nullable=False)
    ai_intent = Column(String(100))
    ai_category = Column(String(100))
    potential_safety_flag = Column(Boolean, default=False, nullable=False)
    linked_case_id = Column(String(36), nullable=True)
    processing_error = Column(Text)
    source_type = Column(String(50), default="Email", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class EmailAttachment(Base):
    __tablename__ = "email_attachments"

    id = Column(String(36), primary_key=True, default=uuid_string)
    organization_id = Column(String(36), ForeignKey("organizations.id"), nullable=False, index=True)
    message_id = Column(String(36), ForeignKey("incoming_messages.id"), nullable=False, index=True)
    filename = Column(String(255), nullable=False)
    mime_type = Column(String(255))
    size_bytes = Column(Integer)
    storage_path = Column(Text)
    sha256 = Column(String(64))
    parse_status = Column(String(50), default="Pending", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class AuditEvent(Base):
    __tablename__ = "audit_events"

    id = Column(String(36), primary_key=True, default=uuid_string)
    organization_id = Column(String(36), ForeignKey("organizations.id"), nullable=False, index=True)
    actor_id = Column(String(36), nullable=True)
    action = Column(String(100), nullable=False)
    entity_type = Column(String(100), nullable=False)
    entity_id = Column(String(36), nullable=True)
    details = Column(Text)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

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
