import { getRandomValues } from 'expo-crypto';

// Keys come from Android's secure random generator. This must load before anything else.
const g = globalThis as unknown as { crypto?: { getRandomValues?: unknown } };
if (!g.crypto) g.crypto = {};
if (!g.crypto.getRandomValues) g.crypto.getRandomValues = getRandomValues;
