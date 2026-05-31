import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { sha256 } from '../../lib/crypto';
import { logout } from '../../lib/auth';
import { useApp } from '../../context/AppContext';
import { Button } from '../../components/button';
import { Badge } from '../../components/Badge';
import { Vote, User, CheckCircle, LogOut, ChevronRight, ChevronLeft } from 'lucide-react';
import type { Candidate, Position } from '../../types';

type Choice = Record<string, string>;

export function VotingBooth() {
  const { org, settings, electionState, session, setSession } = useApp();
  const [positions, setPositions] = useState<Position[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [choices, setChoices] = useState<Choice>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [currentPositionIdx, setCurrentPositionIdx] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!org) return;
    const load = async () => {
      const [pRes, cRes] = await Promise.all([
        supabase.from('positions').select('*').eq('org_id', org.id).order('display_order'),
        supabase.from('candidates').select('*').eq('org_id', org.id),
      ]);
      setPositions(pRes.data || []);
      setCandidates(cRes.data || []);
      setLoading(false);
    };
    load();
  }, [org]);

  const handleSubmit = async () => {
    if (!session?.voterId || !org) return;
    setSubmitting(true);
    setError('');
    try {
      const voterIdHash = await sha256(session.voterId);
      const choiceArray = Object.entries(choices).map(([position_id, candidate_id]) => ({ position_id, candidate_id }));
      const { error: voteErr } = await supabase.from('votes').insert({ org_id: org.id, voter_id_hash: voterIdHash, choices: choiceArray });
      if (voteErr) throw new Error('Vote already submitted or error occurred');
      await supabase.from('voters').update({ has_voted: true }).eq('org_id', org.id).eq('voter_id', session.voterId);
      setSubmitted(true);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to submit vote');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setSession(null);
  };

  if (!electionState?.is_open) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4" style={{ background: `linear-gradient(135deg, ${org?.theme_color}15 0%, #f8fafc 100%)` }}>
        <div className="text-center max-w-sm">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gray-100 mb-4">
            <Vote size={36} className="text-gray-400" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Voting Not Open</h2>
          <p className="text-gray-500 mb-6">The voting session has not started yet or has ended.</p>
          <Button variant="outline" onClick={handleLogout}><LogOut size={16} /> Logout</Button>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4" style={{ background: `linear-gradient(135deg, ${org?.theme_color}15 0%, #f8fafc 100%)` }}>
        <div className="text-center max-w-sm">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-emerald-100 mb-4">
            <CheckCircle size={40} className="text-emerald-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Vote Submitted!</h2>
          <p className="text-gray-500 mb-2">Your vote has been recorded anonymously.</p>
          <p className="text-gray-400 text-sm mb-6">Thank you for participating in the election.</p>
          <Button variant="outline" onClick={handleLogout}><LogOut size={16} /> Exit</Button>
        </div>
      </div>
    );
  }

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="animate-spin h-8 w-8 border-2 border-[var(--color-primary)] border-t-transparent rounded-full" />
    </div>
  );

  const primaryColor = org?.theme_color || '#1e40af';
  const textColor = org?.theme_text_color || '#ffffff';

  if (settings?.candidate_rule === 'by_name') {
    return <ByNameVoting candidates={candidates} choices={choices} setChoices={setChoices} onSubmit={handleSubmit} submitting={submitting} error={error} org={org} onLogout={handleLogout} primaryColor={primaryColor} textColor={textColor} />;
  }

  return (
    <ByPositionVoting
      positions={positions}
      candidates={candidates}
      choices={choices}
      setChoices={setChoices}
      onSubmit={handleSubmit}
      submitting={submitting}
      error={error}
      org={org}
      onLogout={handleLogout}
      primaryColor={primaryColor}
      textColor={textColor}
      currentIdx={currentPositionIdx}
      setCurrentIdx={setCurrentPositionIdx}
    />
  );
}

function ByPositionVoting({
  positions, candidates, choices, setChoices, onSubmit, submitting, error, org, onLogout, primaryColor, textColor, currentIdx, setCurrentIdx
}: {
  positions: Position[];
  candidates: Candidate[];
  choices: Choice;
  setChoices: (c: Choice) => void;
  onSubmit: () => void;
  submitting: boolean;
  error: string;
  org: { name: string; logo_url: string } | null;
  onLogout: () => void;
  primaryColor: string;
  textColor: string;
  currentIdx: number;
  setCurrentIdx: (i: number) => void;
}) {
  const currentPosition = positions[currentIdx];
  const positionCandidates = candidates.filter(c => c.position_id === currentPosition?.id);
  const isLast = currentIdx === positions.length - 1;
  const selectedCount = Object.keys(choices).length;

  return (
    <div className="min-h-screen flex flex-col" style={{ background: `linear-gradient(135deg, ${primaryColor}10 0%, #f8fafc 100%)` }}>
      <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center gap-3">
        {org?.logo_url ? (
          <img src={org.logo_url} alt={org.name} className="h-8 w-8 object-contain" />
        ) : (
          <div className="h-8 w-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: primaryColor }}>
            <Vote size={16} style={{ color: textColor }} />
          </div>
        )}
        <span className="font-semibold text-gray-900 flex-1">{org?.name}</span>
        <Badge variant="green">Voting Open</Badge>
        <button onClick={onLogout} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100"><LogOut size={16} /></button>
      </header>

      <div className="flex items-center gap-1 px-4 py-2 bg-white border-b border-gray-100 overflow-x-auto">
        {positions.map((p, i) => (
          <button
            key={p.id}
            onClick={() => setCurrentIdx(i)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
              i === currentIdx ? 'text-[var(--color-primary-text)]' : choices[p.id] ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-600'
            }`}
            style={i === currentIdx ? { backgroundColor: primaryColor, color: textColor } : {}}
          >
            {choices[p.id] && <CheckCircle size={10} />}
            {p.name}
          </button>
        ))}
      </div>

      <main className="flex-1 max-w-2xl mx-auto w-full px-4 py-6">
        {currentPosition ? (
          <>
            <div className="mb-6">
              <h2 className="text-xl font-bold text-gray-900">{currentPosition.name}</h2>
              {currentPosition.name_ar && <p className="text-gray-500 text-sm" dir="rtl">{currentPosition.name_ar}</p>}
              <p className="text-gray-500 text-sm mt-1">Select one candidate</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
              {positionCandidates.map(c => {
                const isSelected = choices[currentPosition.id] === c.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => setChoices({ ...choices, [currentPosition.id]: c.id })}
                    className={`flex items-start gap-3 p-4 rounded-xl border-2 text-left transition-all ${
                      isSelected ? 'shadow-md' : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm'
                    }`}
                    style={isSelected ? { borderColor: primaryColor, backgroundColor: `${primaryColor}08` } : {}}
                  >
                    <div className="h-14 w-14 rounded-xl bg-gray-100 flex items-center justify-center flex-shrink-0 overflow-hidden">
                      {c.image_url ? (
                        <img src={c.image_url} alt={c.full_name} className="h-full w-full object-cover" />
                      ) : (
                        <User size={28} className="text-gray-400" />
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="font-semibold text-gray-900">{c.full_name}</div>
                      {c.full_name_ar && <div className="text-sm text-gray-500" dir="rtl">{c.full_name_ar}</div>}
                      {c.qualifications && <div className="text-xs text-gray-400 mt-1 line-clamp-2">{c.qualifications}</div>}
                    </div>
                    {isSelected && (
                      <div className="h-6 w-6 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: primaryColor }}>
                        <CheckCircle size={14} style={{ color: textColor }} />
                      </div>
                    )}
                  </button>
                );
              })}
              {positionCandidates.length === 0 && (
                <div className="col-span-2 text-center py-12 text-gray-400">No candidates for this position</div>
              )}
            </div>

            <div className="flex justify-between items-center">
              <Button variant="outline" onClick={() => setCurrentIdx(Math.max(0, currentIdx - 1))} disabled={currentIdx === 0}>
                <ChevronLeft size={16} /> Previous
              </Button>
              {isLast ? (
                <div className="flex flex-col items-end gap-2">
                  <span className="text-xs text-gray-500">{selectedCount} of {positions.length} positions selected</span>
                  {error && <p className="text-xs text-red-600">{error}</p>}
                  <Button onClick={onSubmit} loading={submitting} style={{ backgroundColor: primaryColor, color: textColor }}>
                    <Vote size={16} /> Submit Vote
                  </Button>
                </div>
              ) : (
                <Button onClick={() => setCurrentIdx(currentIdx + 1)} style={{ backgroundColor: primaryColor, color: textColor }}>
                  Next <ChevronRight size={16} />
                </Button>
              )}
            </div>
          </>
        ) : (
          <div className="text-center py-20 text-gray-400">No positions configured</div>
        )}
      </main>
    </div>
  );
}

function ByNameVoting({
  candidates, choices, setChoices, onSubmit, submitting, error, org, onLogout, primaryColor, textColor
}: {
  candidates: Candidate[];
  choices: Choice;
  setChoices: (c: Choice) => void;
  onSubmit: () => void;
  submitting: boolean;
  error: string;
  org: { name: string; logo_url: string } | null;
  onLogout: () => void;
  primaryColor: string;
  textColor: string;
}) {
  const [search, setSearch] = useState('');
  const filtered = candidates.filter(c => !search || c.full_name.toLowerCase().includes(search.toLowerCase()) || c.full_name_ar?.includes(search));
  const selectedCount = Object.keys(choices).length;

  const toggle = (c: Candidate) => {
    const next = { ...choices };
    if (next[c.position_id] === c.id) {
      delete next[c.position_id];
    } else {
      next[c.position_id] = c.id;
    }
    setChoices(next);
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ background: `linear-gradient(135deg, ${primaryColor}10 0%, #f8fafc 100%)` }}>
      <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center gap-3">
        {org?.logo_url ? (
          <img src={org.logo_url} alt={org.name} className="h-8 w-8 object-contain" />
        ) : (
          <div className="h-8 w-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: primaryColor }}>
            <Vote size={16} style={{ color: textColor }} />
          </div>
        )}
        <span className="font-semibold text-gray-900 flex-1">{org?.name}</span>
        <Badge variant="green">Voting Open</Badge>
        <button onClick={onLogout} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100"><LogOut size={16} /></button>
      </header>

      <main className="flex-1 max-w-2xl mx-auto w-full px-4 py-6">
        <div className="mb-6">
          <h2 className="text-xl font-bold text-gray-900">Select Candidates</h2>
          <p className="text-gray-500 text-sm mt-1">You may select one candidate per position. {selectedCount} selected.</p>
        </div>

        <div className="mb-4">
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search candidates..."
            className="w-full px-4 py-2 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-[var(--color-primary)] focus:border-transparent"
          />
        </div>

        <div className="space-y-2 mb-6">
          {filtered.map(c => {
            const isSelected = choices[c.position_id] === c.id;
            return (
              <button
                key={c.id}
                onClick={() => toggle(c)}
                className={`w-full flex items-center gap-3 p-4 rounded-xl border-2 text-left transition-all ${
                  isSelected ? 'shadow-md' : 'border-gray-200 bg-white hover:border-gray-300'
                }`}
                style={isSelected ? { borderColor: primaryColor, backgroundColor: `${primaryColor}08` } : {}}
              >
                <div className="h-12 w-12 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0 overflow-hidden">
                  {c.image_url ? (
                    <img src={c.image_url} alt={c.full_name} className="h-full w-full object-cover" />
                  ) : (
                    <User size={22} className="text-gray-400" />
                  )}
                </div>
                <div className="flex-1">
                  <div className="font-semibold text-gray-900">{c.full_name}</div>
                  {c.full_name_ar && <div className="text-xs text-gray-500" dir="rtl">{c.full_name_ar}</div>}
                </div>
                <div className={`h-6 w-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all`}
                  style={{ borderColor: isSelected ? primaryColor : '#d1d5db', backgroundColor: isSelected ? primaryColor : 'transparent' }}>
                  {isSelected && <CheckCircle size={12} style={{ color: textColor }} />}
                </div>
              </button>
            );
          })}
          {filtered.length === 0 && <div className="text-center py-12 text-gray-400">No candidates found</div>}
        </div>

        {error && <p className="text-sm text-red-600 mb-3">{error}</p>}
        <Button onClick={onSubmit} loading={submitting} className="w-full" style={{ backgroundColor: primaryColor, color: textColor }}>
          <Vote size={16} /> Submit Vote ({selectedCount} selected)
        </Button>
      </main>
    </div>
  );
}
