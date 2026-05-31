import { supabase } from './supabase';
import { sha256, generateToken } from './crypto';

export type UserSession = {
  userId: string;
  userType: 'admin' | 'staff' | 'voter' | 'super_admin';
  orgId: string | null;
  token: string;
  username?: string;
  voterId?: string;
};

const SESSION_KEY = 'voting_session';

export function getSession(): UserSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as UserSession;
    return session;
  } catch {
    return null;
  }
}

export function setSession(session: UserSession) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

export async function loginAdmin(username: string, password: string, orgId: string): Promise<UserSession> {
  const hash = await sha256(password);

  const { data: admin, error } = await supabase
    .from('admin_accounts')
    .select('*')
    .eq('username', username)
    .eq('password_hash', hash)
    .eq('is_active', true)
    .maybeSingle();

  if (error || !admin) throw new Error('Invalid credentials');
  if (admin.org_id && admin.org_id !== orgId) throw new Error('Not authorized for this organization');

  const token = generateToken();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  await supabase.from('sessions').insert({
    user_id: admin.id,
    user_type: admin.is_super_admin ? 'super_admin' : 'admin',
    org_id: orgId,
    token,
    expires_at: expiresAt,
  });

  const session: UserSession = {
    userId: admin.id,
    userType: admin.is_super_admin ? 'super_admin' : 'admin',
    orgId,
    token,
    username: admin.username,
  };

  setSession(session);
  return session;
}

export async function loginStaff(username: string, password: string, orgId: string): Promise<UserSession> {
  const hash = await sha256(password);

  const { data: staff, error } = await supabase
    .from('staff_accounts')
    .select('*')
    .eq('username', username)
    .eq('password_hash', hash)
    .eq('org_id', orgId)
    .eq('is_active', true)
    .maybeSingle();

  if (error || !staff) throw new Error('Invalid credentials');

  const token = generateToken();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  await supabase.from('sessions').insert({
    user_id: staff.id,
    user_type: 'staff',
    org_id: orgId,
    token,
    expires_at: expiresAt,
  });

  const session: UserSession = {
    userId: staff.id,
    userType: 'staff',
    orgId,
    token,
    username: staff.username,
  };

  setSession(session);
  return session;
}

export async function loginVoter(voterId: string, orgId: string): Promise<UserSession> {
  const { data: voter, error } = await supabase
    .from('voters')
    .select('*')
    .eq('voter_id', voterId)
    .eq('org_id', orgId)
    .eq('is_eligible', true)
    .eq('has_voted', false)
    .maybeSingle();

  if (error || !voter) throw new Error('Voter not found or not eligible');

  const token = generateToken();
  const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();

  await supabase.from('sessions').insert({
    user_id: voter.id,
    user_type: 'voter',
    org_id: orgId,
    token,
    expires_at: expiresAt,
  });

  const session: UserSession = {
    userId: voter.id,
    userType: 'voter',
    orgId,
    token,
    voterId: voter.voter_id,
  };

  setSession(session);
  return session;
}

export async function logout() {
  const session = getSession();
  if (session) {
    await supabase.from('sessions').delete().eq('token', session.token);
  }
  clearSession();
}
