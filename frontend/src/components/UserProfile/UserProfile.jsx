import { useEffect, useState } from 'react';
import { useDarkMode } from '../../context/DarkModeContext';
import { updatePassword, updateProfile } from '../../services/api';
import './UserProfile.css';

const REGIONS = ['USA', 'UK', 'India', 'Japan', 'China'];

const UserProfile = ({ profile, languages = [], onUpdate = () => {} }) => {
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState(profile || {});
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwords, setPasswords] = useState({ current: '', new: '', confirm: '' });
  const { darkMode, setDarkMode } = useDarkMode();
  const languageOptions = Array.from(
    new Set([...(languages || []), profile?.language, formData.language].filter(Boolean))
  );

  useEffect(() => {
    setFormData(profile || {});
  }, [profile]);

  const handleSave = async () => {
    try {
      await updateProfile(formData);
      onUpdate(formData);
      setEditing(false);
      alert('Profile updated successfully');
    } catch {
      alert('Failed to update profile');
    }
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

  return (
    <div className="user-profile">
      <div className="user-profile-header">
        <div>
          <p className="user-profile-kicker">Account Settings</p>
          <h2>{profile?.name || 'User'}</h2>
          <p className="user-profile-meta">{profile?.email || 'No email available'}</p>
        </div>
        <button className="user-profile-primary" onClick={() => setEditing((prev) => !prev)}>
          {editing ? 'Close Editor' : 'Edit Profile'}
        </button>
      </div>

      <div className="user-profile-summary">
        <div className="user-profile-field">
          <span>Name</span>
          <strong>{profile?.name || 'Not set'}</strong>
        </div>
        <div className="user-profile-field">
          <span>Phone</span>
          <strong>{profile?.phone || 'Not set'}</strong>
        </div>
        <div className="user-profile-field">
          <span>Language</span>
          <strong>{profile?.language || 'English'}</strong>
        </div>
        <div className="user-profile-field">
          <span>Region</span>
          <strong>{profile?.region || 'USA'}</strong>
        </div>
      </div>

      {editing && (
        <div className="user-profile-panel">
          <div className="profile-edit">
            <label>
              <span>Name</span>
              <input
                value={formData.name || ''}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Name"
              />
            </label>
            <label>
              <span>Phone</span>
              <input
                value={formData.phone || ''}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="Phone"
              />
            </label>
            <label>
              <span>Preferred Language</span>
              <select
                value={formData.language || ''}
                onChange={(e) => setFormData({ ...formData, language: e.target.value })}
              >
                {languageOptions.map((language) => (
                  <option key={language} value={language}>
                    {language}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Region</span>
              <select
                value={formData.region || ''}
                onChange={(e) => setFormData({ ...formData, region: e.target.value })}
              >
                {REGIONS.map((region) => (
                  <option key={region} value={region}>
                    {region}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="user-profile-actions">
            <button className="user-profile-primary" onClick={handleSave}>Save Changes</button>
            <button className="user-profile-secondary" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </div>
      )}

      <div className="user-profile-section">
        <div className="user-profile-section-header">
          <div>
            <h3>Password</h3>
            <p>Update your password whenever you need to secure the account.</p>
          </div>
          <button className="user-profile-secondary" onClick={() => setChangingPassword((prev) => !prev)}>
            {changingPassword ? 'Hide Password Form' : 'Change Password'}
          </button>
        </div>

        {changingPassword && (
          <div className="password-change">
            <label>
              <span>Current Password</span>
              <input
                type="password"
                placeholder="Current Password"
                value={passwords.current}
                onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
              />
            </label>
            <label>
              <span>New Password</span>
              <input
                type="password"
                placeholder="New Password"
                value={passwords.new}
                onChange={(e) => setPasswords({ ...passwords, new: e.target.value })}
              />
            </label>
            <label>
              <span>Confirm Password</span>
              <input
                type="password"
                placeholder="Confirm Password"
                value={passwords.confirm}
                onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
              />
            </label>
            <div className="user-profile-actions">
              <button className="user-profile-primary" onClick={handlePasswordChange}>Update Password</button>
            </div>
          </div>
        )}
      </div>

      <div className="user-profile-section user-profile-theme-section">
        <div className="user-profile-section-header">
          <div>
            <h3>Appearance</h3>
            <p>Switch the theme without leaving the profile page.</p>
          </div>
          <button
            onClick={() => setDarkMode(!darkMode)}
            className={`dark-mode-btn ${darkMode ? 'active' : ''}`}
          >
            {darkMode ? 'Dark Mode' : 'Light Mode'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default UserProfile;
