import { assertExists } from '@truckermudgeon/base/assert';
import { Preconditions, UnreachableError } from '@truckermudgeon/base/precon';
import type { GameContext } from '../../domain/game-context';
import type { LookupData, LookupService } from '../../domain/lookup-data';

export class LookupServiceImpl implements LookupService {
  constructor(
    private readonly atsLookups: LookupData | undefined,
    private readonly ets2Lookups: LookupData | undefined,
  ) {
    Preconditions.checkArgument(
      atsLookups != null || ets2Lookups != null,
      'map data is required for at least one game',
    );
  }

  getData(context: GameContext): LookupData {
    switch (context.map) {
      case 'usa':
        return assertExists(this.atsLookups, 'ATS map data is not loaded');
      case 'europe':
        return assertExists(this.ets2Lookups, 'ETS2 map data is not loaded');
      default:
        throw new UnreachableError(context.map);
    }
  }
}
