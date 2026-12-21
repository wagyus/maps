import { toWsUrl } from '../browser';

describe('toWsUrl', () => {
  const local = 'ws://localhost:62840/navigator';

  it.each([
    [local, 'http://localhost:5173/', local],
    [local, 'http://192.168.1.5:5173/', 'ws://192.168.1.5:62840/navigator'],
    [local, 'https://192.168.1.5:5443/', 'wss://192.168.1.5:5443/navigator'],
    [
      'wss://api.example/navigator',
      'https://example.com/',
      'wss://api.example/navigator',
    ],
  ])('converts %s for %s', (configured, page, expected) => {
    expect(toWsUrl(configured, new URL(page))).toBe(expected);
  });
});
