import { keepScreenOn, toWsUrl } from '../browser';

describe('keepScreenOn', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(navigator, 'wakeLock');
  });

  it('asks again when a touch ends, if refused at first', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const request = vi
      .fn()
      .mockRejectedValueOnce(new Error('Permission was denied'))
      .mockResolvedValue({ released: false });
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: { request },
    });

    keepScreenOn();
    await vi.waitFor(() => expect(console.warn).toHaveBeenCalledOnce());

    document.dispatchEvent(new Event('pointerdown'));
    expect(request).toHaveBeenCalledTimes(1);
    document.dispatchEvent(new Event('touchend'));
    expect(request).toHaveBeenCalledTimes(2);

    // it's on now, so there's nothing left to ask for.
    await new Promise(resolve => setTimeout(resolve));
    document.dispatchEvent(new Event('click'));
    expect(request).toHaveBeenCalledTimes(2);
  });
});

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
