import { useEffect, useState } from 'react';
import { AlertTriangle, Clock3, Inbox as InboxIcon, Paperclip, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../lib/api';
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
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeFilter, setActiveFilter] = useState('All messages');
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const loadMessages = async () => {
    setRefreshing(true);
    setLoading(true);
    setError('');
    try {
      const response = await apiFetch('/api/inbox/messages');
      if (response.status === 401) {
        return;
      }
      if (!response.ok) throw new Error('Unable to load inbox');
      setMessages(await response.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load inbox');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const openMessage = async (id: string) => {
    setDetailLoading(true);
    try {
      const response = await apiFetch(`/api/inbox/messages/${id}`);
      if (!response.ok) throw new Error('Unable to open this message');
      setSelected(await response.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open this message');
    } finally {
      setDetailLoading(false);
    }
  };

  const filters = [
    { label: 'All messages', count: messages.length },
    { label: 'Awaiting review', count: messages.filter((message) => message.review_status === 'Awaiting Human Review').length },
    { label: 'Safety signals', count: messages.filter((message) => message.potential_safety_flag).length },
    { label: 'Linked to case', count: messages.filter((message) => Boolean(message.linked_case_id)).length },
  ];
  const filteredMessages = messages.filter((message) => {
    const matchesSearch = `${message.sender || ''} ${message.subject || ''} ${message.ai_category || ''}`
      .toLowerCase()
      .includes(search.toLowerCase());
    if (!matchesSearch) return false;
    if (activeFilter === 'Awaiting review') return message.review_status === 'Awaiting Human Review';
    if (activeFilter === 'Safety signals') return message.potential_safety_flag;
    if (activeFilter === 'Linked to case') return Boolean(message.linked_case_id);
    return true;
  });

  const formatReceived = (value: string | null) => {
    if (!value) return 'Date unavailable';
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
  };

  useEffect(() => {
    loadMessages();
  }, []);

  return (
    <main className="inbox-page">
      <header className="inbox-header">
        <div>
          <div className="inbox-eyebrow"><span className="live-dot" /> PRIMARY INTAKE</div>
          <h1>Complaint inbox</h1>
          <p className="inbox-subtitle">Review incoming customer messages and route them to the right workflow.</p>
        </div>
        <button type="button" className="refresh-button" onClick={loadMessages} disabled={refreshing}>
          <RefreshCw size={15} className={refreshing ? 'is-spinning' : ''} />
          {refreshing ? 'Refreshing' : 'Refresh'}
        </button>
      </header>
      {error && <p className="inbox-error" role="alert">{error}</p>}
      {loading ? (
        <div className="inbox-loading"><span className="loading-spinner" /> Loading inbox messages...</div>
      ) : (
        <div className="inbox-workspace">
          <aside className="inbox-sidebar">
            <div className="inbox-sidebar-heading">
              <span>WORK QUEUE</span>
              <span className="queue-total">{messages.length}</span>
            </div>
            <nav className="inbox-filters" aria-label="Filter inbox">
              {filters.map((filter) => (
                <button
                  type="button"
                  key={filter.label}
                  className={`inbox-filter ${activeFilter === filter.label ? 'active' : ''}`}
                  onClick={() => setActiveFilter(filter.label)}
                >
                  {filter.label === 'Safety signals' ? <ShieldCheck size={16} /> : <InboxIcon size={16} />}
                  <span>{filter.label}</span>
                  <small>{filter.count}</small>
                </button>
              ))}
            </nav>
            <div className="inbox-sidebar-note">
              <ShieldCheck size={16} />
              <span>AI flags support review; qualified staff make final decisions.</span>
            </div>
          </aside>
          <section className="inbox-main">
            <div className="inbox-toolbar">
              <div>
                <h2>{activeFilter}</h2>
                <span>{filteredMessages.length} {filteredMessages.length === 1 ? 'message' : 'messages'}</span>
              </div>
              <label className="inbox-search">
                <Search size={16} />
                <input
                  type="search"
                  placeholder="Search sender or subject"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </label>
            </div>
            <div className="inbox-content">
              <section className="inbox-list" aria-label="Inbox messages">
                {filteredMessages.length === 0 ? (
                  <div className="inbox-empty">
                    <span className="empty-icon"><InboxIcon size={22} /></span>
                    <strong>{messages.length ? 'No matching messages' : 'Your inbox is clear'}</strong>
                    <span>{messages.length ? 'Try another filter or search term.' : 'New customer messages will appear here after mailbox sync.'}</span>
                  </div>
                ) : filteredMessages.map((message) => (
                  <button
                    type="button"
                    className={`inbox-row ${selected?.id === message.id ? 'selected' : ''}`}
                    key={message.id}
                    onClick={() => openMessage(message.id)}
                  >
                    <span className="sender-avatar">{(message.sender || '?').trim().charAt(0).toUpperCase()}</span>
                    <span className="inbox-row-main">
                      <span className="inbox-row-topline">
                        <strong>{message.sender || 'Unknown sender'}</strong>
                        <time>{formatReceived(message.received_at)}</time>
                      </span>
                      <span className="inbox-row-subject">{message.subject || '(No subject)'}</span>
                      <span className="inbox-row-tags">
                        <span className={`status-tag ${message.processing_status.toLowerCase().replaceAll(' ', '-')}`}>{message.processing_status}</span>
                        {message.ai_category && <span className="category-tag">{message.ai_category}</span>}
                        {message.potential_safety_flag && <span className="safety-tag"><AlertTriangle size={11} /> Safety review</span>}
                      </span>
                    </span>
                    {message.attachment_count > 0 && <span className="attachment-count"><Paperclip size={13} /> {message.attachment_count}</span>}
                  </button>
                ))}
              </section>
              <section className="inbox-detail" aria-label="Message detail">
                {detailLoading ? (
                  <div className="detail-placeholder"><span className="loading-spinner" /> Loading message...</div>
                ) : !selected ? (
                  <div className="detail-placeholder">
                    <span className="empty-icon"><InboxIcon size={22} /></span>
                    <strong>Message details</strong>
                    <span>Select a message to view its content, attachments, and review status.</span>
                  </div>
                ) : (
                  <>
                    <div className="detail-topline">
                      <span className="detail-label">MESSAGE</span>
                      <span className={`status-tag ${selected.processing_status.toLowerCase().replaceAll(' ', '-')}`}>{selected.processing_status}</span>
                    </div>
                    <h2>{selected.subject || '(No subject)'}</h2>
                    {selected.potential_safety_flag && (
                      <p className="safety-alert"><AlertTriangle size={16} /> Potential safety-related content requires qualified review.</p>
                    )}
                    <div className="sender-card">
                      <span className="sender-avatar large">{(selected.sender || '?').trim().charAt(0).toUpperCase()}</span>
                      <div><strong>{selected.sender || 'Unknown sender'}</strong><span>To: {selected.recipient || '-'}</span></div>
                      <time>{formatReceived(selected.received_at)}</time>
                    </div>
                    {(selected.ai_intent || selected.ai_category) && (
                      <div className="ai-classification">
                        <span className="detail-label">AI SUGGESTION</span>
                        <p>{[selected.ai_intent, selected.ai_category].filter(Boolean).join(' · ')}</p>
                      </div>
                    )}
                    <article className="message-body">{selected.body_text || '(No plain-text body)'}</article>
                    {selected.attachments.length > 0 && (
                      <section className="attachments-panel">
                        <h3><Paperclip size={15} /> Attachments <span>{selected.attachments.length}</span></h3>
                        <ul>{selected.attachments.map((attachment) => (
                          <li key={attachment.id}><span>{attachment.filename}</span><small>{attachment.mime_type} · {Math.ceil(attachment.size_bytes / 1024)} KB</small></li>
                        ))}</ul>
                      </section>
                    )}
                    {selected.linked_case_id && <div className="linked-case"><Clock3 size={15} /> Linked case <strong>{selected.linked_case_id}</strong></div>}
                  </>
                )}
              </section>
            </div>
          </section>
        </div>
      )}
    </main>
  );
};
