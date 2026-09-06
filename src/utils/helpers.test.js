import { describe, expect, it } from 'vitest';
import { distanceKm, prettyStatus } from './helpers';

describe('location helpers', () => {
  it('calculates zero distance for the same point', () => expect(distanceKm({ lat: 12.9, lng: 77.6 }, { lat: 12.9, lng: 77.6 })).toBe(0));
  it('makes booking states displayable', () => expect(prettyStatus('confirmed')).toBe('Confirmed'));
});
