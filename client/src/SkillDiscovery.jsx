import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft, BriefcaseBusiness, CheckCircle, Clock, GraduationCap, HeartHandshake,
  Laptop, MapPin, Search, ShieldAlert, Sparkles, Star, Stethoscope, Users, Wrench, X,
} from 'lucide-react';

const categoryIcons = {
  Stethoscope,
  GraduationCap,
  Scale: BriefcaseBusiness,
  Wrench,
  Laptop,
  HeartHandshake,
  ShieldAlert,
  BriefcaseBusiness,
};

const experienceLabel = value => value || 'Experience not listed';

function SkillCard({ skill, onSelect, compact = false }) {
  const Icon = categoryIcons[skill.icon] || categoryIcons[skill.category?.icon] || Sparkles;
  return (
    <button className={`catalogue-skill-card${compact ? ' compact' : ''}`} onClick={() => onSelect(skill)}>
      <span className="catalogue-skill-icon"><Icon size={18} /></span>
      <span className="catalogue-skill-copy">
        <strong>{skill.name}</strong>
        <small>{skill.category?.name || 'Community skill'}</small>
        {!compact && <span>{skill.description}</span>}
      </span>
      <span className="catalogue-skill-arrow">Explore</span>
    </button>
  );
}

function LoadingCards() {
  return (
    <div className="catalogue-grid" aria-label="Loading skills">
      {Array.from({ length: 6 }, (_, index) => <div className="catalogue-skeleton" key={index} />)}
    </div>
  );
}

export default function SkillDiscovery({ api, user, notify, RequestModal }) {
  const [catalogue, setCatalogue] = useState({ categories: [], skills: [], recommendations: [], popular: [] });
  const [catalogueLoading, setCatalogueLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [recentSearches, setRecentSearches] = useState([]);
  const [focused, setFocused] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedSkill, setSelectedSkill] = useState(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [people, setPeople] = useState([]);
  const [searching, setSearching] = useState(false);
  const [availability, setAvailability] = useState('');
  const [areaMode, setAreaMode] = useState('local');
  const [neighbourhood, setNeighbourhood] = useState('');
  const [requestPerson, setRequestPerson] = useState(null);
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);

  useEffect(() => {
    let active = true;
    api('/skills')
      .then(result => {
        if (active) setCatalogue(result);
      })
      .catch(error => {
        if (active) notify(error.message);
      })
      .finally(() => {
        if (active) setCatalogueLoading(false);
      });
    return () => { active = false; };
  }, []);

  const suggestions = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    if (!term) return [];
    return catalogue.skills
      .filter(skill => !selectedCategory || skill.category?.slug === selectedCategory)
      .filter(skill => [skill.name, skill.description, ...(skill.keywords || [])]
        .some(value => value.toLocaleLowerCase().includes(term)))
      .sort((left, right) => {
        const score = skill => {
          const name = skill.name.toLocaleLowerCase();
          if (name === term) return 3;
          if (name.startsWith(term)) return 2;
          if ((skill.keywords || []).some(keyword => keyword.toLocaleLowerCase() === term)) return 1;
          return 0;
        };
        return score(right) - score(left) || left.name.localeCompare(right.name);
      })
      .slice(0, 8);
  }, [catalogue.skills, query, selectedCategory]);

  const visibleSkills = useMemo(
    () => selectedCategory
      ? catalogue.skills.filter(skill => skill.category?.slug === selectedCategory)
      : catalogue.skills,
    [catalogue.skills, selectedCategory],
  );

  async function discover({ skill = selectedSkill, search = query.trim(), area = areaMode } = {}) {
    if (!skill && !search) return;
    const recent = skill?.name || search;
    setRecentSearches(current => [recent, ...current.filter(item => item.toLocaleLowerCase() !== recent.toLocaleLowerCase())].slice(0, 5));
    setSearching(true);
    setHasSearched(true);
    setPeople([]);
    try {
      const params = new URLSearchParams();
      if (skill) params.set('skill', skill.name);
      else params.set('q', search);
      if (!skill && selectedCategory) {
        const category = catalogue.categories.find(item => item.slug === selectedCategory);
        if (category) params.set('category', category.name);
      }
      if (availability) params.set('availability', availability);
      params.set('area', area);
      if (area === 'all' && neighbourhood.trim()) params.set('neighbourhood', neighbourhood.trim());
      const result = await api(`/users/skills?${params.toString()}`);
      setPeople(result.users);
    } catch (error) {
      notify(error.message);
    } finally {
      setSearching(false);
    }
  }

  function chooseSkill(skill) {
    setQuery(skill.name);
    setSelectedSkill(skill);
    setHasSearched(true);
    setSelectedCategory(skill.category?.slug || '');
    setFocused(false);
    discover({ skill });
  }

  async function viewProfile(person) {
    setProfile(null);
    setProfileLoading(true);
    try {
      const profileParams = new URLSearchParams({ area: areaMode });
      if (areaMode === 'all' && neighbourhood.trim()) profileParams.set('neighbourhood', neighbourhood.trim());
      const result = await api(`/users/${person._id}?${profileParams.toString()}`);
      setProfile(result.user);
    } catch (error) {
      notify(error.message);
    } finally {
      setProfileLoading(false);
    }
  }

  const activeCategory = catalogue.categories.find(category => category.slug === selectedCategory);

  return (
    <div className="skill-discovery">
      {selectedSkill || hasSearched ? (
        <div className="section-head discovery-heading">
          <div>
            <button className="discovery-back" onClick={() => { setSelectedSkill(null); setHasSearched(false); setPeople([]); }}>
              <ArrowLeft size={15} /> All skills
            </button>
            <span className="eyebrow">NEIGHBOURS WITH THIS SKILL</span>
            <h1>{selectedSkill?.name || `Search: ${query.trim()}`}</h1>
            <p>Discover real registered neighbours and their availability.</p>
          </div>
        </div>
      ) : (
        <div className="section-head">
          <div>
            <span className="eyebrow">YOUR LOCAL NETWORK</span>
            <h1>Explore skills</h1>
            <p>Discover skills shared by neighbours in {user.neighbourhood}.</p>
          </div>
        </div>
      )}

      <section className="catalogue-search-panel">
        <div className="catalogue-search-box">
          <Search size={19} />
          <input
            value={query}
            placeholder="Search a skill, profession or keyword..."
            aria-label="Search skills"
            aria-autocomplete="list"
            aria-expanded={focused && suggestions.length > 0}
            onFocus={() => setFocused(true)}
            onBlur={() => setTimeout(() => setFocused(false), 120)}
            onChange={event => {
              setQuery(event.target.value);
              setSelectedSkill(null);
              setHasSearched(false);
              setPeople([]);
            }}
            onKeyDown={event => {
              if (event.key === 'Enter') {
                setFocused(false);
                discover({ skill: null, search: query.trim() });
              }
              if (event.key === 'Escape') setFocused(false);
            }}
          />
          {query && <button className="catalogue-clear" aria-label="Clear search" onClick={() => {
            setQuery('');
            setSelectedSkill(null);
            setHasSearched(false);
            setPeople([]);
          }}><X size={17} /></button>}
          {focused && suggestions.length > 0 && (
            <div className="catalogue-suggestions" role="listbox">
              {suggestions.map(skill => {
                const Icon = categoryIcons[skill.icon] || Sparkles;
                return (
                  <button
                    type="button"
                    role="option"
                    key={skill._id}
                    onMouseDown={event => event.preventDefault()}
                    onClick={() => chooseSkill(skill)}
                  >
                    <Icon size={16} />
                    <span><strong>{skill.name}</strong><small>{skill.category?.name}</small></span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <button className="btn primary" onClick={() => discover({ skill: null, search: query.trim() })}>
          <Search size={16} /> Search neighbours
        </button>
      </section>

      {!query && !hasSearched && recentSearches.length > 0 && (
        <div className="recent-searches">
          <span>Recent searches</span>
          {recentSearches.map(term => (
            <button key={term} onClick={() => {
              setQuery(term);
              setSelectedSkill(null);
              discover({ skill: null, search: term });
            }}>{term}</button>
          ))}
        </div>
      )}

      {selectedSkill || hasSearched ? (
        <>
          <div className="discovery-filters">
            <label>
              <span>Availability</span>
              <select value={availability} onChange={event => setAvailability(event.target.value)}>
                <option value="">Any availability</option>
                <option>Available</option>
                <option>Busy</option>
                <option>Unavailable</option>
              </select>
            </label>
            <label>
              <span>Area</span>
              <select value={areaMode} onChange={event => setAreaMode(event.target.value)}>
                <option value="local">My neighbourhood</option>
                <option value="all">Broaden to all neighbourhoods</option>
              </select>
            </label>
            {areaMode === 'all' && (
              <label>
                <span>Filter neighbourhood</span>
                <input value={neighbourhood} onChange={event => setNeighbourhood(event.target.value)} placeholder="Any neighbourhood" />
              </label>
            )}
            <button className="btn secondary" onClick={() => discover()}>Apply filters</button>
          </div>
          <p className="results-label">
            {searching ? 'Searching neighbours...' : `${people.length} neighbours found`}
            <span> · {areaMode === 'local' ? user.neighbourhood : neighbourhood || 'All neighbourhoods'}</span>
          </p>
          {searching ? <LoadingCards /> : people.length ? (
            <div className="people-grid">
              {people.map(person => (
                <article className="person-card" key={person._id}>
                  <div className="card-top">
                    <div className="avatar large">{person.name?.[0]?.toUpperCase()}</div>
                    <span className={`availability ${person.availability === 'Available' ? 'green' : ''}`}>{person.availability}</span>
                  </div>
                  <h3>{person.name} {person.verified && <CheckCircle size={15} className="verified" />}</h3>
                  <p className="profession">{person.profession || 'Community member'}</p>
                  {areaMode === 'all' && <p className="discovery-neighbourhood"><MapPin size={13} /> {person.neighbourhood}</p>}
                  <div className="skill-tags">
                    {(person.skillDetails?.length ? person.skillDetails : (person.skills || []).map(name => ({ name })))
                      .map(item => <span key={item.name}>{item.name}</span>)}
                  </div>
                  <div className="person-meta">
                    <span><Star size={14} /> {person.ratingCount ? Number(person.ratingAverage).toFixed(1) : 'No ratings'} ({person.ratingCount || 0})</span>
                    <span><Clock size={13} /> {experienceLabel(person.experience)}</span>
                  </div>
                  <div className="discovery-actions">
                    <button className="btn secondary small" onClick={() => viewProfile(person)}>View profile</button>
                    <button className="btn primary small" onClick={() => setRequestPerson(person)}>Request help</button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="catalogue-empty">
              <div><Users size={24} /></div>
              <h3>No skilled neighbours found in your area yet.</h3>
              <p>Try broadening the area or check again as more neighbours add their skills.</p>
              {areaMode === 'local' && <button className="btn secondary" onClick={() => {
                setAreaMode('all');
                discover({ skill: selectedSkill, search: query.trim(), area: 'all' });
              }}>Broaden area search</button>}
            </div>
          )}
        </>
      ) : (
        <>
          <section className="category-section">
            <div className="catalogue-section-heading">
              <div><h2>Browse categories</h2><p>Choose an area of interest to see available skills.</p></div>
              {selectedCategory && <button className="text-btn" onClick={() => setSelectedCategory('')}>Clear category</button>}
            </div>
            <div className="skill-category-grid">
              {catalogue.categories.map(category => {
                const Icon = categoryIcons[category.icon] || Sparkles;
                return (
                  <button
                    className={`skill-category-card${selectedCategory === category.slug ? ' selected' : ''}`}
                    key={category._id}
                    onClick={() => setSelectedCategory(selectedCategory === category.slug ? '' : category.slug)}
                  >
                    <Icon size={19} />
                    <span><strong>{category.name}</strong><small>{category.description}</small></span>
                  </button>
                );
              })}
            </div>
          </section>

          {!query && !selectedCategory && (
            <>
              <section className="category-section">
                <div className="catalogue-section-heading"><div><h2>Recommended skills</h2><p>Popular starting points for your neighbourhood search.</p></div></div>
                {catalogueLoading ? <LoadingCards /> : catalogue.recommendations.length ? (
                  <div className="catalogue-grid">
                    {catalogue.recommendations.map(skill => <SkillCard key={skill._id} skill={skill} onSelect={chooseSkill} compact />)}
                  </div>
                ) : <div className="catalogue-inline-empty">No recommendations are available yet.</div>}
              </section>
              <section className="category-section">
                <div className="catalogue-section-heading"><div><h2>Popular skills</h2><p>Community skills to explore first.</p></div></div>
                {catalogueLoading ? <LoadingCards /> : catalogue.popular.length ? (
                  <div className="catalogue-grid">
                    {catalogue.popular.map(skill => <SkillCard key={skill._id} skill={skill} onSelect={chooseSkill} compact />)}
                  </div>
                ) : <div className="catalogue-inline-empty">Popular suggestions will appear as the catalogue grows.</div>}
              </section>
            </>
          )}

          <section className="category-section">
            <div className="catalogue-section-heading">
              <div>
                <h2>{activeCategory?.name || (query ? 'Matching skills' : 'All skills')}</h2>
                <p>{activeCategory?.description || 'Select a skill to find real registered neighbours.'}</p>
              </div>
              <span className="subtle-count">{visibleSkills.length} skills</span>
            </div>
            {catalogueLoading ? <LoadingCards /> : (
              <div className="catalogue-grid">
                {visibleSkills
                  .filter(skill => !query || suggestions.some(suggestion => suggestion._id === skill._id))
                  .map(skill => <SkillCard key={skill._id} skill={skill} onSelect={chooseSkill} />)}
              </div>
            )}
            {!catalogueLoading && !visibleSkills.length && (
              <div className="catalogue-empty">
                <div><Search size={23} /></div>
                <h3>No skills available in this category yet.</h3>
                <p>The catalogue can be expanded by an administrator.</p>
              </div>
            )}
            {!catalogueLoading && query && visibleSkills.length > 0 && suggestions.length === 0 && (
              <div className="catalogue-empty">
                <div><Search size={23} /></div>
                <h3>No catalogue skills match “{query}”.</h3>
                <p>Search neighbours anyway to look for matching professions and custom skills.</p>
              </div>
            )}
          </section>
        </>
      )}

      {profileLoading && <div className="modal-backdrop"><div className="modal"><p>Loading neighbour profile...</p></div></div>}
      {profile && (
        <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && setProfile(null)}>
          <div className="modal">
            <div className="modal-head"><h3>Neighbour profile</h3><button onClick={() => setProfile(null)} aria-label="Close profile"><X /></button></div>
            <div className="profile-preview">
              <div className="avatar large">{profile.name?.[0]?.toUpperCase()}</div>
              <h3>{profile.name} {profile.verified && <CheckCircle size={15} className="verified" />}</h3>
              <p>{profile.profession || 'Community member'} · {profile.neighbourhood}</p>
              <p>{profile.description || 'No profile description provided.'}</p>
              <div className="skill-tags">{(profile.skillDetails || []).map(item => (
                <span key={item.name}>{item.name}{item.experience ? ` · ${item.experience}` : ''}</span>
              ))}</div>
              <p className="profile-preview-rating"><Star size={14} /> {profile.ratingCount ? `${Number(profile.ratingAverage).toFixed(1)} (${profile.ratingCount} ratings)` : 'No community ratings yet'}</p>
              <button className="btn primary full" onClick={() => { setRequestPerson(profile); setProfile(null); }}>Request help</button>
            </div>
          </div>
        </div>
      )}
      {requestPerson && (
        <RequestModal
          api={api}
          person={{
            ...requestPerson,
            skills: [selectedSkill?.name || query.trim() || requestPerson.skillDetails?.[0]?.name || requestPerson.skills?.[0] || ''],
          }}
          close={() => setRequestPerson(null)}
          notify={notify}
        />
      )}
    </div>
  );
}
