import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { useApp } from '../../context/AppContext';
import { logout } from '../../lib/auth';
import { Button } from '../../components/button';
import { Input } from '../../components/input';
import { Modal } from '../../components/Modal';
import { Badge } from '../../components/Badge';
import { Card } from '../../components/card';
import { Plus, Search, Pencil, User, CheckCircle, XCircle, LogOut, Vote, UserCheck, Users } from 'lucide-react';
import type { Voter } from '../../types';

type VoterForm = {
  voter_id: string;
  voter_name: string;
  voter_name_ar: string;
  membership_type: 'full' | 'incomplete';
  phone: string;
  address: string;
  age: string;
  is_eligible: boolean;
};

const EMPTY: VoterForm = { voter_id: '', voter_name: '', voter_name_ar: '', membership_type: 'full', phone: '', address: '', age: '', is_eligible: true };

export function StaffPanel() {
  const { org, settings, session, setSession } = useApp();
  const [voters, setVoters] = useState<Voter[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<Voter | null>(null);
  const [form, setForm] = useState<VoterForm>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    if (!org) return;
    const { data } = await supabase.from('voters').select('*').eq('org_id', org.id).order('voter_name');
    setVoters(data || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, [org]);

  const openAdd = () => { setEditing(null); setForm(EMPTY); setError(''); setModal(true); };
  const openEdit = (v: Voter) => {
    setEditing(v);
    setForm({ voter_id: v.voter_id, voter_name: v.voter_name, voter_name_ar: v.voter_name_ar, membership_type: v.membership_type, phone: v.phone, address: v.address, age: String(v.age), is_eligible: v.is_eligible });
    setError('');
    setModal(true);
  };

  const save = async () => {
    if (!org || !form.voter_id.trim() || !form.voter_name.trim()) return setError('Voter ID and name are required');
    const age = parseInt(form.age) || 0;
    if (settings && settings.min_age > 0 && age > 0 && age < settings.min_age) {
      return setError(`Voter must be at least ${settings.min_age} years old`);
    }
    setSaving(true);
    setError('');
    const payload = { voter_id: form.voter_id, voter_name: form.voter_name, voter_name_ar: form.voter_name_ar, membership_type: form.membership_type, phone: form.phone, address: form.address, age, is_eligible: form.is_eligible, org_id: org.id };
    if (editing) {
      const { error: e } = await supabase.from('voters').update(payload).eq('id', editing.id);
      if (e) { setError(e.message); setSaving(false); return; }
    } else {
      const { error: e } = await supabase.from('voters').insert(payload);
      if (e) { setError(e.message); setSaving(false); return; }
    }
    await load();
    setModal(false);
    setSaving(false);
  };

  const toggleEligible = async (v: Voter) => {
    await supabase.from('voters').update({ is_eligible: !v.is_eligible }).eq('id', v.id);
    await load();
  };

  const handleLogout = async () => {
    await logout();
    setSession(null);
  };

  const filtered = voters.filter(v => !search || v.voter_name.toLowerCase().includes(search.toLowerCase()) || v.voter_id.includes(search));
  const stats = { total: voters.length, eligible: voters.filter(v => v.is_eligible).length, voted: voters.filter(v => v.has_voted).length };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center gap-3">
          {org?.logo_url ? (
            <img src={org.logo_url} alt={org.name} className="h-8 w-8 object-contain" />
          ) : (
            <div className="h-8 w-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: org?.theme_color }}>
              <Vote size={16} style={{ color: org?.theme_text_color }} />
            </div>
          )}
          <div>
            <div className="font-semibold text-gray-900 text-sm">{org?.name}</div>
            <div className="text-xs text-gray-500">Staff: {session?.username}</div>
          </div>
          <div className="ml-auto">
            <Button variant="ghost" size="sm" onClick={handleLogout}><LogOut size={14} /> Logout</Button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">Voter Management</h1>
          <Button size="sm" onClick={openAdd}><Plus size={14} /> Add Voter</Button>
        </div>

        <div className="grid grid-cols-3 gap-4">
          {[
            { icon: Users, label: 'Total', value: stats.total, color: 'blue' },
            { icon: UserCheck, label: 'Eligible', value: stats.eligible, color: 'teal' },
            { icon: Vote, label: 'Voted', value: stats.voted, color: 'amber' },
          ].map(s => (
            <Card key={s.label} className="flex items-center gap-3 py-4">
              <div className={`h-10 w-10 rounded-xl flex items-center justify-center bg-${s.color}-50 flex-shrink-0`}>
                <s.icon size={20} className={`text-${s.color}-600`} />
              </div>
              <div>
                <div className="text-xl font-bold text-gray-900">{s.value}</div>
                <div className="text-xs text-gray-500">{s.label}</div>
              </div>
            </Card>
          ))}
        </div>

        <Card padding={false}>
          <div className="p-4 border-b border-gray-100">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search voters..." className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-[var(--color-primary)] focus:border-transparent" />
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center py-20"><div className="animate-spin h-8 w-8 border-2 border-[var(--color-primary)] border-t-transparent rounded-full" /></div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <User size={48} className="mx-auto mb-3 opacity-40" />
              <p>No voters found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-gray-500 border-b border-gray-100">
                    <th className="px-4 py-3 font-medium">Voter</th>
                    <th className="px-4 py-3 font-medium hidden sm:table-cell">ID</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filtered.map(v => (
                    <tr key={v.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <div className="font-medium text-gray-900">{v.voter_name}</div>
                        <div className="text-xs text-gray-400">{v.membership_type === 'full' ? 'Full membership' : 'Incomplete'}</div>
                      </td>
                      <td className="px-4 py-3 hidden sm:table-cell text-gray-600 font-mono text-xs">{v.voter_id}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <Badge variant={v.is_eligible ? 'green' : 'red'}>{v.is_eligible ? 'Eligible' : 'Ineligible'}</Badge>
                          {v.has_voted && <Badge variant="blue">Voted</Badge>}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => toggleEligible(v)} className={`p-1.5 rounded-lg transition-colors ${v.is_eligible ? 'text-emerald-600 hover:bg-emerald-50' : 'text-red-500 hover:bg-red-50'}`}>
                            {v.is_eligible ? <CheckCircle size={16} /> : <XCircle size={16} />}
                          </button>
                          <button onClick={() => openEdit(v)} className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg"><Pencil size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </main>

      <Modal open={modal} onClose={() => setModal(false)} title={editing ? 'Edit Voter' : 'Register Voter'} size="lg">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input label="Voter ID / CPR" value={form.voter_id} onChange={e => setForm(f => ({ ...f, voter_id: e.target.value }))} disabled={!!editing} />
            <Input label="Age" type="number" value={form.age} onChange={e => setForm(f => ({ ...f, age: e.target.value }))} hint={settings?.min_age ? `Min: ${settings.min_age}` : undefined} />
          </div>
          <Input label="Full Name (EN)" value={form.voter_name} onChange={e => setForm(f => ({ ...f, voter_name: e.target.value }))} />
          <Input label="Full Name (AR)" value={form.voter_name_ar} onChange={e => setForm(f => ({ ...f, voter_name_ar: e.target.value }))} />
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1 block">Membership Type</label>
              <select value={form.membership_type} onChange={e => setForm(f => ({ ...f, membership_type: e.target.value as 'full' | 'incomplete' }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-[var(--color-primary)]">
                <option value="full">Full Membership</option>
                <option value="incomplete">Incomplete Membership</option>
              </select>
            </div>
            <Input label="Phone" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
          </div>
          <Input label="Address" value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} />
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={form.is_eligible} onChange={e => setForm(f => ({ ...f, is_eligible: e.target.checked }))} className="rounded" />
            <span className="text-sm font-medium text-gray-700">Mark as Eligible</span>
          </label>
          {error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModal(false)}>Cancel</Button>
            <Button onClick={save} loading={saving}>Save</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
