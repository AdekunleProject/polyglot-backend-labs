import type { Backend } from './backend';
import { http } from './http';
import { demo } from '../demo/server';
import { DEMO } from '../lib/env';

export const api: Backend = DEMO ? demo : http;
export * from './types';
