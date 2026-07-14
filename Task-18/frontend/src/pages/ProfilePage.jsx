import { useState } from 'react'
import api from '../api'
import { useAuth } from '../context/AuthContext'
import { useToastContext } from '../context/ToastContext'
import { useForm } from '../hooks/useForm'

const IMAGE_BASE = 'http://localhost:5000'

function getInitials(name = '') {
  return name
    .trim()
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(n => n[0].toUpperCase())
    .join('')
}

export default function ProfilePage() {
  const { user, updateUser } = useAuth()
  const { showToast } = useToastContext()

  // ---------------- Section 1: Profile picture ----------------
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [uploading, setUploading] = useState(false)

  function handleFileChange(e) {
    const selected = e.target.files[0]
    if (!selected) return
    setFile(selected)
    setPreview(URL.createObjectURL(selected))
  }

  async function handleAvatarUpload() {
    if (!file) return
    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('image', file)
      const res = await api.post('/api/me/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      // Sync everywhere immediately — Navbar re-renders with the new avatar
      // because it reads `user.avatar_url` from the same AuthContext.
      updateUser({ avatar_url: res.data.avatar_url })
      setFile(null)
      setPreview(null)
      showToast('Profile picture updated', 'success')
    } catch (err) {
      showToast(err.response?.data?.error || 'Upload failed', 'error')
    } finally {
      setUploading(false)
    }
  }

  // ---------------- Section 2: Edit profile ----------------
  const profileForm = useForm(
    { name: user?.name || '', email: user?.email || '' },
    (vals) => {
      const errs = {}
      if (!vals.name.trim()) errs.name = 'Name is required'
      if (!vals.email.trim()) errs.email = 'Email is required'
      return errs
    }
  )
  const [emailError, setEmailError] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)

  async function handleProfileSubmit(e) {
    e.preventDefault()
    setEmailError('')
    if (!profileForm.validateForm()) return

    setSavingProfile(true)
    try {
      const res = await api.put('/api/me', {
        name: profileForm.values.name.trim(),
        email: profileForm.values.email.trim()
      })
      updateUser({ name: res.data.user.name, email: res.data.user.email })
      showToast('Profile updated', 'success')
    } catch (err) {
      if (err.response?.status === 409) {
        setEmailError(err.response.data.error) // inline, not a toast
      } else {
        showToast(err.response?.data?.error || 'Update failed', 'error')
      }
    } finally {
      setSavingProfile(false)
    }
  }

  // ---------------- Section 3: Change password ----------------
  const passwordForm = useForm(
    { current_password: '', new_password: '', confirm_password: '' },
    (vals) => {
      const errs = {}
      if (!vals.current_password) errs.current_password = 'Required'
      if (!vals.new_password || vals.new_password.length < 6) {
        errs.new_password = 'Minimum 6 characters'
      }
      if (vals.confirm_password !== vals.new_password) {
        errs.confirm_password = 'Passwords do not match'
      }
      return errs
    }
  )
  const [currentPwError, setCurrentPwError] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)

  async function handlePasswordSubmit(e) {
    e.preventDefault()
    setCurrentPwError('')
    if (!passwordForm.validateForm()) return

    setChangingPassword(true)
    try {
      await api.put('/api/me/password', passwordForm.values)
      passwordForm.resetForm()
      showToast('Password changed', 'success')
    } catch (err) {
      if (err.response?.status === 401) {
        setCurrentPwError(err.response.data.error) // inline under that field
      } else {
        showToast(err.response?.data?.error || 'Password change failed', 'error')
      }
    } finally {
      setChangingPassword(false)
    }
  }

  if (!user) return null

  const avatarSrc = preview || (user.avatar_url ? `${IMAGE_BASE}${user.avatar_url}` : null)

  return (
    <div className="profile-page">
      <h1>My Profile</h1>
      {user.created_at && (
        <p className="muted">Member since {new Date(user.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</p>
      )}

      {/* ---------------- Section 1: Profile Picture ---------------- */}
      <section className="panel profile-section">
        <h2>Profile Picture</h2>
        <div className="avatar-row">
          <div className="avatar-circle">
            {avatarSrc
              ? <img src={avatarSrc} alt="avatar preview" />
              : <span>{getInitials(user.name)}</span>}
          </div>
          <div className="avatar-actions">
            <label className="file-input-label">
              Change Photo
              <input type="file" accept="image/*" hidden onChange={handleFileChange} />
            </label>
            {file && (
              <button onClick={handleAvatarUpload} disabled={uploading}>
                {uploading ? 'Uploading…' : 'Upload'}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* ---------------- Section 2: Edit Profile ---------------- */}
      <section className="panel profile-section">
        <h2>Edit Profile</h2>
        <form onSubmit={handleProfileSubmit} className="profile-form">
          <label>
            Name
            <input
              name="name"
              value={profileForm.values.name}
              onChange={profileForm.handleChange}
            />
            {profileForm.errors.name && <span className="field-error">{profileForm.errors.name}</span>}
          </label>

          <label>
            Email
            <input
              name="email"
              type="email"
              value={profileForm.values.email}
              onChange={profileForm.handleChange}
            />
            {profileForm.errors.email && <span className="field-error">{profileForm.errors.email}</span>}
            {emailError && <span className="field-error">{emailError}</span>}
          </label>

          <button type="submit" disabled={savingProfile}>
            {savingProfile ? 'Saving…' : 'Save Changes'}
          </button>
        </form>
      </section>

      {/* ---------------- Section 3: Change Password ---------------- */}
      <section className="panel profile-section">
        <h2>Change Password</h2>
        <form onSubmit={handlePasswordSubmit} className="profile-form">
          <label>
            Current Password
            <input
              name="current_password"
              type="password"
              value={passwordForm.values.current_password}
              onChange={passwordForm.handleChange}
            />
            {passwordForm.errors.current_password && (
              <span className="field-error">{passwordForm.errors.current_password}</span>
            )}
            {currentPwError && <span className="field-error">{currentPwError}</span>}
          </label>

          <label>
            New Password
            <input
              name="new_password"
              type="password"
              value={passwordForm.values.new_password}
              onChange={passwordForm.handleChange}
            />
            {passwordForm.errors.new_password && (
              <span className="field-error">{passwordForm.errors.new_password}</span>
            )}
          </label>

          <label>
            Confirm New Password
            <input
              name="confirm_password"
              type="password"
              value={passwordForm.values.confirm_password}
              onChange={passwordForm.handleChange}
            />
            {passwordForm.errors.confirm_password && (
              <span className="field-error">{passwordForm.errors.confirm_password}</span>
            )}
          </label>

          <button type="submit" disabled={changingPassword}>
            {changingPassword ? 'Changing…' : 'Change Password'}
          </button>
        </form>
      </section>
    </div>
  )
}
