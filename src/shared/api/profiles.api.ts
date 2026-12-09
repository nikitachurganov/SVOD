import axios from 'axios';
import api from '../lib/api';
import type { OnboardingState, UserProfile } from '../../types/profile';

/** Used when the server does not report the state (an older server): nobody is asked anything */
const NO_ONBOARDING: OnboardingState = {
  surveyCompleted: true,
  needsSurvey: false,
  dismissible: false,
  tourStatus: 'declined',
  tourStep: null,
};

interface MeResponse {
  id: string;
  firstName: string;
  lastName: string;
  middleName: string | null;
  fullName: string;
  email: string;
  phoneNumber: string;
  avatarUrl: string | null;
  avatarColor?: string | null;
  createdAt: string;
  role?: string;
  emailVerified?: boolean;
  emailVerificationAvailable?: boolean;
  onboarding?: OnboardingState;
}

const toProfile = (data: MeResponse): UserProfile => ({
  id: data.id,
  firstName: data.firstName,
  lastName: data.lastName,
  middleName: data.middleName,
  email: data.email,
  phoneNumber: data.phoneNumber,
  avatarUrl: data.avatarUrl,
  avatarColor: data.avatarColor ?? null,
  createdAt: data.createdAt,
  role: data.role ?? 'user',
  // An older server does not report it: nobody is asked to confirm
  emailVerified: data.emailVerified ?? true,
  emailVerificationAvailable: data.emailVerificationAvailable ?? false,
  onboarding: data.onboarding ?? NO_ONBOARDING,
});

/**
 * `null`: the server refused the session. Throws when the server did not answer or failed itself —
 * nothing is known about the session then, and the caller must not sign the person out.
 */
export const getProfileById = async (
  _userId: string,
): Promise<UserProfile | null> => {
  try {
    const { data } = await api.get<MeResponse>('/auth/me');
    return toProfile(data);
  } catch (error) {
    if (axios.isAxiosError(error) && (!error.response || error.response.status >= 500)) throw error;
    return null;
  }
};

export interface UpdateProfilePayload {
  firstName: string;
  lastName: string;
  middleName?: string | null;
}

/** Sets the profile photo (JPEG, PNG or WebP); the server explains a refusal in Russian */
export const uploadMyAvatar = async (file: File): Promise<UserProfile> => {
  const body = new FormData();
  body.append('file', file);
  const { data } = await api.post<MeResponse>('/auth/me/avatar', body, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return toProfile(data);
};

export const deleteMyAvatar = async (): Promise<UserProfile> => {
  const { data } = await api.delete<MeResponse>('/auth/me/avatar');
  return toProfile(data);
};

/** The colour of the letter avatar; null returns the default one */
export const setMyAvatarColor = async (color: string | null): Promise<UserProfile> => {
  const { data } = await api.put<MeResponse>('/auth/me/avatar-color', { color });
  return toProfile(data);
};

/** Changes the signed-in person's own name; throws on a server error so the form can show it */
export const updateMyProfile = async ({
  firstName,
  lastName,
  middleName,
}: UpdateProfilePayload): Promise<UserProfile> => {
  const { data } = await api.patch<MeResponse>('/auth/me', {
    first_name: firstName,
    last_name: lastName,
    middle_name: middleName?.trim() || null,
  });
  return toProfile(data);
};
