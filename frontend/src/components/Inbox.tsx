import { useEffect, useState } from 'react';
import './Inbox.css';

interface InboxMessage {
  id: string;
  sender: string | null;
  recipient: string | null;
  subject: string | null;
  received_at: string | null;
  processing_status: string;
  review_status: string;
  ai_intent: string | null;
  ai_category: string | null;
  potential_safety_flag: boolean;
  linked_case_id: string | null;
  attachment_count: number;
}

interface MessageDetail extends InboxMessage {
  cc: string | null;
  body_text: string | null;
  body_html: string | null;
  message_id: string | null;
  provider_message_id: string | null;
  attachments: Array<{ id: string; filename: string; mime_type: string; size_bytes: number }>;
}

export const Inbox = () => {
  const [messages, setMessages] = useState<InboxMessage[]>([]);
  const [selected, setSelected] = useState<MessageDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const token = localStorage.getItem('pharmacomply_token');

  const authHeaders = (): HeadersInit => token ? { Authorization: `Bearer ${token}` } : {};

  const loadMessages = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('http://localhost:8000/api/inbox/messages', { headers: authHeaders() });
      if (response.status === 401) {
        localStorage.removeItem('pharmacomply_token');
        window.location.assign('/');
        return;
      }
      if (!response.ok) throw new Error('Unable to load inbox');
      setMessages(await response.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load inbox');
    } finally {
      setLoading(false);
    }
  };

  const openMessage = async (id: string) => {
    const response = await fetch(`http://localhost:8000/api/inbox/messages/${id}`, { headers: authHeaders() });
    if (response.ok) setSelected(await response.json());
  };

  useEffect(() => {
    loadMessages();
  }, []);

  return (
    <main className="inbox-page">
      <header className="inbox-header">
        <div>
          <p>Primary intake</p>
          <h1>Complaint Inbox</h1>
        </div>
        <button type="button" onClick={loadMessages}>Refresh</button>
      </header>
      {error && <p className="inbox-error">{error}</p>}
      {loading ? (
        <p>Loading messages...</p>
      ) : (
        <div className="inbox-layout">
          <section className="inbox-list" aria-label="Inbox messages">
            {messages.length === 0 ? (
              <p className="inbox-empty">No incoming messages.</p>
            ) : messages.map((message) => (
              <button
                type="button"
                className={`inbox-row ${selected?.id === message.id ? 'selected' : ''}`}
                key={message.id}
                onClick={() => openMessage(message.id)}
              >
                <span className="inbox-row-main">
                  <strong>{message.sender || 'Unknown sender'}</strong>
                  <span>{message.subject || '(No subject)'}</span>
                </span>
                <span className="inbox-row-meta">
                  {message.potential_safety_flag && <b>Safety</b>}
                  <span>{message.processing_status}</span>
                  {message.attachment_count > 0 && <span>{message.attachment_count} attachment(s)</span>}
                </span>
              </button>
            ))}
          </section>
          <section className="inbox-detail" aria-label="Message detail">
            {!selected ? (
              <p>Select a message to review it.</p>
            ) : (
              <>
                <h2>{selected.subject || '(No subject)'}</h2>
                <dl>
                  <dt>From</dt><dd>{selected.sender || '-'}</dd>
                  <dt>To</dt><dd>{selected.recipient || '-'}</dd>
                  <dt>Received</dt><dd>{selected.received_at || '-'}</dd>
                  <dt>Status</dt><dd>{selected.processing_status}</dd>
                </dl>
                {selected.potential_safety_flag && <p className="safety-alert">Potential safety-related content requires qualified review.</p>}
                <article>{selected.body_text || '(No plain-text body)'}</article>
                {selected.attachments.length > 0 && (
                  <section>
                    <h3>Attachments</h3>
                    <ul>{selected.attachments.map((attachment) => (
                      <li key={attachment.id}>{attachment.filename} ({attachment.mime_type})</li>
                    ))}</ul>
                  </section>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
};
