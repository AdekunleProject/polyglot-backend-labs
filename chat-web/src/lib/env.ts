export const DEMO = import.meta.env.VITE_DEMO === 'true' || import.meta.env.MODE === 'demo';
export const API_URL: string = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:3002';
