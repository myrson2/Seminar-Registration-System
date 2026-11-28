import { apiFetch } from './client';

export interface CreateEventInput {
  title: string;
  description?: string | null;
  location: string;
  starts_at: string;
  ends_at: string;
  capacity: number;
}

export interface UpdateEventInput {
  title?: string;
  description?: string | null;
  location?: string;
  starts_at?: string;
  ends_at?: string;
  capacity?: number;
  status?: 'open' | 'closed';
}

export interface EventDetail {
  id: number;
  slug: string;
  title: string;
  description: string | null;
  location: string;
  starts_at: string;
  ends_at: string;
  capacity: number;
  status: 'open' | 'closed';
  registered_count: number;
  created_at: string;
  updated_at: string;
}

export interface EventSummaryItem {
  id: number;
  slug: string;
  title: string;
  starts_at: string;
  status: 'open' | 'closed';
  registered_count: number;
  capacity: number;
}

export interface AttendeeItem {
  id: number;
  full_name: string;
  email: string;
  organization: string | null;
  contact_number: string;
  qr_token: string;
  email_status: 'pending' | 'sent' | 'failed' | 'skipped';
  registered_at: string;
  checked_in_at: string | null;
}

export interface ResendResponse {
  registration_id: number;
  email_status: string;
}

export interface CheckInAttendee {
  full_name: string;
  email: string;
  checked_in_at: string;
}

export interface CheckInResult {
  result: 'checked_in' | 'already_checked_in';
  checked_in_at: string;
  attendee: CheckInAttendee;
}

export async function createEvent(
  token: string,
  payload: CreateEventInput
): Promise<EventDetail> {
  return apiFetch<EventDetail>('/api/events', {
    method: 'POST',
    token,
    body: JSON.stringify(payload),
  });
}

export async function listEvents(token: string): Promise<EventSummaryItem[]> {
  return apiFetch<EventSummaryItem[]>('/api/events', {
    token,
  });
}

export async function getEvent(token: string, eventId: number): Promise<EventDetail> {
  return apiFetch<EventDetail>(`/api/events/${eventId}`, {
    token,
  });
}

export async function updateEvent(
  token: string,
  eventId: number,
  patch: UpdateEventInput
): Promise<EventDetail> {
  return apiFetch<EventDetail>(`/api/events/${eventId}`, {
    method: 'PATCH',
    token,
    body: JSON.stringify(patch),
  });
}

export async function setEventStatus(
  token: string,
  eventId: number,
  status: 'open' | 'closed'
): Promise<EventDetail> {
  const action = status === 'closed' ? 'close' : 'open';
  return apiFetch<EventDetail>(`/api/events/${eventId}/${action}`, {
    method: 'POST',
    token,
  });
}

export async function listAttendees(
  token: string,
  eventId: number
): Promise<AttendeeItem[]> {
  return apiFetch<AttendeeItem[]>(`/api/events/${eventId}/registrations`, {
    token,
  });
}

export async function resendTicket(
  token: string,
  eventId: number,
  registrationId: number
): Promise<ResendResponse> {
  return apiFetch<ResendResponse>(
    `/api/events/${eventId}/registrations/${registrationId}/resend`,
    {
      method: 'POST',
      token,
    }
  );
}

export async function checkInAttendee(
  token: string,
  eventId: number,
  qrToken: string
): Promise<CheckInResult> {
  return apiFetch<CheckInResult>(`/api/events/${eventId}/check-in`, {
    method: 'POST',
    token,
    body: JSON.stringify({ token: qrToken }),
  });
}
