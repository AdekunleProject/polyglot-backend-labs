import { API_URL } from '../api/client';

/** A saved picture is either a full address (demo, links) or a path inside the bucket that the API serves. */
export const mediaUrl = (src: string): string => (!src || /^(https?:|data:|blob:|\/)/.test(src) ? src : `${API_URL}/media/${src.split('/').map(encodeURIComponent).join('/')}`);
