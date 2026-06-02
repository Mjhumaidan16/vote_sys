const API_BASE = 'http://localhost:8080/api';

export interface OrganizationPayload {
  name: string;
  positions: string[];
  voterCount: Number;
  logo_url: string;
  theme_color: string;
  theme_text_color: string;
  report_bg_url: string;
  admin_username: string;
  admin_password: string;
  min_age: number;
  candidate_rule: 'by_position' | 'by_name';
  membership_required: boolean;
  allow_incomplete_membership: boolean;
}

export interface VoterData {
  name: string;
  cpr?: number;
  phone?: string;
  membership_status?: 'full' | 'incomplete';
  date_of_birth?: string;
}

export interface OrganizationSettings {
  _id: string;
  name: string;

  candidate_rule: 'by_position' | 'by_name';

  positions: string[];

  theme_color: string;
  theme_text_color: string;

  logo_url?: string;
  report_bg_url?: string;
}

export const organizationAPI = {
  getSettings: async (
    organizationId: string
  ): Promise<OrganizationSettings> => {

    const response = await fetch(
      `${API_BASE}/organizations/settings/${organizationId}`
    );

    if (!response.ok) {
      throw new Error('Failed to load organization settings');
    }

    return response.json();
  }
}


export const setupAPI = {
  createOrganization: async (payload: OrganizationPayload) => {
    const response = await fetch(`${API_BASE}/organizations/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.detail || 'Failed to create organization');
    }

    return data;
  },

  uploadVoters: async (
    organizationId: string,
    voters: VoterData[],
  ) => {
    const response = await fetch(`${API_BASE}/voters/bulk-upload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        organization_id: organizationId,
        voters,
      }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.detail || 'Failed to upload voters');
    }

    return data;
  },
};