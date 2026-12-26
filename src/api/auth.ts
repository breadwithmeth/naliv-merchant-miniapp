import { request, unwrapData } from './client';
import type { PackerEmployee } from '../store/auth';
import type { ApiEnvelope, PackerBusiness, PackerBusinessesData } from '../types/api';

export type PackerLoginData = {
  token: string;
  employee: PackerEmployee;
};

export async function loginPacker(params: { login: string; password: string }) {
  const payload = await request<ApiEnvelope<PackerLoginData>>(
    '/api/employee/packer/auth/login',
    {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify(params),
    },
  );

  const data = unwrapData(payload);
  if (!data?.token) {
    throw new Error('Сервер не вернул токен');
  }
  return data;
}

/**
 * Магазины комплектовщика. Токен передаётся явно: сразу после логина
 * он ещё не сохранён в хранилище.
 */
export async function getPackerBusinesses(token?: string): Promise<PackerBusiness[]> {
  const payload = await request<ApiEnvelope<PackerBusinessesData>>(
    '/api/employee/packer/businesses?page=1&limit=200',
    token ? { headers: { Authorization: `Bearer ${token}` } } : {},
  );

  const data = unwrapData(payload);
  if (Array.isArray(data)) return data as PackerBusiness[];
  return data?.businesses ?? [];
}
