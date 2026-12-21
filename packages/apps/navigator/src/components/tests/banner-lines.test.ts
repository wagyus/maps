import { toBannerLines } from '../text';

describe('toBannerLines', () => {
  it.each([
    [
      { text: 'Exit 74', toward: 'Julian Rd' },
      { exit: '74', name: 'Julian Rd' },
    ],
    [
      { text: 'Exit 71 to US-93 South', toward: 'Phoenix' },
      { exit: '71', name: 'US-93 South', toward: 'Phoenix' },
    ],
    [{ text: 'Exit 136A' }, { exit: '136A' }],
    [{ text: 'Exit 12 A-B to I-5' }, { exit: '12 A-B', name: 'I-5' }],
    [{ text: 'Exit Only' }, { name: 'Exit Only' }],
    [{ text: 'I-5 North' }, { name: 'I-5 North' }],
    [{ icon: 'is5' }, {}],
  ])('splits %o', (banner, expected) => {
    expect(toBannerLines(banner)).toEqual(expected);
  });
});
