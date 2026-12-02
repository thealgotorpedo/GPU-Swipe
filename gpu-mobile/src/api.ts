import * as SecureStore from 'expo-secure-store';
import { createClient } from './client.mjs';
export { ApiError } from './client.mjs';
const request = createClient({ baseUrl: process.env.EXPO_PUBLIC_API_URL, getToken: () => SecureStore.getItemAsync('gpu-token') });
export async function api<T>(path: string, method = 'GET', body?: unknown, authenticated = true): Promise<T> {
  return await request(path, method, body, authenticated) as T;
}
