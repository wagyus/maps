import { PoiType } from '@truckermudgeon/navigation/constants';
import { action } from 'mobx';
import { observer } from 'mobx-react-lite';
import { RestWarning as RestWarningComponent } from '../components/RestWarning';
import { useNavSheetController } from '../services/context';
import { useControlsStore } from '../stores/hooks/use-controls';
import { useNavSheetStore } from '../stores/hooks/use-nav-sheet';

export const RestWarning = observer(() => {
  const controls = useControlsStore();
  const navSheet = useNavSheetStore();
  const navSheetController = useNavSheetController();
  if (!controls.restWarning) {
    return <></>;
  }
  return (
    <RestWarningComponent
      {...controls.restWarning}
      units={controls.units}
      onFindRestStopClick={action(() => {
        controls.dismissRestWarning();
        navSheet.startSearchAlongFlow();
        navSheetController.onDestinationTypeClick(PoiType.REST, 'Rest Stops');
      })}
      onDismissClick={() => controls.dismissRestWarning()}
    />
  );
});
