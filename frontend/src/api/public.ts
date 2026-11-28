import { apiFetch } from './client';

export interface PublicEventDetail {
  slug: string;
  title: string;
  description: string | null;
  location: string;
  starts_at: string;
  ends_at: string;
  capacity: number;
  status: 'open' | 'closed';
  registered_count: number;
}

export interface CreateRegistrationInput {
  full_name: string;
  email: string;
  organization?: string | null;
  contact_number: string;
}

export interface RegistrationReceiptItem {
  id: number;
  full_name: string;
  email: string;
  event_title: string;
  registered_at: string;
  email_status: 'pending' | 'sent' | 'failed' | 'skipped';
}

export async function getPublicEvent(slug: string): Promise<PublicEventDetail> {
  return apiFetch<PublicEventDetail>(
    `/api/public/events/${encodeURIComponent(slug)}`
  );
}

export async function registerAttendee(
  slug: string,
  payload: CreateRegistrationInput
): Promise<RegistrationReceiptItem> {
  return apiFetch<RegistrationReceiptItem>(
    `/api/public/events/${encodeURIComponent(slug)}/registrations`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}
