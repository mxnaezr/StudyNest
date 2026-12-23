import { Platform } from 'react-native';

// Update this once when your laptop's Wi-Fi / hotspot IP changes
export const LAN_HOST = '192.168.137.1';

export function serviceUrl(port: number, path = ''): string {
  const host = Platform.OS === 'web' ? 'localhost' : LAN_HOST;
  const cleanPath = path ? (path.startsWith('/') ? path : `/${path}`) : '';
  return `http://${host}:${port}${cleanPath}`;
}
