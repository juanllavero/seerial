import os from 'node:os';
import path from 'node:path';
import { app, clipboard, Menu, type MenuItemConstructorOptions, shell, Tray } from 'electron';
import { ServerConfigService } from '@/api/v1/servers/infrastructure/services/ServerConfigService';

let tray: Tray | null = null;

const PRIVATE_IPV4 = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;

/** Addresses of the web client for the other devices of the local network */
export function localNetworkUrls(): string[] {
  const port = ServerConfigService.serverConfig.httpPort;
  const addresses = Object.values(os.networkInterfaces())
    .flat()
    .filter((entry) => entry && entry.family === 'IPv4' && !entry.internal)
    .map((entry) => entry?.address ?? '')
    .filter((address) => PRIVATE_IPV4.test(address));

  return [...new Set(addresses)].map((address) => `http://${address}:${port}`);
}

/** Each address copies itself: it is typed in the browser of another computer */
function localNetworkMenu(urls: string[]): MenuItemConstructorOptions {
  return {
    label: 'Open from another device',
    submenu:
      urls.length > 0
        ? [
            { label: 'Click an address to copy it', enabled: false },
            ...urls.map((url) => ({ label: url, click: () => clipboard.writeText(url) })),
          ]
        : [{ label: 'Not connected to a local network', enabled: false }],
  };
}
export function createTray() {
  const iconPath = path.join(
    __dirname,
    '..',
    'assets',
    'icons',
    process.platform === 'win32' ? 'icon.ico' : 'icon.png',
  );

  tray = new Tray(iconPath);

  // Obtener estado actual del inicio automático
  const loginSettings = app.getLoginItemSettings();
  let startAtLoginChecked = loginSettings.openAtLogin;

  // Context menu
  const buildMenu = (urls: string[]) =>
    Menu.buildFromTemplate([
      {
        label: 'Open Seerial...',
        click: () => {
          shell.openExternal(`http://localhost:${ServerConfigService.serverConfig.httpPort}/`);
        },
      },
      localNetworkMenu(urls),
      { type: 'separator' },
      {
        label: 'Start Seerial Media Server at Login',
        type: 'checkbox',
        checked: startAtLoginChecked,
        click: (menuItem) => {
          const enabled = menuItem.checked;
          app.setLoginItemSettings({
            openAtLogin: enabled,
            path: process.execPath,
            args: [], // start args if necessary
          });
          startAtLoginChecked = enabled;
        },
      },
      { type: 'separator' },
      {
        label: 'About Seerial',
        click: () => {
          shell.openExternal(`https://seerial.es`);
        },
      },
      { type: 'separator' },
      {
        label: 'Exit',
        click: () => {
          app.quit();
        },
      },
    ]);

  let shownUrls = localNetworkUrls();
  tray.setToolTip('Seerial App');
  tray.setContextMenu(buildMenu(shownUrls));

  // The address may change (another network, DHCP): checked when the pointer reaches the icon,
  // before its menu is opened
  const refreshMenu = () => {
    const urls = localNetworkUrls();
    if (urls.join() === shownUrls.join()) return;
    shownUrls = urls;
    tray?.setContextMenu(buildMenu(urls));
  };
  tray.on('mouse-enter', refreshMenu);
  tray.on('mouse-move', refreshMenu);

  tray.on('click', () => {
    // Do nothing
  });

  tray.on('double-click', () => {
    shell.openExternal(`http://localhost:${ServerConfigService.serverConfig.httpPort}/`);
  });
}
