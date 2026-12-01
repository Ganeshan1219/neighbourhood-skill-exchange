import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';

const experienceLevels = ['Beginner', 'Intermediate', 'Experienced', 'Professional'];

export default function SkillProfileEditor({ api, skillDetails, onChange }) {
  const [catalogue, setCatalogue] = useState({ categories: [], skills: [] });
  const [catalogueError, setCatalogueError] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState('Other');

  useEffect(() => {
    let active = true;
    api('/skills')
      .then(result => {
        if (active) setCatalogue(result);
      })
      .catch(error => {
        if (active) setCatalogueError(error.message);
      });
    return () => { active = false; };
  }, []);

  const existingNames = useMemo(
    () => new Set(skillDetails.map(skill => skill.name.toLocaleLowerCase())),
    [skillDetails],
  );
  const availableSkills = catalogue.skills.filter(skill => (
    !existingNames.has(skill.name.toLocaleLowerCase())
  ));

  function updateSkill(index, updates) {
    onChange(skillDetails.map((skill, current) => current === index ? { ...skill, ...updates } : skill));
  }

  function addCatalogueSkill() {
    const skill = availableSkills.find(item => item._id === selectedId);
    if (!skill) return;
    onChange([...skillDetails, {
      skillId: skill._id,
      name: skill.name,
      category: skill.category?.name || 'Other',
      description: '',
      experience: 'Beginner',
      custom: false,
    }]);
    setSelectedId('');
  }

  function addCustomSkill() {
    const name = customName.trim();
    if (!name || existingNames.has(name.toLocaleLowerCase())) return;
    onChange([...skillDetails, {
      skillId: null,
      name,
      category: customCategory,
      description: '',
      experience: 'Beginner',
      custom: true,
    }]);
    setCustomName('');
  }

  return (
    <section className="profile-skills">
      <div className="profile-skills-heading">
        <div><h3>Skills & expertise</h3><p>Select catalogue skills or add your own.</p></div>
        <span className="subtle-count">{skillDetails.length} / 30</span>
      </div>
      <div className="profile-skill-add">
        <select aria-label="Choose a catalogue skill" value={selectedId} onChange={event => setSelectedId(event.target.value)}>
          <option value="">Choose a skill from the catalogue</option>
          {catalogue.categories.map(category => {
            const skills = availableSkills.filter(skill => skill.category?.slug === category.slug);
            return skills.length ? (
              <optgroup label={category.name} key={category._id}>
                {skills.map(skill => <option value={skill._id} key={skill._id}>{skill.name}</option>)}
              </optgroup>
            ) : null;
          })}
        </select>
        <button type="button" className="btn secondary small" disabled={!selectedId || skillDetails.length >= 30} onClick={addCatalogueSkill}>
          <Plus size={14} /> Add catalogue skill
        </button>
      </div>
      {catalogueError && <p className="catalogue-inline-error">{catalogueError} You can still add a custom skill.</p>}
      <div className="profile-skill-custom">
        <input aria-label="Custom skill name" maxLength="80" value={customName} onChange={event => setCustomName(event.target.value)} placeholder="Add a custom skill" />
        <select aria-label="Custom skill category" value={customCategory} onChange={event => setCustomCategory(event.target.value)}>
          <option value="Other">Other</option>
          {catalogue.categories.map(category => <option key={category._id} value={category.name}>{category.name}</option>)}
        </select>
        <button type="button" className="btn secondary small" onClick={addCustomSkill} disabled={!customName.trim() || skillDetails.length >= 30}>
          <Plus size={14} /> Add custom
        </button>
      </div>

      {skillDetails.map((skill, index) => (
        <div className="profile-skill-item" key={`${skill.skillId || 'custom'}-${skill.name}-${index}`}>
          <div className="profile-skill-item-heading">
            <div><strong>{skill.name}</strong><small>{skill.category || 'Other'}{skill.custom ? ' · Custom' : ''}</small></div>
            <button type="button" className="remove-skill" aria-label={`Remove ${skill.name}`} onClick={() => onChange(skillDetails.filter((_, current) => current !== index))}>
              <Trash2 size={15} /> Remove
            </button>
          </div>
          {skill.custom && (
            <input
              aria-label={`Edit ${skill.name} name`}
              maxLength="80"
              value={skill.name}
              onChange={event => updateSkill(index, { name: event.target.value })}
            />
          )}
          <label className="profile-skill-field">
            <span>Experience with this skill</span>
            <select value={skill.experience || 'Beginner'} onChange={event => updateSkill(index, { experience: event.target.value })}>
              {experienceLevels.map(level => <option key={level}>{level}</option>)}
            </select>
          </label>
          <label className="profile-skill-field">
            <span>Skill description</span>
            <textarea maxLength="500" rows="2" value={skill.description || ''} onChange={event => updateSkill(index, { description: event.target.value })} placeholder="Describe your experience or how you can help." />
          </label>
        </div>
      ))}
      {!skillDetails.length && <p className="profile-empty-skills">No skills added yet. Choose from the catalogue or add a custom skill.</p>}
    </section>
  );
}
