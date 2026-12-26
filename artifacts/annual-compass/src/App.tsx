import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import {
  ArrowLeft, ArrowRight, Check, Compass, Download, FileUp, Plus, Printer,
  RotateCcw, Trash2,
} from 'lucide-react';

type Outcome = '' | 'achieved' | 'partial' | 'missed' | 'irrelevant';
type GoalDecision = '' | 'Carry forward unchanged' | 'Modify and carry forward' | 'Put on hold' | 'Let it go' | 'Replace with something else';
type JourneyMode = '' | 'reflect' | 'direct';
type Goal = {
  id: string; title: string; category: string; description: string; outcome: Outcome;
  reason: string; obstacle: string; learning: string; decision: GoalDecision;
  decisionWhy: string; nextAction: string;
};
type ImportedGoal = Pick<Goal, 'title' | 'category' | 'description'>;
type Priority = { id: string; title: string; why: string; success: string };
type Objective = {
  id: string; title: string; category: string; priority: string; why: string; measure: string;
  q1: string; q2: string; q3: string; q4: string; obstacle: string; support: string;
};
type Plan = {
  version: number; journeyMode: JourneyMode; reviewYear: string; planYear: string; goals: Goal[];
  global: Record<'wins' | 'hardest' | 'patterns' | 'surprise' | 'proud' | 'stop' | 'start' | 'continue', string>;
  priorities: Priority[]; newGoals: Objective[]; vision: string; protected: string;
  tradeoffs: string; balance: string; reviewRhythm: string; accountability: string; step: number;
};

const STORAGE_KEY = 'annualCompass_plan_v1';
const LEGACY_KEY = 'annualCompass_open_v2';
const stages = ['Previous year', 'Review outcomes', 'Reflect deeply', 'Lessons & patterns', 'Decide what matters', 'Next-year vision', 'Action plan', 'Your compass'];
const outcomeLabels: Record<Outcome, string> = { '': 'Not reviewed', achieved: 'Achieved', partial: 'Partially achieved', missed: 'Not achieved', irrelevant: 'No longer relevant' };
const globalQuestions: Array<{ key: keyof Plan['global']; label: string; placeholder: string }> = [
  { key: 'wins', label: 'What were your biggest wins or most meaningful moments?', placeholder: 'Include achievements that may not have been on your original list.' },
  { key: 'hardest', label: 'What was the hardest part of the year?', placeholder: 'What challenged you most, and how did you respond?' },
  { key: 'patterns', label: 'What patterns do you notice across your goals?', placeholder: 'For example: competing priorities, overcommitting, consistency, waiting for the right moment, or strong support systems.' },
  { key: 'surprise', label: 'What surprised you about the year?', placeholder: 'Something that changed, worked out differently or mattered more than expected.' },
  { key: 'proud', label: 'What are you most proud of, beyond the checklist?', placeholder: 'Consider character, relationships, resilience, service and personal growth.' },
  { key: 'stop', label: 'What should you stop doing?', placeholder: 'A habit, commitment, approach or pattern that is costing you.' },
  { key: 'start', label: 'What should you start doing?', placeholder: 'A new practice, system, boundary or conversation.' },
  { key: 'continue', label: 'What should you continue doing?', placeholder: 'What served you well and deserves to remain.' },
];
const emptyPlan = (): Plan => {
  const now = new Date().getFullYear();
  return {
    version: 1, journeyMode: '', reviewYear: String(now - 1), planYear: String(now), goals: [],
    global: { wins: '', hardest: '', patterns: '', surprise: '', proud: '', stop: '', start: '', continue: '' },
    priorities: [], newGoals: [], vision: '', protected: '', tradeoffs: '', balance: '',
    reviewRhythm: '', accountability: '', step: 0,
  };
};
const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown) => typeof value === 'string' ? value : '';
const uid = () => typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const normalizeGoal = (item: unknown): Goal | null => {
  if (!isRecord(item)) return null;
  const outcomes: Outcome[] = ['', 'achieved', 'partial', 'missed', 'irrelevant'];
  const decisions: GoalDecision[] = ['', 'Carry forward unchanged', 'Modify and carry forward', 'Put on hold', 'Let it go', 'Replace with something else'];
  return {
    id: text(item.id) || uid(), title: text(item.title), category: text(item.category), description: text(item.description),
    outcome: outcomes.includes(item.outcome as Outcome) ? item.outcome as Outcome : '',
    reason: text(item.reason), obstacle: text(item.obstacle), learning: text(item.learning),
    decision: decisions.includes(item.decision as GoalDecision) ? item.decision as GoalDecision : '',
    decisionWhy: text(item.decisionWhy), nextAction: text(item.nextAction),
  };
};
const normalizePriority = (item: unknown): Priority | null => isRecord(item) ? {
  id: text(item.id) || uid(), title: text(item.title), why: text(item.why), success: text(item.success),
} : null;
const normalizeObjective = (item: unknown): Objective | null => isRecord(item) ? {
  id: text(item.id) || uid(), title: text(item.title), category: text(item.category),
  priority: ['High', 'Medium', 'Low'].includes(text(item.priority)) ? text(item.priority) : (['High', 'Medium', 'Low'].includes(text(item.progress)) ? text(item.progress) : 'Medium'),
  why: text(item.why), measure: text(item.measure), q1: text(item.q1), q2: text(item.q2), q3: text(item.q3), q4: text(item.q4),
  obstacle: text(item.obstacle), support: text(item.support),
} : null;
function validatePlan(input: unknown): Plan | null {
  if (!isRecord(input) || !Array.isArray(input.goals) || !Array.isArray(input.priorities) || !Array.isArray(input.newGoals)) return null;
  const base = emptyPlan();
  const globalSource = isRecord(input.global) ? input.global : {};
  const outcomes = ['achieved', 'partial', 'missed', 'irrelevant', ''];
  const goals = input.goals.slice(0, 500).map(normalizeGoal).filter((g): g is Goal => !!g);
  if (goals.some((g) => !outcomes.includes(g.outcome))) return null;
  const journeyMode: JourneyMode = input.journeyMode === 'reflect' || input.journeyMode === 'direct' ? input.journeyMode : '';
  const savedStep = Number.isInteger(input.step) ? Math.max(0, Math.min(7, Number(input.step))) : 0;
  return {
    ...base, ...input,
    version: 1, journeyMode,
    reviewYear: text(input.reviewYear) || base.reviewYear, planYear: text(input.planYear) || base.planYear,
    goals,
    global: Object.fromEntries(globalQuestions.map(({ key }) => [key, text(globalSource[key])])) as Plan['global'],
    priorities: input.priorities.slice(0, 500).map(normalizePriority).filter((p): p is Priority => !!p),
    newGoals: input.newGoals.slice(0, 500).map(normalizeObjective).filter((g): g is Objective => !!g),
    vision: text(input.vision), protected: text(input.protected), tradeoffs: text(input.tradeoffs), balance: text(input.balance),
    reviewRhythm: text(input.reviewRhythm), accountability: text(input.accountability),
    step: journeyMode === 'direct' ? Math.max(6, savedStep) : savedStep,
  };
}
function loadPlan(): Plan {
  try {
    const current = localStorage.getItem(STORAGE_KEY);
    if (current) {
      const parsed = validatePlan(JSON.parse(current));
      if (parsed) return parsed;
    }
    const old = localStorage.getItem(LEGACY_KEY);
    if (old) {
      const migrated = validatePlan(JSON.parse(old));
      if (migrated) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
        return migrated;
      }
    }
  } catch { /* Keep a fresh local plan if stored data is malformed or storage is unavailable. */ }
  return emptyPlan();
}

const headerAliases = {
  title: ['title', 'goal', 'goal title', 'goal name', 'previous year goal', 'name', 'intention', 'objective', 'what did you plan to do', 'what did you want to achieve'],
  category: ['category', 'area', 'area category', 'goal category', 'domain'],
  description: ['description', 'details', 'success', 'success criteria', 'what success looked like', 'what did success look like', 'what you hoped to achieve'],
};
const normalizeHeader = (value: string) => value.trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
function isGoalHeader(cells: string[]): boolean {
  const normalized = cells.map(normalizeHeader);
  return normalized.some((value) => headerAliases.title.includes(value))
    && normalized.some((value) => headerAliases.category.includes(value) || headerAliases.description.includes(value));
}
function parseDelimitedRows(input: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') { cell += '"'; i += 1; }
      else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"' && cell.trim() === '') quoted = true;
    else if (char === delimiter) { row.push(cell.trim()); cell = ''; }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[i + 1] === '\n') i += 1;
      row.push(cell.trim());
      if (row.some((value) => value)) rows.push(row);
      row = [];
      cell = '';
    } else cell += char;
  }
  if (quoted) throw new Error('A quoted field is not closed.');
  row.push(cell.trim());
  if (row.some((value) => value)) rows.push(row);
  return rows;
}
function rowsToImportedGoals(rows: string[][]): { goals: ImportedGoal[]; skipped: number } {
  if (!rows.length) return { goals: [], skipped: 0 };
  const first = rows[0].map(normalizeHeader);
  const titleIndex = first.findIndex((value) => headerAliases.title.includes(value));
  const categoryHeaderIndex = first.findIndex((value) => headerAliases.category.includes(value));
  const descriptionHeaderIndex = first.findIndex((value) => headerAliases.description.includes(value));
  const hasHeader = titleIndex !== -1 && (categoryHeaderIndex !== -1 || descriptionHeaderIndex !== -1);
  const categoryIndex = hasHeader ? categoryHeaderIndex : 1;
  const descriptionIndex = hasHeader ? descriptionHeaderIndex : 2;
  const dataRows = hasHeader ? rows.slice(1) : rows;
  const goals = dataRows.map((values) => ({
    title: values[hasHeader ? titleIndex : 0] || '',
    category: categoryIndex < 0 ? '' : values[categoryIndex] || '',
    description: descriptionIndex < 0 ? '' : values[descriptionIndex] || '',
  }));
  const valid = goals.filter((goal) => goal.title.trim());
  return { goals: valid.slice(0, 500), skipped: goals.length - valid.length + Math.max(0, valid.length - 500) };
}
function parseGoalImport(input: string, fileName = ''): { goals: ImportedGoal[]; skipped: number } {
  const content = input.replace(/^\uFEFF/, '').trim();
  if (!content) return { goals: [], skipped: 0 };
  if (content.startsWith('[') || content.startsWith('{')) {
    const decoded: unknown = JSON.parse(content);
    const records = Array.isArray(decoded) ? decoded : isRecord(decoded) && Array.isArray(decoded.goals) ? decoded.goals : null;
    if (!records) throw new Error('JSON must contain a list of goal records or an Annual Compass backup.');
    const goals = records.map((record): ImportedGoal => {
      if (typeof record === 'string') return { title: record.trim(), category: '', description: '' };
      if (!isRecord(record)) return { title: '', category: '', description: '' };
      return {
        title: text(record.title) || text(record.goal) || text(record.name) || text(record.intention) || text(record.objective),
        category: text(record.category) || text(record.area) || '',
        description: text(record.description) || text(record.details) || text(record.success) || '',
      };
    });
    const valid = goals.filter((goal) => goal.title.trim());
    return { goals: valid.slice(0, 500), skipped: goals.length - valid.length + Math.max(0, valid.length - 500) };
  }
  const lines = content.split(/\r?\n/).filter((line) => line.trim());
  const headerDelimiter = content.includes('\t') ? '\t' : content.includes('|') ? '|' : ',';
  const hasRecognizedHeader = isGoalHeader(parseDelimitedRows(lines[0] || '', headerDelimiter)[0] || []);
  if (content.includes('|')) {
    return rowsToImportedGoals(parseDelimitedRows(content, '|'));
  }
  const isDelimitedFile = /\.(csv|tsv)$/i.test(fileName);
  if (content.includes('\t') || isDelimitedFile || hasRecognizedHeader) {
    const delimiter = fileName.toLowerCase().endsWith('.tsv') || content.includes('\t') ? '\t' : ',';
    return rowsToImportedGoals(parseDelimitedRows(content, delimiter));
  }
  if (lines.length) {
    const goals = lines.map((line) => ({ title: line.trim(), category: '', description: '' }));
    return { goals: goals.slice(0, 500), skipped: Math.max(0, goals.length - 500) };
  }
  return { goals: [], skipped: 0 };
}

function Field({ label, value, onChange, placeholder, type = 'textarea', hint, id }: {
  label: string; value: string; onChange: (value: string) => void; placeholder?: string;
  type?: 'textarea' | 'input' | 'select'; hint?: string; id: string;
}) {
  return <div className="field">
    <label htmlFor={id}>{label}</label>
    {type === 'textarea' ? <textarea id={id} data-testid={id} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
      : <input id={id} data-testid={id} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />}
    {hint && <small>{hint}</small>}
  </div>;
}
function SelectField({ label, value, options, onChange, id }: { label: string; value: string; options: Array<[string, string]>; onChange: (value: string) => void; id: string }) {
  return <div className="field">
    <label htmlFor={id}>{label}</label>
    <select id={id} data-testid={id} value={value} onChange={(event) => onChange(event.target.value)}>
      {options.map(([optionValue, title]) => <option key={optionValue} value={optionValue}>{title}</option>)}
    </select>
  </div>;
}
function Card({ title, subtitle, badge, children, onRemove, removeLabel }: {
  title: string; subtitle?: string; badge?: ReactNode; children: ReactNode; onRemove?: () => void; removeLabel?: string;
}) {
  return <article className="card">
    <div className="card-head"><div><div className="card-title">{title}</div>{subtitle && <div className="card-subtitle">{subtitle}</div>}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>{badge}{onRemove && <button className="button remove" type="button" aria-label={removeLabel} onClick={onRemove} data-testid="button-remove-item"><Trash2 size={13} />Remove</button>}</div>
    </div>{children}
  </article>;
}

function App() {
  const [plan, setPlan] = useState<Plan>(loadPlan);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [notice, setNotice] = useState('');
  const currentYear = new Date().getFullYear();
  const [directYear, setDirectYear] = useState(() => {
    const savedYear = Number(plan.planYear);
    return savedYear === currentYear || savedYear === currentYear + 1 ? String(savedYear) : String(currentYear + 1);
  });
  const fileRef = useRef<HTMLInputElement>(null);
  const goalImportFileRef = useRef<HTMLInputElement>(null);
  const [goalEntryMode, setGoalEntryMode] = useState<'manual' | 'import'>('manual');
  const [goalImportText, setGoalImportText] = useState('');
  const [goalImportPreview, setGoalImportPreview] = useState<ImportedGoal[]>([]);
  const [goalImportMessage, setGoalImportMessage] = useState('');
  const step = plan.step;
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(plan));
      setSavedAt(new Date());
    } catch { setNotice('Unable to save in this browser. Export a backup to keep your work.'); }
  }, [plan]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 3600);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const patch = (changes: Partial<Plan>) => setPlan((current) => ({ ...current, ...changes }));
  const startDirectPlanning = () => {
    setPlan((current) => ({ ...current, journeyMode: 'direct', planYear: directYear, step: 6 }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const startReflection = () => {
    setPlan((current) => ({ ...current, journeyMode: 'reflect', step: 0 }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const changeStartPath = () => patch({ journeyMode: '' });
  const updateGlobal = (key: keyof Plan['global'], value: string) => setPlan((current) => ({ ...current, global: { ...current.global, [key]: value } }));
  const updateGoal = (id: string, changes: Partial<Goal>) => setPlan((current) => ({ ...current, goals: current.goals.map((goal) => goal.id === id ? { ...goal, ...changes } : goal) }));
  const updatePriority = (id: string, changes: Partial<Priority>) => setPlan((current) => ({ ...current, priorities: current.priorities.map((item) => item.id === id ? { ...item, ...changes } : item) }));
  const updateObjective = (id: string, changes: Partial<Objective>) => setPlan((current) => ({ ...current, newGoals: current.newGoals.map((item) => item.id === id ? { ...item, ...changes } : item) }));
  const addGoal = () => patch({ goals: [...plan.goals, { id: uid(), title: '', category: '', description: '', outcome: '', reason: '', obstacle: '', learning: '', decision: '', decisionWhy: '', nextAction: '' }] });
  const previewGoalRecords = (content: string, fileName = '') => {
    try {
      const result = parseGoalImport(content, fileName);
      setGoalImportPreview(result.goals);
      setGoalImportMessage(result.goals.length
        ? `${result.goals.length} goal${result.goals.length === 1 ? '' : 's'} ready to review${result.skipped ? ` · ${result.skipped} row${result.skipped === 1 ? '' : 's'} skipped` : ''}.`
        : 'No goal titles found. Check the format and try again.');
    } catch (error) {
      setGoalImportPreview([]);
      setGoalImportMessage(error instanceof Error ? error.message : 'Could not read those goal records.');
    }
  };
  const handleGoalImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setGoalImportPreview([]);
      setGoalImportMessage('That file is larger than 5 MB. Choose a smaller file.');
    } else {
      previewGoalRecords(await file.text(), file.name);
    }
    event.target.value = '';
  };
  const addImportedGoals = () => {
    if (!goalImportPreview.length) return;
    const imported = goalImportPreview.map((goal) => ({
      id: uid(), ...goal, outcome: '' as Outcome, reason: '', obstacle: '', learning: '',
      decision: '' as GoalDecision, decisionWhy: '', nextAction: '',
    }));
    setPlan((current) => ({ ...current, goals: [...current.goals, ...imported] }));
    setGoalImportPreview([]);
    setGoalImportText('');
    setGoalImportMessage('');
    setGoalEntryMode('manual');
    setNotice(`${imported.length} previous-year goal${imported.length === 1 ? '' : 's'} added.`);
  };
  const addPriority = () => patch({ priorities: [...plan.priorities, { id: uid(), title: '', why: '', success: '' }] });
  const addObjective = () => patch({ newGoals: [...plan.newGoals, { id: uid(), title: '', category: '', priority: 'Medium', why: '', measure: '', q1: '', q2: '', q3: '', q4: '', obstacle: '', support: '' }] });
  const remove = (collection: 'goals' | 'priorities' | 'newGoals', id: string) => setPlan((current) => ({ ...current, [collection]: current[collection].filter((item) => item.id !== id) }));
  const go = (next: number) => {
    patch({ step: Math.max(0, Math.min(7, next)) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const field = (label: string, value: string, onChange: (value: string) => void, placeholder: string, id: string, type: 'textarea' | 'input' = 'textarea') =>
    <Field label={label} value={value} onChange={onChange} placeholder={placeholder} id={id} type={type} />;
  const outcomeBadge = (outcome: Outcome) => <span className={`pill ${outcome === 'achieved' ? 'done' : outcome === 'partial' ? 'partial' : outcome === 'missed' ? 'missed' : ''}`}>{outcomeLabels[outcome]}</span>;

  const stageContent = (): ReactNode => {
    if (!plan.journeyMode) return <>
      <div className="kicker">ANNUAL COMPASS · BEGIN HERE</div>
      <h2>How would you like to plan?</h2>
      <p className="lead">Choose a direct path to setting goals, or look back at the previous year and use what you learn to shape the years ahead. Your saved entries will stay in this browser.</p>
      <div className="start-paths">
        <section className="start-path">
          <div className="path-number">01</div>
          <h3>Go straight to your goals</h3>
          <p className="muted">Skip the reflection and build a practical list of goals for the year you choose.</p>
          <div className="year-choices" role="group" aria-label="Choose the year for your goals">
            <button className={`year-choice ${directYear === String(currentYear) ? 'selected' : ''}`} type="button" aria-pressed={directYear === String(currentYear)} onClick={() => setDirectYear(String(currentYear))}>
              <span>This year</span><strong>{currentYear}</strong>
            </button>
            <button className={`year-choice ${directYear === String(currentYear + 1) ? 'selected' : ''}`} type="button" aria-pressed={directYear === String(currentYear + 1)} onClick={() => setDirectYear(String(currentYear + 1))}>
              <span>Next year</span><strong>{currentYear + 1}</strong>
            </button>
          </div>
          <button className="button primary path-action" type="button" onClick={startDirectPlanning}>Start planning for {directYear}<ArrowRight size={14} /></button>
        </section>
        <section className="start-path">
          <div className="path-number">02</div>
          <h3>Reflect on the previous year</h3>
          <p className="muted">Review what happened, understand the outcomes, and carry those lessons into your coming-year goals.</p>
          <div className="path-spacer" />
          <button className="button secondary path-action" type="button" onClick={startReflection}>Start the reflection<ArrowRight size={14} /></button>
        </section>
      </div>
    </>;
    if (step === 0) return <>
      <div className="kicker">01 · Start with your intentions</div><h2>What did you set out to do?</h2>
      <p className="lead">Think back to the year you're reviewing. Add the goals, plans, resolutions or intentions you genuinely wanted to pursue. There is no fixed list, category limit or required number. Add whatever matters to you.</p>
      <div className="row">
        {field('Year being reviewed', plan.reviewYear, (value) => patch({ reviewYear: value }), 'e.g. 2026', 'review-year', 'input')}
        {field("Year you're planning for", plan.planYear, (value) => patch({ planYear: value }), 'e.g. 2027', 'plan-year', 'input')}
      </div>
      <div className="choice-grid">
        <div className="choice"><strong>Start with your own goals</strong><span>Career, family, faith, health, money, learning, relationships, experiences or anything else.</span></div>
        <div className="choice"><strong>Be as specific as you can</strong><span>You can add a short description, why it mattered and what you hoped would happen.</span></div>
      </div>
      <h3>Add your previous-year goals</h3>
      <p className="muted">Choose to enter goals one at a time or bring in a list of records.</p>
      <div className="entry-methods" role="group" aria-label="How to add previous-year goals">
        <button className={`entry-method ${goalEntryMode === 'manual' ? 'selected' : ''}`} type="button" aria-pressed={goalEntryMode === 'manual'} onClick={() => setGoalEntryMode('manual')}>
          <strong>Fill in details</strong><span>Add goals one at a time and edit each record here.</span>
        </button>
        <button className={`entry-method ${goalEntryMode === 'import' ? 'selected' : ''}`} type="button" aria-pressed={goalEntryMode === 'import'} onClick={() => setGoalEntryMode('import')}>
          <strong>Import or paste records</strong><span>Bring in a list, review it, then add it to your plan.</span>
        </button>
      </div>
      {goalEntryMode === 'import' && <div className="goal-import">
        <div className="goal-import-heading">
          <div><h4>Bring in goal records</h4><p className="muted">Import a CSV, TSV, JSON, or text file, or paste records below. Imported goals are added to your current list, not used to replace it.</p></div>
          <input ref={goalImportFileRef} className="file-hidden" type="file" accept=".csv,.tsv,.txt,.json,text/csv,text/tab-separated-values,application/json,text/plain" aria-label="Choose a file of previous-year goals" onChange={handleGoalImportFile} />
          <button className="button secondary" type="button" onClick={() => goalImportFileRef.current?.click()}><FileUp size={14} />Choose a file</button>
        </div>
        <div className="field">
          <label htmlFor="goal-import-paste">Paste your records</label>
          <textarea id="goal-import-paste" className="goal-import-textarea" value={goalImportText} onChange={(event) => { setGoalImportText(event.target.value); setGoalImportPreview([]); setGoalImportMessage(''); }} placeholder={'One goal per line, or use: Learn to cook | Home | Prepare one new recipe each week\n\nYou can also paste CSV with a header row: title, category, description'} />
          <small>For a plain list, put one goal on each line. Add category and description with vertical bars, or paste CSV with a header row.</small>
        </div>
        <div className="add-row">
          <button className="button primary" type="button" disabled={!goalImportText.trim()} onClick={() => previewGoalRecords(goalImportText)}><Check size={14} />Preview pasted goals</button>
          {goalImportPreview.length > 0 && <button className="button secondary" type="button" onClick={addImportedGoals}><Plus size={14} />Add {goalImportPreview.length} {goalImportPreview.length === 1 ? 'goal' : 'goals'}</button>}
        </div>
        {goalImportMessage && <p className="goal-import-message" role="status">{goalImportMessage}</p>}
        {goalImportPreview.length > 0 && <div className="goal-import-preview" aria-label="Goal import preview">
          <p className="muted"><strong>Review before adding</strong></p>
          {goalImportPreview.slice(0, 12).map((goal, index) => <div className="import-preview-row" key={`${goal.title}-${index}`}>
            <strong>{goal.title}</strong>{goal.category && <span>{goal.category}</span>}{goal.description && <p>{goal.description}</p>}
          </div>)}
          {goalImportPreview.length > 12 && <p className="hint">And {goalImportPreview.length - 12} more goals.</p>}
        </div>}
      </div>}
      <h3>Your previous-year goals</h3><p className="muted">You can edit, remove, or add more goals at any time.</p>
      {plan.goals.length ? plan.goals.map((goal) => <Card key={goal.id} title={goal.title || 'Untitled goal'} onRemove={() => remove('goals', goal.id)} removeLabel={`Remove ${goal.title || 'untitled goal'}`}>
        {field('What did you plan to do?', goal.title, (value) => updateGoal(goal.id, { title: value }), 'Give this goal a clear name.', `goal-title-${goal.id}`, 'input')}
        <div className="row">
          {field('Area or category (optional)', goal.category, (value) => updateGoal(goal.id, { category: value }), 'e.g. Career, family, health', `goal-category-${goal.id}`, 'input')}
          {field('What did success look like?', goal.description, (value) => updateGoal(goal.id, { description: value }), 'Describe what you hoped to achieve.', `goal-description-${goal.id}`)}
        </div>
      </Card>) : <div className="empty">You haven't added any goals yet. Start by adding the first thing you intended to accomplish.</div>}
      {goalEntryMode === 'manual' && <div className="add-row"><button className="button primary" type="button" onClick={addGoal} data-testid="button-add-goal"><Plus size={15} />Add a previous-year goal</button></div>}
      <p className="hint">Tip: Include goals you wrote down formally as well as important intentions you carried in your mind.</p>
    </>;
    if (step === 1) return <>
      <div className="kicker">02 · The reality check</div><h2>What actually happened?</h2>
      <p className="lead">Review each intention and record the outcome. Be honest, not harsh. An outcome is information, not a verdict on your worth.</p>
      {plan.goals.length ? plan.goals.map((goal) => <Card key={goal.id} title={goal.title || 'Untitled goal'} subtitle={goal.category || 'Uncategorised'} badge={goal.outcome ? outcomeBadge(goal.outcome) : undefined}>
        <SelectField label="How did this goal turn out?" value={goal.outcome} id={`goal-outcome-${goal.id}`} onChange={(value) => updateGoal(goal.id, { outcome: value as Outcome })} options={[['', 'Choose an outcome'], ['achieved', 'Achieved'], ['partial', 'Partially achieved'], ['missed', 'Not achieved'], ['irrelevant', 'No longer relevant']]} />
        <div className="hint">Choose the closest description. You can explain the detail in the next step.</div>
      </Card>) : <div className="empty">Go back and add at least one previous-year goal before reviewing outcomes.</div>}
    </>;
    if (step === 2) return <>
      <div className="kicker">03 · Reflect on the experience</div><h2>Understand each outcome</h2>
      <p className="lead">The questions below adapt to the outcome you selected. Your answers will inform the decisions you make for the coming year.</p>
      {plan.goals.length ? plan.goals.map((goal) => <Card key={goal.id} title={goal.title || 'Untitled goal'} badge={outcomeBadge(goal.outcome)}>
        <div className="soft">
          {goal.outcome === 'achieved' ? <>
            <h4>You achieved this. Understand what worked.</h4>
            {field('What specifically helped you achieve it?', goal.reason, (value) => updateGoal(goal.id, { reason: value }), 'Think about habits, decisions, support, timing or resources.', `reflection-reason-${goal.id}`)}
            {field('What did you learn about yourself?', goal.learning, (value) => updateGoal(goal.id, { learning: value }), 'What strengths or approaches did this reveal?', `reflection-learning-${goal.id}`)}
          </> : goal.outcome === 'partial' ? <>
            <h4>You made some progress. What explains the gap?</h4>
            {field('What progress did you make, and what remained unfinished?', goal.reason, (value) => updateGoal(goal.id, { reason: value }), 'Be specific about what happened.', `reflection-reason-${goal.id}`)}
            {field('What were the main obstacles?', goal.obstacle, (value) => updateGoal(goal.id, { obstacle: value }), 'For example: competing priorities, time, money, uncertainty, energy, support or circumstances.', `reflection-obstacle-${goal.id}`)}
            {field('What did this experience teach you?', goal.learning, (value) => updateGoal(goal.id, { learning: value }), 'What would you repeat or change?', `reflection-learning-${goal.id}`)}
          </> : goal.outcome === 'missed' ? <>
            <h4>This did not happen. Explore why without judging yourself.</h4>
            {field('What do you think was the main reason?', goal.reason, (value) => updateGoal(goal.id, { reason: value }), 'Was it deprioritised, unrealistic, forgotten, blocked or something else?', `reflection-reason-${goal.id}`)}
            {field('What got in the way in practice?', goal.obstacle, (value) => updateGoal(goal.id, { obstacle: value }), 'Describe the circumstances, competing demands or decisions involved.', `reflection-obstacle-${goal.id}`)}
            {field('Looking back, what would you do differently?', goal.learning, (value) => updateGoal(goal.id, { learning: value }), 'What would make success more likely next time?', `reflection-learning-${goal.id}`)}
          </> : goal.outcome === 'irrelevant' ? <>
            <h4>Your priorities or circumstances changed.</h4>
            {field('What changed, and why did this goal stop being relevant?', goal.reason, (value) => updateGoal(goal.id, { reason: value }), 'Describe what changed in your life, thinking or circumstances.', `reflection-reason-${goal.id}`)}
            {field('What did you learn from letting this goal go?', goal.learning, (value) => updateGoal(goal.id, { learning: value }), 'What does this tell you about your priorities?', `reflection-learning-${goal.id}`)}
          </> : <p className="muted">Choose an outcome above to open reflection questions tailored to this goal.</p>}
        </div>
      </Card>) : <div className="empty">Add and review your previous-year goals first.</div>}
    </>;
    if (step === 3) return <>
      <div className="kicker">04 · Step back and see the patterns</div><h2>What did the year teach you?</h2>
      <p className="lead">Now look across all your goals, not just one at a time. Think about the bigger picture: your choices, energy, commitments, environment and changing priorities.</p>
      {globalQuestions.slice(0, 5).map(({ key, label, placeholder }) => field(label, plan.global[key], (value) => updateGlobal(key, value), placeholder, `global-${key}`))}
      <h3>What do you want to change?</h3>
      {globalQuestions.slice(5).map(({ key, label, placeholder }) => field(label, plan.global[key], (value) => updateGlobal(key, value), placeholder, `global-${key}`))}
    </>;
    if (step === 4) return <>
      <div className="kicker">05 · Make intentional decisions</div><h2>What deserves a place in the next year?</h2>
      <p className="lead">An unfinished goal does not automatically deserve another year. Decide what still matters in light of what you now know. You can also add entirely new priorities.</p>
      {plan.goals.map((goal) => <Card key={goal.id} title={goal.title || 'Untitled goal'} badge={outcomeBadge(goal.outcome)}>
        <SelectField label="What do you want to do with this goal?" value={goal.decision} id={`goal-decision-${goal.id}`} onChange={(value) => updateGoal(goal.id, { decision: value as GoalDecision })} options={[
          ['', 'Choose a direction'], ['Carry forward unchanged', 'Carry forward unchanged'], ['Modify and carry forward', 'Modify and carry forward'], ['Put on hold', 'Put on hold'], ['Let it go', 'Let it go'], ['Replace with something else', 'Replace with something else'],
        ]} />
        {field('Why is this the right decision now?', goal.decisionWhy, (value) => updateGoal(goal.id, { decisionWhy: value }), 'Connect your decision to what you learned and what matters now.', `goal-decision-why-${goal.id}`)}
        {field('If carrying it forward or modifying it, what needs to change?', goal.nextAction, (value) => updateGoal(goal.id, { nextAction: value }), 'Make the next version more realistic or meaningful.', `goal-next-action-${goal.id}`)}
      </Card>)}
      <h3>New priorities</h3><p className="muted">What matters to you now that wasn't part of last year's plan?</p>
      {plan.priorities.map((item) => <Card key={item.id} title={item.title || 'New priority'} onRemove={() => remove('priorities', item.id)} removeLabel={`Remove ${item.title || 'new priority'}`}>
        {field('What new priority do you want to introduce?', item.title, (value) => updatePriority(item.id, { title: value }), 'Describe the new ambition or commitment.', `priority-title-${item.id}`, 'input')}
        {field('Why does it matter now?', item.why, (value) => updatePriority(item.id, { why: value }), 'What has changed or made this important?', `priority-why-${item.id}`)}
        {field('What would a good outcome look like?', item.success, (value) => updatePriority(item.id, { success: value }), 'Describe the result you would value.', `priority-success-${item.id}`)}
      </Card>)}
      <button className="button secondary" type="button" onClick={addPriority} data-testid="button-add-priority"><Plus size={15} />Add a new priority</button>
    </>;
    if (step === 5) return <>
      <div className="kicker">06 · Shape the year ahead</div><h2>What would make this a meaningful year?</h2>
      <p className="lead">Use your reflection to create a clear direction. Think about the person you want to become, the experiences you want to have and the outcomes you want to make real.</p>
      {field('In one or two paragraphs, describe the year you want to create.', plan.vision, (value) => patch({ vision: value }), 'Imagine it is the end of the year. What would make you feel that you used it well?', 'plan-vision')}
      <h3>Your defining achievements</h3><p className="muted">Choose a small number of outcomes that would make the biggest difference. They can come from carried-forward goals or entirely new ambitions.</p>
      {plan.newGoals.length ? <div className="muted">You've added {plan.newGoals.length} objectives in the action-planning stage. You can refine them there.</div> : <div className="empty">You will define specific objectives in the next step. First, write your overall vision above.</div>}
      {field('What must you protect or make time for?', plan.protected, (value) => patch({ protected: value }), 'People, practices, health, rest, learning or commitments that must not be crowded out.', 'plan-protected')}
      {field('What trade-offs are you willing to make?', plan.tradeoffs, (value) => patch({ tradeoffs: value }), 'What may need less of your time or attention to make room for what matters?', 'plan-tradeoffs')}
      {field('What would make this year feel balanced, not just productive?', plan.balance, (value) => patch({ balance: value }), 'Consider wellbeing, relationships, meaning, enjoyment and contribution.', 'plan-balance')}
    </>;
    if (step === 6) return <>
      <div className="kicker">{plan.journeyMode === 'direct' ? `GOALS FOR ${plan.planYear}` : '07 · Turn direction into action'}</div>
      <h2>{plan.journeyMode === 'direct' ? `Set your goals for ${plan.planYear}` : 'Build your practical plan'}</h2>
      <p className="lead">{plan.journeyMode === 'direct'
        ? 'Add the goals you want to work toward. For each one, set a measure of success, quarterly milestones, and the support you may need.'
        : 'Add objectives that support your vision. Give each one a measure of success, quarterly milestones and the support or resources it needs. Keep the plan ambitious but achievable.'}</p>
      {plan.newGoals.map((item) => <Card key={item.id} title={item.title || (plan.journeyMode === 'direct' ? 'New goal' : 'New objective')} onRemove={() => remove('newGoals', item.id)} removeLabel={`Remove ${item.title || (plan.journeyMode === 'direct' ? 'new goal' : 'new objective')}`}>
        {field(plan.journeyMode === 'direct' ? 'Goal' : 'Objective', item.title, (value) => updateObjective(item.id, { title: value }), 'What specifically do you want to achieve?', `objective-title-${item.id}`, 'input')}
        <div className="row">
          {field('Area / category', item.category, (value) => updateObjective(item.id, { category: value }), 'Your own category', `objective-category-${item.id}`, 'input')}
          <SelectField label="Priority" value={item.priority} id={`objective-priority-${item.id}`} onChange={(value) => updateObjective(item.id, { priority: value })} options={ [['High', 'High'], ['Medium', 'Medium'], ['Low', 'Low']] } />
        </div>
        {field('Why is this important?', item.why, (value) => updateObjective(item.id, { why: value }), 'How does it connect to your vision?', `objective-why-${item.id}`)}
        {field("How will you know you've succeeded?", item.measure, (value) => updateObjective(item.id, { measure: value }), 'A clear result, quantity, milestone or observable change.', `objective-measure-${item.id}`)}
        <h4>Quarterly milestones</h4>
        {field('Q1 — first three months', item.q1, (value) => updateObjective(item.id, { q1: value }), 'What is the first meaningful step?', `objective-q1-${item.id}`)}
        {field('Q2 — months four to six', item.q2, (value) => updateObjective(item.id, { q2: value }), 'What should be true by the middle of the year?', `objective-q2-${item.id}`)}
        {field('Q3 — months seven to nine', item.q3, (value) => updateObjective(item.id, { q3: value }), 'What progress should be visible?', `objective-q3-${item.id}`)}
        {field('Q4 — final three months', item.q4, (value) => updateObjective(item.id, { q4: value }), 'What needs to be completed or reviewed?', `objective-q4-${item.id}`)}
        {field("Likely obstacles and how you'll respond", item.obstacle, (value) => updateObjective(item.id, { obstacle: value }), "What could derail this, and what will you do?", `objective-obstacle-${item.id}`)}
        {field('People, time, money or resources needed', item.support, (value) => updateObjective(item.id, { support: value }), 'What support or resources will help?', `objective-support-${item.id}`)}
      </Card>)}
      {!plan.newGoals.length && <div className="empty">{plan.journeyMode === 'direct' ? 'You have not added any goals yet. Start with one important result and build from there.' : 'You haven’t added any objectives yet. Start with one important outcome and build from there.'}</div>}
      <button className="button primary" type="button" onClick={addObjective} data-testid="button-add-objective"><Plus size={15} />{plan.journeyMode === 'direct' ? 'Add a goal' : 'Add an objective'}</button>
      <h3>Accountability rhythm</h3>
      {field('When will you review your progress?', plan.reviewRhythm, (value) => patch({ reviewRhythm: value }), 'For example: a short monthly review and a deeper quarterly review.', 'plan-review-rhythm', 'input')}
      {field('Who or what will help keep you accountable?', plan.accountability, (value) => patch({ accountability: value }), 'A person, group, calendar reminder, journal or regular review.', 'plan-accountability')}
    </>;
    const achieved = plan.goals.filter((goal) => goal.outcome === 'achieved').length;
    const partial = plan.goals.filter((goal) => goal.outcome === 'partial').length;
    const missed = plan.goals.filter((goal) => goal.outcome === 'missed').length;
    const irrelevant = plan.goals.filter((goal) => goal.outcome === 'irrelevant').length;
    return <>
      <div className="kicker">08 · Your personal compass</div><h2>Your {plan.planYear || 'next-year'} plan at a glance</h2>
      <p className="lead">{plan.journeyMode === 'direct' ? 'Your goals are ready to review. Return to update them as the year unfolds.' : 'This is your working summary. Return to update your objectives as the year unfolds.'}</p>
      {plan.journeyMode === 'direct'
        ? <div className="stats"><div className="stat"><b>{plan.newGoals.length}</b><span>Goals for {plan.planYear}</span></div></div>
        : <div className="stats">
          <div className="stat"><b>{plan.goals.length}</b><span>Previous intentions</span></div>
          <div className="stat"><b>{achieved}</b><span>Achieved</span></div>
          <div className="stat"><b>{partial}</b><span>Partially achieved</span></div>
          <div className="stat"><b>{missed + irrelevant}</b><span>Not achieved / no longer relevant</span></div>
        </div>}
      {(plan.journeyMode !== 'direct' || plan.vision || plan.protected || plan.tradeoffs || plan.balance) && <section className="summary-block"><h3>Your vision</h3><div className="card summary-copy">{plan.vision || 'Your vision has not been written yet.'}
        {(plan.protected || plan.tradeoffs || plan.balance) && <div className="summary-q">
          {plan.protected && <div><b>Protect:</b> {plan.protected}</div>}{plan.tradeoffs && <div><b>Trade-offs:</b> {plan.tradeoffs}</div>}{plan.balance && <div><b>Balance:</b> {plan.balance}</div>}
        </div>}
      </div></section>}
      {plan.journeyMode !== 'direct' && <section className="summary-block"><h3>Year in review</h3>
        <div className="card summary-q">Outcomes: {achieved} achieved · {partial} partially achieved · {missed} not achieved · {irrelevant} no longer relevant
          {globalQuestions.map(({ key, label }) => plan.global[key] && <div key={key} style={{ marginTop: 8 }}><b>{label}</b><div className="summary-copy">{plan.global[key]}</div></div>)}
        </div>
      </section>}
      {plan.journeyMode !== 'direct' && <section className="summary-block"><h3>Decisions from the previous year</h3>
        {plan.goals.map((goal) => <div className="card" key={goal.id}><div className="card-head"><div><b>{goal.title || 'Untitled'}</b><div className="card-subtitle">{outcomeLabels[goal.outcome]}</div></div><span className="pill">{goal.decision || 'No decision'}</span></div>
          <div className="summary-q">{goal.decisionWhy || 'No reasoning recorded.'}{goal.nextAction && <div><b>Next action:</b> {goal.nextAction}</div>}</div>
        </div>)}
        {!plan.goals.length && <p className="muted">No previous-year goals added.</p>}
      </section>}
      {(plan.journeyMode !== 'direct' || plan.priorities.length > 0) && <section className="summary-block"><h3>New priorities</h3>
        {plan.priorities.map((item) => <div className="card" key={item.id}><b>{item.title || 'New priority'}</b><div className="summary-q">{item.why}{item.success && <div><b>Good outcome:</b> {item.success}</div>}</div></div>)}
        {!plan.priorities.length && <p className="muted">No additional priorities recorded.</p>}
      </section>}
      <section className="summary-block"><h3>{plan.journeyMode === 'direct' ? 'Goals and milestones' : 'Objectives and milestones'}</h3>
        {plan.newGoals.map((item) => <div className="card" key={item.id}><div className="card-head"><b>{item.title || (plan.journeyMode === 'direct' ? 'Untitled goal' : 'Untitled objective')}</b><span className="pill">{item.priority || 'Priority not set'}</span></div>
          <div className="card-subtitle">{item.category || 'Uncategorised'}</div>
          {item.why && <div className="summary-q"><b>Why:</b> {item.why}</div>}{item.measure && <div className="summary-q"><b>Success measure:</b> {item.measure}</div>}
          <div className="summary-q">{(['q1', 'q2', 'q3', 'q4'] as const).map((quarter) => <div key={quarter}><b>{quarter.toUpperCase()}:</b> {item[quarter] || 'Not set'}</div>)}
            {item.obstacle && <div><b>Obstacles:</b> {item.obstacle}</div>}{item.support && <div><b>Support / resources:</b> {item.support}</div>}
          </div>
        </div>)}
        {!plan.newGoals.length && <p className="muted">No {plan.journeyMode === 'direct' ? 'goals' : 'objectives'} added yet.</p>}
      </section>
      {(plan.reviewRhythm || plan.accountability) && <section className="summary-block"><h3>Keeping the plan alive</h3><div className="card summary-q">{plan.reviewRhythm && <div><b>Review rhythm:</b> {plan.reviewRhythm}</div>}{plan.accountability && <div><b>Accountability:</b> {plan.accountability}</div>}</div></section>}
      <div className="add-row no-print">
        <button className="button primary" type="button" onClick={exportBackup} data-testid="button-export"><Download size={14} />Export backup (JSON)</button>
        <button className="button secondary" type="button" onClick={() => window.print()} data-testid="button-print"><Printer size={14} />Print / Save as PDF</button>
        <button className="button secondary" type="button" onClick={() => fileRef.current?.click()} data-testid="button-import"><FileUp size={14} />Import backup</button>
        <input className="file-hidden" ref={fileRef} type="file" accept=".json,application/json" aria-label="Choose an Annual Compass JSON backup" onChange={importBackup} />
        <button className="button outline" type="button" onClick={resetPlan} data-testid="button-reset"><RotateCcw size={14} />Start a new plan</button>
      </div>
      <p className="hint">Your entries are saved in this browser on this device. Export a backup before clearing browser data or moving to another device.</p>
    </>;

    function exportBackup() {
      const blob = new Blob([JSON.stringify(plan, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url; anchor.download = `annual-compass-${plan.planYear || 'plan'}.json`; anchor.click();
      URL.revokeObjectURL(url);
      setNotice('Backup downloaded.');
    }
    async function importBackup(event: ChangeEvent<HTMLInputElement>) {
      const file = event.target.files?.[0];
      if (!file) return;
      try {
        const imported = validatePlan(JSON.parse(await file.text()));
        if (!imported) throw new Error('Invalid backup');
        setPlan({ ...imported, journeyMode: imported.journeyMode || 'reflect', step: 7 });
        setNotice('Your backup has been imported.');
      } catch {
        setNotice('That does not look like a valid Annual Compass backup. Your current plan is unchanged.');
      } finally { event.target.value = ''; }
    }
    function resetPlan() {
      if (window.confirm('Start a new plan? This will replace the plan saved in this browser. Export a backup first if you want to keep it.')) {
        const fresh = emptyPlan();
        setPlan(fresh);
        setNotice('A fresh plan is ready.');
      }
    }
  };

  const currentSaveText = savedAt ? `Saved on this device · ${savedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'Saving…';
  const isStart = !plan.journeyMode;
  const navigationStages = plan.journeyMode === 'direct'
    ? [{ label: 'Set your goals', index: 6 }, { label: 'Your plan', index: 7 }]
    : plan.journeyMode === 'reflect'
      ? stages.map((label, index) => ({ label, index }))
      : [];
  const journeyStep = plan.journeyMode === 'direct' ? step - 5 : step + 1;
  const journeyLength = plan.journeyMode === 'direct' ? 2 : 8;
  const panelLabel = isStart ? 'Choose your planning path' : plan.journeyMode === 'direct' ? (step === 6 ? 'Set your goals' : 'Your plan') : `Step ${step + 1}: ${stages[step]}`;
  return <div className="app-shell">
    <header className="app-header"><div className="header-inner">
      <div className="brand"><span className="brand-mark"><Compass size={14} /></span>ANNUAL COMPASS</div>
      <h1>Reflect. Learn. Move forward.</h1>
      <p>A guided space to make sense of the year you've had and shape the year you want.</p>
    </div></header>
    <main className="main">
      <div className="topline"><span aria-live="polite">{isStart ? 'Choose where to begin' : `Step ${journeyStep} of ${journeyLength}`}</span><span className="save-state" role="status"><span className="save-dot" />{currentSaveText}</span></div>
      {!isStart && <div className="progress-track" role="progressbar" aria-label="Journey progress" aria-valuemin={1} aria-valuemax={journeyLength} aria-valuenow={journeyStep}><div className="progress-fill" style={{ width: `${journeyStep / journeyLength * 100}%` }} /></div>}
      <div className={`workspace ${isStart ? 'workspace-start' : ''}`}>
        {!isStart && <nav className="journey" aria-label="Planning stages">
          <div className="journey-label">YOUR JOURNEY</div>
          {navigationStages.map(({ label, index }, visibleIndex) => <button key={`${index}-${label}`} className={`stage-button ${step === index ? 'active' : ''}`} type="button" aria-current={step === index ? 'step' : undefined} onClick={() => index <= step + 1 && go(index)} data-testid={`button-stage-${visibleIndex + 1}`}>
            <span className="stage-number">{String(visibleIndex + 1).padStart(2, '0')}</span><span>{label}</span>{index < step && <Check className="stage-check" size={13} />}
          </button>)}
          <button className="change-path-button" type="button" onClick={changeStartPath}>Choose a different starting path</button>
        </nav>}
        <section key={`${plan.journeyMode}-${step}`} className="panel" aria-live="polite" aria-label={panelLabel}>
          {stageContent()}
          {!isStart && <div className={`actions ${step === 7 ? 'actions-end' : ''}`}>
            {step > 0 && <button className="button secondary" type="button" onClick={plan.journeyMode === 'direct' && step === 6 ? changeStartPath : () => go(step - 1)} data-testid="button-previous"><ArrowLeft size={14} />{plan.journeyMode === 'direct' && step === 6 ? 'Change path' : 'Back'}</button>}
            {step < 7 ? <button className="button primary" type="button" onClick={() => go(step + 1)} data-testid="button-next">{plan.journeyMode === 'direct' ? 'Review your plan' : 'Continue'}<ArrowRight size={14} /></button>
              : <button className="button secondary" type="button" onClick={() => { window.scrollTo({ top: 0, behavior: 'smooth' }); setNotice('Your compass is ready whenever you are.'); }} data-testid="button-return-summary">Return to summary<Compass size={14} /></button>}
          </div>}
        </section>
      </div>
      <footer className="footer">Annual Compass · Your plans belong to you. Data is stored locally in this browser.</footer>
    </main>
    {notice && <div className="toast" role="status">{notice}</div>}
  </div>;
}

export default App;
