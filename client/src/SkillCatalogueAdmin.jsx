import React, { useEffect, useState } from 'react';
import { Check, Edit3, Plus, Save, X } from 'lucide-react';

const emptyCategory = { name: '', description: '', icon: 'Sparkles', order: 0 };
const emptySkill = { name: '', category: '', description: '', keywords: '', featured: false, popular: false };

export default function SkillCatalogueAdmin({ api, notify }) {
  const [catalogue, setCatalogue] = useState({ categories: [], skills: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [seedStatus, setSeedStatus] = useState(null);
  const [seedResult, setSeedResult] = useState(null);
  const [seeding, setSeeding] = useState(false);
  const [categoryDraft, setCategoryDraft] = useState(emptyCategory);
  const [skillDraft, setSkillDraft] = useState(emptySkill);
  const [editingCategory, setEditingCategory] = useState('');
  const [editingSkill, setEditingSkill] = useState('');

  async function load() {
    setError('');
    setSeedStatus(null);
    try {
      const result = await api('/admin/skills');
      setCatalogue(result);
      setSeedStatus(result.seedStatus);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function seedPredefinedCatalogue() {
    if (!seedStatus?.canSeed) return;
    const confirmed = window.confirm(
      `Add missing predefined skills to database "${seedStatus.databaseName}"? ` +
      `This adds ${seedStatus.predefinedCategories} categories and ${seedStatus.predefinedSkills} skills if missing. ` +
      'Existing users and custom skills will not be changed.',
    );
    if (!confirmed) return;

    setSeeding(true);
    setSeedResult(null);
    try {
      const result = await api('/admin/skills/seed', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setSeedResult(result);
      notify(
        `Catalogue seed complete: ${result.skills.inserted} skills inserted, ` +
        `${result.skills.alreadyExisting} already existed.`,
      );
      await load();
    } catch (requestError) {
      notify(requestError.message);
    } finally {
      setSeeding(false);
    }
  }

  async function submitCategory(event) {
    event.preventDefault();
    try {
      if (editingCategory) {
        await api(`/admin/skills/categories/${editingCategory}`, {
          method: 'PATCH',
          body: JSON.stringify(categoryDraft),
        });
      } else {
        await api('/admin/skills/categories', { method: 'POST', body: JSON.stringify(categoryDraft) });
      }
      setCategoryDraft(emptyCategory);
      setEditingCategory('');
      await load();
      notify(editingCategory ? 'Category updated.' : 'Category added.');
    } catch (requestError) {
      notify(requestError.message);
    }
  }

  async function submitSkill(event) {
    event.preventDefault();
    const body = {
      ...skillDraft,
      keywords: skillDraft.keywords.split(',').map(keyword => keyword.trim()).filter(Boolean),
    };
    try {
      if (editingSkill) {
        await api(`/admin/skills/${editingSkill}`, { method: 'PATCH', body: JSON.stringify(body) });
      } else {
        await api('/admin/skills', { method: 'POST', body: JSON.stringify(body) });
      }
      setSkillDraft({ ...emptySkill, category: catalogue.categories[0]?.slug || '' });
      setEditingSkill('');
      await load();
      notify(editingSkill ? 'Skill updated.' : 'Skill added.');
    } catch (requestError) {
      notify(requestError.message);
    }
  }

  async function setActive(kind, item) {
    try {
      const path = kind === 'category'
        ? `/admin/skills/categories/${item._id}`
        : `/admin/skills/${item._id}`;
      await api(path, { method: 'PATCH', body: JSON.stringify({ active: !item.active }) });
      await load();
      notify(`${kind === 'category' ? 'Category' : 'Skill'} ${item.active ? 'deactivated' : 'activated'}.`);
    } catch (requestError) {
      notify(requestError.message);
    }
  }

  function editCategory(category) {
    setEditingCategory(category._id);
    setCategoryDraft({
      name: category.name,
      description: category.description || '',
      icon: category.icon || 'Sparkles',
      order: category.order || 0,
    });
  }

  function editSkill(skill) {
    setEditingSkill(skill._id);
    setSkillDraft({
      name: skill.name,
      category: skill.category?.slug || '',
      description: skill.description || '',
      keywords: (skill.keywords || []).join(', '),
      featured: Boolean(skill.featured),
      popular: Boolean(skill.popular),
    });
  }

  return (
    <section className="panel catalogue-admin">
      <div className="panel-head">
        <div><h3>Skill catalogue</h3><p>Manage categories, descriptions, recommendations and active skills.</p></div>
        <span className="subtle-count">{catalogue.skills.length} skills</span>
      </div>
      <div className="catalogue-seed-panel">
        <div>
          <strong>Predefined catalogue seeding</strong>
          <small>Connected database: {seedStatus?.databaseName || 'unavailable'}</small>
          <small>Expected database: {seedStatus?.expectedDatabaseName || 'not configured'}</small>
          {!seedStatus?.canSeed && <small className="catalogue-seed-warning">Seeding is disabled until the connected and expected database names match.</small>}
        </div>
        <button
          type="button"
          className="btn primary small"
          disabled={!seedStatus?.canSeed || seeding || loading}
          onClick={seedPredefinedCatalogue}
        >
          {seeding ? 'Seeding…' : 'Seed predefined catalogue'}
        </button>
      </div>
      {seedResult && (
        <div className="catalogue-seed-result" role="status">
          Database {seedResult.databaseName}: {seedResult.categories.inserted} categories inserted, {seedResult.categories.alreadyExisting} already existed; {seedResult.skills.inserted} skills inserted, {seedResult.skills.alreadyExisting} already existed.
        </div>
      )}
      {error && <div className="error-box">{error}</div>}
      {loading ? <div className="catalogue-inline-empty">Loading catalogue…</div> : (
        <>
          <div className="catalogue-admin-forms">
            <form className="catalogue-admin-form" onSubmit={submitCategory}>
              <h4>{editingCategory ? 'Edit category' : 'Add category'}</h4>
              <input required maxLength="60" placeholder="Category name" value={categoryDraft.name} onChange={event => setCategoryDraft({ ...categoryDraft, name: event.target.value })} />
              <input maxLength="240" placeholder="Short description" value={categoryDraft.description} onChange={event => setCategoryDraft({ ...categoryDraft, description: event.target.value })} />
              <div className="catalogue-admin-inline">
                <input maxLength="40" placeholder="Icon name" value={categoryDraft.icon} onChange={event => setCategoryDraft({ ...categoryDraft, icon: event.target.value })} />
                <input type="number" min="0" max="999" aria-label="Category order" value={categoryDraft.order} onChange={event => setCategoryDraft({ ...categoryDraft, order: Number(event.target.value) })} />
              </div>
              <div className="catalogue-admin-actions">
                <button className="btn primary small"><Save size={14} /> {editingCategory ? 'Save category' : 'Add category'}</button>
                {editingCategory && <button type="button" className="btn secondary small" onClick={() => { setEditingCategory(''); setCategoryDraft(emptyCategory); }}><X size={14} /> Cancel</button>}
              </div>
            </form>

            <form className="catalogue-admin-form" onSubmit={submitSkill}>
              <h4>{editingSkill ? 'Edit skill' : 'Add skill'}</h4>
              <input required maxLength="80" placeholder="Skill name" value={skillDraft.name} onChange={event => setSkillDraft({ ...skillDraft, name: event.target.value })} />
              <select required value={skillDraft.category} onChange={event => setSkillDraft({ ...skillDraft, category: event.target.value })}>
                <option value="">Choose category</option>
                {catalogue.categories.filter(category => category.active).map(category => <option value={category.slug} key={category._id}>{category.name}</option>)}
              </select>
              <textarea rows="2" maxLength="300" placeholder="Skill description" value={skillDraft.description} onChange={event => setSkillDraft({ ...skillDraft, description: event.target.value })} />
              <input maxLength="1600" placeholder="Search keywords, comma separated" value={skillDraft.keywords} onChange={event => setSkillDraft({ ...skillDraft, keywords: event.target.value })} />
              <div className="catalogue-admin-checkboxes">
                <label><input type="checkbox" checked={skillDraft.featured} onChange={event => setSkillDraft({ ...skillDraft, featured: event.target.checked })} /> Recommended</label>
                <label><input type="checkbox" checked={skillDraft.popular} onChange={event => setSkillDraft({ ...skillDraft, popular: event.target.checked })} /> Popular</label>
              </div>
              <div className="catalogue-admin-actions">
                <button className="btn primary small"><Plus size={14} /> {editingSkill ? 'Save skill' : 'Add skill'}</button>
                {editingSkill && <button type="button" className="btn secondary small" onClick={() => { setEditingSkill(''); setSkillDraft(emptySkill); }}><X size={14} /> Cancel</button>}
              </div>
            </form>
          </div>

          <div className="catalogue-admin-lists">
            <div>
              <h4>Categories</h4>
              {catalogue.categories.map(category => (
                <div className="catalogue-admin-row" key={category._id}>
                  <div><strong>{category.name}</strong><small>{category.description}</small></div>
                  <div className="catalogue-admin-actions">
                    <span className={`status ${category.active ? 'completed' : ''}`}>{category.active ? 'Active' : 'Inactive'}</span>
                    <button className="text-btn" aria-label={`Edit ${category.name}`} onClick={() => editCategory(category)}><Edit3 size={15} /></button>
                    <button className="text-btn" aria-label={`${category.active ? 'Deactivate' : 'Activate'} ${category.name}`} onClick={() => setActive('category', category)}>{category.active ? <X size={15} /> : <Check size={15} />}</button>
                  </div>
                </div>
              ))}
            </div>
            <div>
              <h4>Skills</h4>
              {catalogue.skills.map(skill => (
                <div className="catalogue-admin-row" key={skill._id}>
                  <div><strong>{skill.name}</strong><small>{skill.category?.name || 'Uncategorised'}{skill.seeded ? ' · Predefined' : ' · Custom'}</small></div>
                  <div className="catalogue-admin-actions">
                    {skill.featured && <span className="status accepted">Recommended</span>}
                    {skill.popular && <span className="status completed">Popular</span>}
                    <span className={`status ${skill.active ? 'completed' : ''}`}>{skill.active ? 'Active' : 'Inactive'}</span>
                    <button className="text-btn" aria-label={`Edit ${skill.name}`} onClick={() => editSkill(skill)}><Edit3 size={15} /></button>
                    <button className="text-btn" aria-label={`${skill.active ? 'Deactivate' : 'Activate'} ${skill.name}`} onClick={() => setActive('skill', skill)}>{skill.active ? <X size={15} /> : <Check size={15} />}</button>
                  </div>
                </div>
              ))}
              {!catalogue.skills.length && <div className="catalogue-inline-empty">No catalogue skills yet.</div>}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
