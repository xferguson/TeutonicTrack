import './style.css';
import { registerSW } from 'virtual:pwa-register';
import { getSetting, requestPersistentStorage, setSetting } from './storage';

const $ = (id: string) => document.getElementById(id)!;

// --- Service worker: offline support + "new version" prompt -------------------
const updateSW = registerSW({
  onNeedRefresh() {
    $('update-banner').hidden = false;
  },
  onOfflineReady() {
    $('status-offline').textContent = 'Yes';
  },
  onRegistered(reg) {
    if (reg?.active) $('status-offline').textContent = 'Yes';
  },
});
$('update-button').addEventListener('click', () => void updateSW(true));

// --- Connection status --------------------------------------------------------
const renderOnline = () => ($('status-online').textContent = navigator.onLine ? 'Online' : 'Offline');
window.addEventListener('online', renderOnline);
window.addEventListener('offline', renderOnline);
renderOnline();

// --- Local storage smoke check ------------------------------------------------
async function initStorage() {
  try {
    const visits = (await getSetting('visits', 0)) + 1;
    await setSetting('visits', visits);
    const persistent = await requestPersistentStorage();
    $('status-storage').textContent = `OK · visit #${visits}${persistent ? ' · persistent' : ''}`;
  } catch (err) {
    console.error(err);
    $('status-storage').textContent = 'Unavailable';
  }
}
void initStorage();
