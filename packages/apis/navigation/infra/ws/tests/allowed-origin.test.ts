import { describe, expect, it } from 'vitest';
import { isAllowedOrigin } from '../allowed-origin';

const allowedOrigin = 'http://localhost:5173';
const check = (origin?: string, host?: string, allowLan = true) =>
  isAllowedOrigin(origin, host, { allowedOrigin, allowLan });

describe('isAllowedOrigin', () => {
  it('always allows the configured origin', () => {
    expect(check(allowedOrigin, 'localhost:62840', false)).toBe(true);
    expect(check(allowedOrigin, 'localhost:62840')).toBe(true);
  });

  it('allows pages on the same IP address, only when LAN is allowed', () => {
    const origin = 'http://192.168.1.5:5173';
    expect(check(origin, '192.168.1.5:62840')).toBe(true);
    expect(check('http://[fd00::1]:5173', '[fd00::1]:62840')).toBe(true);
    expect(check(origin, '192.168.1.5:62840', false)).toBe(false);
  });

  it('allows pages with the same address and port as the server', () => {
    const origin = 'https://192.168.1.5:5443';
    expect(check(origin, '192.168.1.5:5443')).toBe(true);
    expect(check(origin, '192.168.1.9:5443')).toBe(false);
    expect(check(origin, '192.168.1.5:5443', false)).toBe(false);
    expect(check('https://evil.example:5443', 'evil.example:5443')).toBe(false);
  });

  it('rejects everything else', () => {
    expect(check(undefined, '192.168.1.5:62840')).toBe(false);
    expect(check('null', '192.168.1.5:62840')).toBe(false);
    expect(check('http://192.168.1.5:5173', undefined)).toBe(false);
    expect(check('http://192.168.1.9:5173', '192.168.1.5:62840')).toBe(false);
    expect(check('http://192.168.1.5:8080', '192.168.1.5:62840')).toBe(false);
    expect(check('http://evil.example:5173', 'evil.example:62840')).toBe(false);
  });
});
