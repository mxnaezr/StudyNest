import axios from 'axios';

const baseURL = process.env.EXPO_PUBLIC_API_BASE_URL || 'http://localhost:8080';

export const api = axios.create({
  baseURL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

// Add service-specific clients here once the backend ports and routes are confirmed.
export const API_BASE_URL = baseURL;
