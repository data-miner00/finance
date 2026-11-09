import { apiDelete } from './api';

const path = '/dataManagement';

export async function deleteAllData(signal?: AbortSignal): Promise<void> {
	return apiDelete(`${path}`, signal);
}
