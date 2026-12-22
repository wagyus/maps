ATS GPS
=======

A GPS with lane guidance for American Truck Simulator. It runs on this PC and
shows the map on a phone, tablet or browser, following your truck and your job.

Needs: Windows 10 or 11 (64-bit), American Truck Simulator, and about 2 GB of
free disk space. 16 GB of memory is best.


Getting started
---------------

1. Unzip this folder anywhere, e.g., your Documents. Keep the app folder next
   to ATS-GPS.exe.

2. Double-click ATS-GPS.exe.

   - Windows may say it protected your PC, because this app isn't signed.
     Click "More info", then "Run anyway".
   - It finds ATS through Steam. If it can't, it asks where the game is.
   - It installs the telemetry plugin that lets it read the game, into the
     game's bin\win_x64\plugins folder. Windows may ask for permission.
   - The first time, it builds the map data from your game's own files. This
     takes a few minutes, and happens again only after a game update.
   - Windows Firewall may ask whether to allow it on networks. Allow private
     networks, so that phones can connect.

3. Start ATS. When it asks about advanced SDK features, click OK.

4. Open the address that the window shows:
   - on this PC: http://localhost:5173
   - on a phone or tablet on the same Wi-Fi: the https://... address, or scan
     the QR code. Phones warn about the certificate once; it was made by your
     PC, for your PC. Continue anyway.

   Enter the pairing code that the window shows. Codes last 10 minutes; a new
   one appears when they run out.

Keep the window open while you drive. Close it to stop ATS GPS.


Mods
----

Company and gas station names and logos follow the mods that the game last ran
with. Map mods aren't supported.


Where things are kept
---------------------

Map data, settings and logs: %LOCALAPPDATA%\ATS-GPS
Delete that folder to start over.


Troubleshooting
---------------

- "Waiting for the game": start ATS, and check that scs-telemetry.dll is in the
  game's bin\win_x64\plugins folder.
- A phone can't connect: it must be on the same network as this PC, and the
  firewall must allow ATS-GPS.exe on private networks.
- Logs are in %LOCALAPPDATA%\ATS-GPS\logs.


Licenses
--------

ATS GPS is built on TruckSim Maps (https://github.com/truckermudgeon/maps) and
is licensed under the GNU GPL v3; see LICENSE.txt. Its source code is at
https://github.com/wagyus/maps. The telemetry plugin is RenCloud's
scs-sdk-plugin (https://github.com/RenCloud/scs-sdk-plugin), MIT licensed; see
app\plugin\LICENSE.

American Truck Simulator is a trademark of SCS Software. This app isn't made
or endorsed by SCS Software. It contains no game data: it reads your own copy
of the game.
