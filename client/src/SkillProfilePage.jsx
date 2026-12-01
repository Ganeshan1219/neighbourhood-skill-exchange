import React, { useState } from 'react';
import { CheckCircle, Star } from 'lucide-react';
import SkillProfileEditor from './SkillProfileEditor.jsx';

function Field({ label, children }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

export default function SkillProfilePage({ api, user, onSave, notify }) {
  const [form, setForm] = useState(() => ({
    ...user,
    skillDetails: user.skillDetails?.length
      ? user.skillDetails
      : (user.skills || []).map(name => ({ name, category: 'Other', custom: true })),
  }));
  const [saving, setSaving] = useState(false);
  const [imageReading, setImageReading] = useState(false);

  function chooseImage(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      notify('Choose a PNG, JPEG or WebP image.');
      return;
    }
    if (file.size > 512 * 1024) {
      notify('Profile images must be 512 KB or smaller.');
      return;
    }
    setImageReading(true);
    const reader = new FileReader();
    reader.onload = () => {
      setForm(current => ({ ...current, profileImage: String(reader.result) }));
      setImageReading(false);
    };
    reader.onerror = () => {
      notify('Could not read the selected image.');
      setImageReading(false);
    };
    reader.readAsDataURL(file);
  }

  async function save(event) {
    event.preventDefault();
    const skills = form.skillDetails.map(skill => ({ ...skill, name: skill.name.trim() }));
    if (skills.some(skill => !skill.name)) {
      notify('Finish or remove each blank skill before saving.');
      return;
    }
    if (new Set(skills.map(skill => skill.name.toLocaleLowerCase())).size !== skills.length) {
      notify('Skill names must be unique.');
      return;
    }
    setSaving(true);
    try {
      const result = await api('/auth/me', {
        method: 'PUT',
        body: JSON.stringify({
          ...form,
          name: form.name.trim(),
          neighbourhood: form.neighbourhood.trim(),
          skills: skills.map(skill => skill.name),
          skillDetails: skills,
        }),
      });
      onSave(result.user);
      notify('Profile saved successfully.');
    } catch (error) {
      notify(error.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="section-head">
        <div><span className="eyebrow">YOUR COMMUNITY IDENTITY</span><h1>My profile</h1><p>Manage your profile, skills and availability.</p></div>
      </div>
      <div className="panel profile-panel">
        <div className="profile-intro">
          <div className="profile-avatar">
            {form.profileImage ? <img src={form.profileImage} alt={`${form.name || 'Profile'} profile`} /> : <span>{form.name?.[0]?.toUpperCase() || '?'}</span>}
          </div>
          <div>
            <h3>{form.name || user.name} {user.verified && <CheckCircle className="verified" size={16} />}</h3>
            <p>{form.neighbourhood}{form.city ? ` · ${form.city}` : ''} · {user.role === 'admin' ? 'Administrator' : 'Community member'}</p>
            <span className="rating"><Star size={14} /> {user.ratingCount ? user.ratingAverage.toFixed(1) : 'No ratings yet'} · {user.ratingCount || 0} reviews</span>
            <div className="profile-image-actions">
              <label className="btn secondary small">Upload photo<input aria-label="Profile image" type="file" accept="image/png,image/jpeg,image/webp" onChange={chooseImage} /></label>
              {form.profileImage && <button type="button" className="text-btn danger" onClick={() => setForm({ ...form, profileImage: '' })}>Remove photo</button>}
              <small>PNG, JPEG or WebP · 512 KB max</small>
            </div>
          </div>
        </div>
        <form onSubmit={save} className="profile-form">
          <div className="form-grid">
            <Field label="Full name"><input maxLength="80" value={form.name || ''} onChange={event => setForm({ ...form, name: event.target.value })} required /></Field>
            <Field label="Phone number"><input maxLength="30" value={form.phone || ''} onChange={event => setForm({ ...form, phone: event.target.value })} placeholder="Optional" /></Field>
            <Field label="Neighbourhood / Area"><input maxLength="120" value={form.neighbourhood || ''} onChange={event => setForm({ ...form, neighbourhood: event.target.value })} required /></Field>
            <Field label="City"><input maxLength="100" value={form.city || ''} onChange={event => setForm({ ...form, city: event.target.value })} placeholder="Your city" /></Field>
            <Field label="Profession"><input maxLength="100" value={form.profession || ''} onChange={event => setForm({ ...form, profession: event.target.value })} placeholder="e.g. Teacher" /></Field>
            <Field label="Experience level"><select value={form.experience || 'Beginner'} onChange={event => setForm({ ...form, experience: event.target.value })}><option>Beginner</option><option>Intermediate</option><option>Experienced</option><option>Professional</option></select></Field>
            <Field label="Availability"><select value={form.availability || 'Available'} onChange={event => setForm({ ...form, availability: event.target.value })}><option>Available</option><option>Busy</option><option>Unavailable</option></select></Field>
            <Field label="Preferred contact method"><select value={form.contactPreference || 'In-app'} onChange={event => setForm({ ...form, contactPreference: event.target.value })}><option>In-app</option><option>Phone</option><option>Email</option></select></Field>
            <Field label="Area hint (do not enter exact address)"><input maxLength="200" value={form.addressHint || ''} onChange={event => setForm({ ...form, addressHint: event.target.value })} placeholder="e.g. Near bus stand" /></Field>
          </div>
          <Field label="Short description"><textarea maxLength="500" rows="4" value={form.description || ''} onChange={event => setForm({ ...form, description: event.target.value })} placeholder="Share a little about yourself and how you can help." /></Field>
          <SkillProfileEditor
            api={api}
            skillDetails={form.skillDetails}
            onChange={skillDetails => setForm(current => ({ ...current, skillDetails }))}
          />
          <button className="btn primary profile-save" disabled={saving || imageReading}>
            {saving ? 'Saving…' : imageReading ? 'Reading image…' : 'Save profile'}
          </button>
        </form>
      </div>
    </>
  );
}
