import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Building2, Plus, ArrowRight, Vote } from 'lucide-react';
import { Button } from '../../components/button';
import type { Organization } from '../../types';

type Props = {
  onSelect: (orgId: string) => void;
  onCreateNew: () => void;
};

export function OrgSelect({ onSelect, onCreateNew }: Props) {
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.from('organizations').select('*').order('created_at').then(({ data }) => {
      setOrgs(data || []);
      setLoading(false);
    });
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center">
        <div className="animate-spin h-8 w-8 border-2 border-white border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-white/10 rounded-2xl mb-4">
            <Vote className="text-white" size={32} />
          </div>
          <h1 className="text-3xl font-bold text-white">Voting System</h1>
          <p className="text-blue-200 mt-2">Select your organization to continue</p>
        </div>

        {orgs.length > 0 ? (
          <div className="space-y-3 mb-6">
            {orgs.map(org => (
              <button
                key={org.id}
                onClick={() => onSelect(org.id)}
                className="w-full bg-white/10 hover:bg-white/20 backdrop-blur border border-white/20 rounded-xl p-4 flex items-center gap-4 transition-all group text-left"
              >
                <div className="h-12 w-12 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0 overflow-hidden">
                  {org.logo_url ? (
                    <img src={org.logo_url} alt={org.name} className="h-full w-full object-contain" />
                  ) : (
                    <Building2 className="text-white" size={24} />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-white font-semibold truncate">{org.name}</div>
                  <div className="text-blue-200 text-sm mt-0.5">/{org.slug}</div>
                </div>
                <ArrowRight className="text-white/50 group-hover:text-white transition-colors flex-shrink-0" size={20} />
              </button>
            ))}
          </div>
        ) : (
          <div className="text-center py-12 text-blue-200">
            <Building2 size={48} className="mx-auto mb-3 opacity-50" />
            <p>No organizations yet. Create the first one!</p>
          </div>
        )}

        <Button
          onClick={onCreateNew}
          variant="outline"
          className="w-full bg-white/5 border-white/30 text-white hover:bg-white/15"
        >
          <Plus size={16} /> Add New Organization
        </Button>
      </div>
    </div>
  );
}
