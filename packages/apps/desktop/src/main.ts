// The entry point of ATS-GPS.exe. Without arguments, it starts everything.
// It runs each part in a copy of itself, to keep their memory apart:
//
//   ATS-GPS.exe --run <part> [args...]
import { appDir } from './paths';

// for the parts, which find their add-ons here.
process.env.ATS_GPS_APP_DIR = appDir;

const [flag, part, ...args] = process.argv.slice(2);
if (flag === '--run' && part) {
  // the parts read their arguments from process.argv, after the script.
  process.argv = [process.argv[0], part, ...args];
  await runPart(part);
} else {
  const { launch } = await import('./launcher');
  await launch();
}

async function runPart(name: string): Promise<void> {
  switch (name) {
    case 'server': {
      const { startServer } = await import('@truckermudgeon/navigation/server');
      startServer(args[0]);
      break;
    }
    case 'telemetry':
      await import('@truckermudgeon/navigator-client/main');
      break;
    case 'parser':
      await import('@truckermudgeon/parser/index');
      break;
    case 'mod-names':
      await import('@truckermudgeon/parser/mod-names');
      break;
    case 'generator':
      await import('@truckermudgeon/generator/index');
      break;
    default:
      console.error('unknown part:', name);
      process.exit(2);
  }
}
