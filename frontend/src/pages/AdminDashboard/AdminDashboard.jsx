import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminStats from '../../components/AdminStats/AdminStats';
import LoadingState from '../../components/LoadingState/LoadingState';
import './AdminDashboard.css';
import {
  addAdminLanguage,
  getAdminLanguages,
  getAdminSupportMessages,
  getMyProfile,
  updatePassword
} from '../../services/api';

const INITIAL_LANGUAGE_FORM = { name: '', tmdb_code: '', original_code: '' };

const AdminDashboard = () => {
  const [profile, setProfile] = useState(null);
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwords, setPasswords] = useState({ current: '', new: '', confirm: '' });
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth > 768);
  const [currentView, setCurrentView] = useState('dashboard');
  const [supportMessages, setSupportMessages] = useState([]);
  const [platformLanguages, setPlatformLanguages] = useState([]);
  const [languageForm, setLanguageForm] = useState(INITIAL_LANGUAGE_FORM);
  const [replyText, setReplyText] = useState({});
  const [pageLoading, setPageLoading] = useState(true);
  const [messageLoading, setMessageLoading] = useState(false);
  const [languageLoading, setLanguageLoading] = useState(false);
  const [languageSaving, setLanguageSaving] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const loadAdminData = async () => {
      try {
        const data = await getMyProfile();
        if (!data.is_admin) {
          navigate('/dashboard');
          return;
        }
        setProfile(data);

        if (currentView === 'dashboard' || currentView === 'support' || currentView === 'dubbing') {
          await loadSupportMessages();
        }

        if (currentView === 'languages') {
          await loadLanguages();
        }
      } catch {
        navigate('/login');
      } finally {
        setPageLoading(false);
      }
    };

    loadAdminData();
  }, [navigate, currentView]);

  const loadSupportMessages = async () => {
    try {
      setMessageLoading(true);
      const data = await getAdminSupportMessages();
      setSupportMessages(data);
    } catch (err) {
      console.error(err);
    } finally {
      setMessageLoading(false);
    }
  };

  const loadLanguages = async () => {
    try {
      setLanguageLoading(true);
      const data = await getAdminLanguages();
      setPlatformLanguages(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLanguageLoading(false);
    }
  };

  const handleReply = async (messageId) => {
    const response = replyText[messageId]?.trim();
    if (!response) return;
    try {
      await fetch(`${import.meta.env.VITE_API_BASE || 'http://127.0.0.1:8000/api'}/admin/support/${messageId}/reply`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ admin_response: response })
      });
      setReplyText({ ...replyText, [messageId]: '' });
      loadSupportMessages();
    } catch {
      alert('Failed to send reply');
    }
  };

  const handleForwardToDubbing = async (messageId) => {
    try {
      await fetch(`${import.meta.env.VITE_API_BASE || 'http://127.0.0.1:8000/api'}/admin/support/${messageId}/forward-dubbing`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      });
      loadSupportMessages();
      alert('Forwarded to dubbing team');
    } catch {
      alert('Failed to forward');
    }
  };

  const handleUpdateStatus = async (messageId, status) => {
    try {
      await fetch(`${import.meta.env.VITE_API_BASE || 'http://127.0.0.1:8000/api'}/admin/support/${messageId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ status })
      });
      loadSupportMessages();
    } catch {
      alert('Failed to update status');
    }
  };

  const handleCompleteDubbing = async (messageId) => {
    try {
      await fetch(`${import.meta.env.VITE_API_BASE || 'http://127.0.0.1:8000/api'}/admin/support/${messageId}/complete-dubbing`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      });
      loadSupportMessages();
      alert('Dubbing marked as complete');
    } catch {
      alert('Failed to mark dubbing complete');
    }
  };

  const handleAddLanguage = async () => {
    if (!languageForm.name.trim() || !languageForm.tmdb_code.trim()) {
      alert('Language name and TMDB code are required.');
      return;
    }

    try {
      setLanguageSaving(true);
      await addAdminLanguage({
        name: languageForm.name.trim(),
        tmdb_code: languageForm.tmdb_code.trim(),
        original_code: languageForm.original_code.trim() || undefined
      });
      setLanguageForm(INITIAL_LANGUAGE_FORM);
      await loadLanguages();
      alert('Language added successfully');
    } catch (err) {
      alert(err?.message || 'Failed to add language');
    } finally {
      setLanguageSaving(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/');
  };

  const handlePasswordChange = async () => {
    if (passwords.new !== passwords.confirm || passwords.new.length < 6) {
      alert('Passwords do not match or too short');
      return;
    }
    try {
      await updatePassword(passwords.current, passwords.new);
      alert('Password changed successfully');
      setChangingPassword(false);
      setPasswords({ current: '', new: '', confirm: '' });
    } catch (err) {
      alert(err?.message || 'Failed to change password');
    }
  };

  const filteredMessages = supportMessages.filter((msg) => {
    if (currentView === 'support') return msg.category === 'support';
    if (currentView === 'dubbing') return msg.category === 'dub_request';
    return true;
  });

  return (
    <div className="admin-dashboard">
      <button
        className={`admin-nav-toggle ${sidebarOpen ? 'hidden' : ''}`}
        onClick={() => setSidebarOpen((prev) => !prev)}
      >
        <span className="menu-icon" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
        Menu
      </button>

      <aside className={`admin-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="admin-sidebar-header">
          <h2>Admin Panel</h2>
          <button className="admin-sidebar-close" onClick={() => setSidebarOpen(false)}>X</button>
        </div>
        <nav className="admin-nav">
          <button onClick={() => setCurrentView('dashboard')} className={currentView === 'dashboard' ? 'active' : ''}>Dashboard</button>
          <button onClick={() => setCurrentView('support')} className={currentView === 'support' ? 'active' : ''}>Support Chat</button>
          <button onClick={() => setCurrentView('dubbing')} className={currentView === 'dubbing' ? 'active' : ''}>Dubbing Requests</button>
          <button onClick={() => setCurrentView('languages')} className={currentView === 'languages' ? 'active' : ''}>Languages</button>
          <button onClick={() => setCurrentView('settings')} className={currentView === 'settings' ? 'active' : ''}>Settings</button>
          <button onClick={handleLogout} className="logout-btn">Logout</button>
        </nav>
      </aside>

      <main className={`admin-main ${sidebarOpen ? 'sidebar-visible' : ''}`}>
        <h1>Admin Dashboard</h1>
        {pageLoading ? (
          <LoadingState message="Loading admin dashboard..." />
        ) : currentView === 'dashboard' ? (
          <>
            <AdminStats />
            <div className="admin-recent-section">
              <h2>Recent Completed Chats</h2>
              {supportMessages.filter((msg) => msg.category === 'support' && msg.status === 'resolved').slice(0, 5).length === 0 ? (
                <p>No completed chats yet.</p>
              ) : (
                <ul className="recent-chat-list">
                  {supportMessages
                    .filter((msg) => msg.category === 'support' && msg.status === 'resolved')
                    .slice(0, 5)
                    .map((msg) => (
                      <li key={msg.id}>
                        <strong>User {msg.user_id}:</strong> {msg.message}
                        <span className="recent-chat-time">{new Date(msg.resolved_at || msg.created_at).toLocaleString()}</span>
                      </li>
                    ))}
                </ul>
              )}
            </div>
          </>
        ) : currentView === 'settings' ? (
          <div className="admin-settings">
            <h2>Admin Profile</h2>
            <div className="admin-profile-card">
              <div className="admin-icon">ADMIN</div>
              <h3>{profile?.name}</h3>
              <p>{profile?.email}</p>
              <p>{profile?.phone}</p>
              <p>{profile?.language} | {profile?.region}</p>
            </div>

            <div className="admin-password">
              <button onClick={() => setChangingPassword(!changingPassword)}>
                {changingPassword ? 'Cancel' : 'Change Password'}
              </button>
              {changingPassword && (
                <div className="password-form">
                  <input
                    type="password"
                    placeholder="Current Password"
                    value={passwords.current}
                    onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
                  />
                  <input
                    type="password"
                    placeholder="New Password"
                    value={passwords.new}
                    onChange={(e) => setPasswords({ ...passwords, new: e.target.value })}
                  />
                  <input
                    type="password"
                    placeholder="Confirm Password"
                    value={passwords.confirm}
                    onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
                  />
                  <button onClick={handlePasswordChange}>Update</button>
                </div>
              )}
            </div>
          </div>
        ) : currentView === 'languages' ? (
          <section className="admin-languages">
            <div className="admin-languages-header">
              <div>
                <h2>Platform Languages</h2>
                <p>Add a language here and it becomes available to the user settings dropdown and Home language rows.</p>
              </div>
            </div>

            <div className="admin-language-form-card">
              <div className="admin-language-form">
                <label>
                  <span>Language Name</span>
                  <input
                    value={languageForm.name}
                    onChange={(e) => setLanguageForm({ ...languageForm, name: e.target.value })}
                    placeholder="Hindi"
                  />
                </label>
                <label>
                  <span>TMDB Code</span>
                  <input
                    value={languageForm.tmdb_code}
                    onChange={(e) => setLanguageForm({ ...languageForm, tmdb_code: e.target.value })}
                    placeholder="hi-IN"
                  />
                </label>
                <label>
                  <span>Original Code</span>
                  <input
                    value={languageForm.original_code}
                    onChange={(e) => setLanguageForm({ ...languageForm, original_code: e.target.value })}
                    placeholder="hi"
                  />
                </label>
              </div>
              <div className="admin-language-actions">
                <button onClick={handleAddLanguage} disabled={languageSaving}>
                  {languageSaving ? 'Saving...' : 'Add Language'}
                </button>
              </div>
            </div>

            <div className="admin-language-list-card">
              <div className="admin-language-list-header">
                <h3>Configured Languages</h3>
                <p>Use TMDB codes like `ta-IN`, `hi-IN`, `te-IN`, `ml-IN`, or `ko-KR` for best results.</p>
              </div>
              {languageLoading ? (
                <LoadingState message="Loading languages..." />
              ) : platformLanguages.length === 0 ? (
                <p className="admin-language-empty">No custom languages added yet.</p>
              ) : (
                <div className="admin-language-grid">
                  {platformLanguages.map((language) => (
                    <div key={language.id} className="admin-language-item">
                      <strong>{language.name}</strong>
                      <span>TMDB: {language.tmdb_code}</span>
                      <span>Original: {language.original_code}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        ) : (
          <div className="support-messages-section">
            <h2>{currentView === 'dubbing' ? 'Dubbing Requests' : 'Support Chats'}</h2>
            {messageLoading && <LoadingState message="Loading messages..." />}
            {!messageLoading && filteredMessages.length === 0 && <p>No messages</p>}
            {!messageLoading && filteredMessages.map((msg) => (
              <div key={msg.id} className="support-message-card">
                <div className="support-header">
                  <strong>User ID: {msg.user_id}</strong>
                  <div className="status-wrap">
                    <span className={`status-badge ${msg.status}`}>{msg.status.replace('_', ' ')}</span>
                    <div className="status-actions">
                      {msg.status !== 'processing' && (
                        <button className="mark-btn" onClick={() => handleUpdateStatus(msg.id, 'processing')}>Processing</button>
                      )}
                      {msg.status !== 'resolved' && (
                        <button className="mark-btn" onClick={() => handleUpdateStatus(msg.id, 'resolved')}>Resolved</button>
                      )}
                    </div>
                  </div>
                </div>
                <p><strong>Category:</strong> {msg.category}</p>
                {msg.movie_name && <p><strong>Movie:</strong> {msg.movie_name}</p>}
                {msg.movie_id && <p><strong>Movie ID:</strong> {msg.movie_id}</p>}
                {msg.preferred_language && <p><strong>Language:</strong> {msg.preferred_language}</p>}
                <p><strong>Message:</strong> {msg.message}</p>
                <p className="message-date">{new Date(msg.created_at).toLocaleString()}</p>
                {msg.admin_response ? (
                  <div className="admin-reply">
                    <strong>Your Reply:</strong> {msg.admin_response}
                  </div>
                ) : msg.status === 'forwarded_to_dubbing' ? (
                  <div className="forwarded-notice">
                    <strong>Status:</strong> Forwarded to dubbing team. Awaiting response.
                    <div className="forward-inline-top">
                      <button className="forward-btn compact" onClick={() => handleCompleteDubbing(msg.id)}>Mark Dubbing Complete</button>
                    </div>
                    <div className="reply-form" style={{ marginTop: '6px' }}>
                      <textarea
                        placeholder="Reply with notice period (e.g., 'Will be available in 2 weeks')..."
                        value={replyText[msg.id] || ''}
                        onChange={(e) => setReplyText({ ...replyText, [msg.id]: e.target.value })}
                      />
                      <button onClick={() => handleReply(msg.id)}>Send Notice Period</button>
                    </div>
                  </div>
                ) : (
                  msg.status !== 'resolved' && (
                    <div className="reply-form">
                      {msg.category === 'dub_request' || msg.message.toLowerCase().includes('dubbing') || msg.message.toLowerCase().includes('dub') ? (
                        <button className="forward-btn" onClick={() => handleForwardToDubbing(msg.id)}>Forward to Dubbing Team</button>
                      ) : null}
                      <textarea
                        placeholder="Type your reply..."
                        value={replyText[msg.id] || ''}
                        onChange={(e) => setReplyText({ ...replyText, [msg.id]: e.target.value })}
                      />
                      <button onClick={() => handleReply(msg.id)}>Send Reply</button>
                    </div>
                  )
                )}
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default AdminDashboard;
