export type StaffRole = 'admin' | 'partner' | 'cashier' | 'courier';

export function getUserAuthHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const token = localStorage.getItem('qala_user_token') || '';
    return token ? { 'x-qala-user-token': token } : {};
  } catch {
    return {};
  }
}

export async function userFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers || {});
  const auth = getUserAuthHeaders();
  if (auth['x-qala-user-token']) {
    headers.set('x-qala-user-token', auth['x-qala-user-token']);
  }
  return fetch(input, { ...init, headers });
}

export function getStaffAuthHeaders(role: StaffRole): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const token = sessionStorage.getItem(`qala_staff_token_${role}`) || '';
    return token ? { 'x-qala-staff-token': token } : {};
  } catch {
    return {};
  }
}

export async function staffFetch(
  role: StaffRole,
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> {
  const headers = new Headers(init?.headers || {});
  const auth = getStaffAuthHeaders(role);
  if (auth['x-qala-staff-token']) {
    headers.set('x-qala-staff-token', auth['x-qala-staff-token']);
  }
  const res = await fetch(input, { ...init, headers });
  if (res.status === 401 && typeof window !== 'undefined') {
    try {
      sessionStorage.removeItem(`qala_staff_auth_${role}`);
      sessionStorage.removeItem(`qala_staff_token_${role}`);
      window.location.reload();
    } catch {
      // ignore
    }
  }
  return res;
}
