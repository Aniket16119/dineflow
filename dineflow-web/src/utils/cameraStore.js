const CAMERAS_KEY = 'dineflow_cameras_v1';
const TABLES_KEY = 'dineflow_tables_v1';
const AI_KEY = 'dineflow_ai_state_v1';
const WAITLIST_KEY = 'dineflow_waitlist_v1';

export const DEFAULT_CAMERAS = [
  {
    id: 'c1',
    name: 'Camera 1 · Main Hall',
    code: 'CAM-01',
    type: 'mock',
    deviceId: '',
    streamUrl: '',
    zones: [
      { id: 'T5', label: 'T5', x: 6, y: 52, w: 18, h: 30, seats: 4 },
      { id: 'T6', label: 'T6', x: 28, y: 56, w: 14, h: 24, seats: 2 },
      { id: 'T7', label: 'T7', x: 46, y: 50, w: 18, h: 30, seats: 4 },
      { id: 'T8', label: 'T8', x: 68, y: 52, w: 18, h: 30, seats: 4 },
      { id: 'T9', label: 'T9', x: 8, y: 14, w: 14, h: 24, seats: 2 },
      { id: 'T10', label: 'T10', x: 30, y: 12, w: 18, h: 28, seats: 4 },
    ],
  },
  {
    id: 'c2',
    name: 'Camera 2 · Window side',
    code: 'CAM-02',
    type: 'mock',
    deviceId: '',
    streamUrl: '',
    zones: [
      { id: 'T1', label: 'T1', x: 8, y: 30, w: 16, h: 28, seats: 2 },
      { id: 'T2', label: 'T2', x: 30, y: 30, w: 16, h: 28, seats: 2 },
      { id: 'T3', label: 'T3', x: 52, y: 26, w: 18, h: 32, seats: 4 },
      { id: 'T4', label: 'T4', x: 76, y: 26, w: 18, h: 32, seats: 4 },
    ],
  },
  {
    id: 'c3',
    name: 'Camera 3 · Entrance',
    code: 'CAM-03',
    type: 'mock',
    deviceId: '',
    streamUrl: '',
    zones: [
      { id: 'T11', label: 'T11', x: 14, y: 40, w: 30, h: 34, seats: 6 },
      { id: 'T12', label: 'T12', x: 56, y: 38, w: 30, h: 36, seats: 6 },
    ],
  },
];

export const DEFAULT_FLOOR_TABLES = [
  { label: 'T1', state: 'available', seats: 2, x: 14, y: 20, short: 'Free', guests: 0, since: '18 min', staff: 'Unassigned', holder: '' },
  { label: 'T2', state: 'eating', seats: 2, x: 28, y: 20, short: '34m', guests: 2, since: '34 min', staff: 'Server 1', holder: 'Mehta' },
  { label: 'T3', state: 'seated', seats: 4, x: 44, y: 21, short: '1:20', guests: 3, since: '1 min 20 s', staff: 'Server 3', holder: 'Kapoor' },
  { label: 'T4', state: 'eating', seats: 4, x: 61, y: 21, short: 'Full', guests: 4, since: '48 min', staff: 'Server 1', holder: 'Verma' },
  { label: 'T5', state: 'clean', seats: 4, x: 16, y: 51, short: '6:12', guests: 0, since: '6 min 12 s', staff: 'Server 2', holder: 'Sharma (held)' },
  { label: 'T6', state: 'available', seats: 2, x: 31, y: 51, short: 'Free', guests: 0, since: '9 min', staff: 'Unassigned', holder: '' },
  { label: 'T7', state: 'eating', seats: 4, x: 46, y: 51, short: '3/4', guests: 3, since: '12 min', staff: 'Server 3', holder: 'Patel' },
  { label: 'T8', state: 'left', seats: 4, x: 62, y: 51, short: '2:30', guests: 0, since: '2 min 30 s', staff: 'Unassigned', holder: '' },
  { label: 'T9', state: 'eating', seats: 2, x: 14, y: 80, short: 'Full', guests: 2, since: '25 min', staff: 'Server 4', holder: 'Rao' },
  { label: 'T10', state: 'seated', seats: 4, x: 28, y: 80, short: '3:05', guests: 2, since: '3 min 5 s', staff: 'Server 4', holder: 'Singh' },
  { label: 'T11', state: 'available', seats: 6, x: 58, y: 80, short: 'Free', guests: 0, since: '30 min', staff: 'Unassigned', holder: '' },
  { label: 'T12', state: 'eating', seats: 6, x: 76, y: 86, short: '4/6', guests: 4, since: '40 min', staff: 'Server 2', holder: 'Desai' },
];

export const DEFAULT_WAITLIST = [
  { name: 'Sharma', size: 4, waited: 14, status: 'held', table: 'T5' },
  { name: 'Ahmed', size: 2, waited: 11, status: 'waiting' },
  { name: 'Reddy', size: 6, waited: 9, status: 'waiting' },
  { name: 'Joseph', size: 3, waited: 6, status: 'waiting' },
  { name: 'Nair', size: 2, waited: 3, status: 'waiting' },
];

export function loadCameras() {
  try {
    const raw = localStorage.getItem(CAMERAS_KEY);
    if (!raw) return DEFAULT_CAMERAS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_CAMERAS;
  } catch {
    return DEFAULT_CAMERAS;
  }
}

export function saveCameras(cameras) {
  try {
    localStorage.setItem(CAMERAS_KEY, JSON.stringify(cameras));
  } catch {
    // ignore storage quota errors
  }
}

export function loadFloorTables() {
  try {
    const raw = localStorage.getItem(TABLES_KEY);
    if (!raw) return DEFAULT_FLOOR_TABLES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_FLOOR_TABLES;
    return parsed.map((t) => {
      const def = DEFAULT_FLOOR_TABLES.find((d) => d.label === t.label);
      return { ...t, holder: t.holder !== undefined ? t.holder : def?.holder || '' };
    });
  } catch {
    return DEFAULT_FLOOR_TABLES;
  }
}

export function saveFloorTables(tables) {
  try {
    localStorage.setItem(TABLES_KEY, JSON.stringify(tables));
  } catch {
    // ignore storage quota errors
  }
}

export function loadWaitlist() {
  try {
    const raw = localStorage.getItem(WAITLIST_KEY);
    if (!raw) return DEFAULT_WAITLIST;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_WAITLIST;
  } catch {
    return DEFAULT_WAITLIST;
  }
}

export function saveWaitlist(parties) {
  try {
    localStorage.setItem(WAITLIST_KEY, JSON.stringify(parties));
  } catch {
    // ignore storage quota errors
  }
}

export function loadAiResults() {
  try {
    const raw = localStorage.getItem(AI_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveAiResults(countsByTable) {
  try {
    const current = loadAiResults();
    const merged = { ...current, ...countsByTable, _updatedAt: Date.now() };
    localStorage.setItem(AI_KEY, JSON.stringify(merged));
    return merged;
  } catch {
    return countsByTable;
  }
}

export async function listVideoDevices(requestPermission = false) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
    throw new Error('Camera access is not supported in this browser.');
  }
  if (requestPermission && navigator.mediaDevices.getUserMedia) {
    const tempStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    tempStream.getTracks().forEach((t) => t.stop());
  }
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices.filter((d) => d.kind === 'videoinput');
}