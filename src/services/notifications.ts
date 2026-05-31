// Geofencing and Background Notification service for WayPoint

let swRegistration: ServiceWorkerRegistration | null = null;

/**
 * Initializes and registers the service worker for background lockscreen actions
 */
export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) {
    console.warn("Service Workers not supported in this browser.");
    return null;
  }

  try {
    const reg = await navigator.serviceWorker.register('/sw.js', {
      scope: '/'
    });
    swRegistration = reg;
    console.log("WayPoint Service Worker successfully registered with scope:", reg.scope);
    return reg;
  } catch (err) {
    console.error("Service worker registration failed:", err);
    return null;
  }
}

/**
 * Checks if Notification API is supported by the user's browser
 */
export function isNotificationSupported(): boolean {
  return 'Notification' in window;
}

/**
 * Requests native operating system notification permissions
 */
export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!isNotificationSupported()) {
    return 'denied';
  }

  // Handle Safari or modern promise-based permissions
  if (Notification.permission === 'default') {
    return await Notification.requestPermission();
  }
  return Notification.permission;
}

/**
 * Returns current notification permission state
 */
export function getNotificationPermissionState(): NotificationPermission {
  if (!isNotificationSupported()) return 'denied';
  return Notification.permission;
}

/**
 * Standard utility to sound a short, clean, tactical alarm when a stop triggers
 */
export function playAlertTone() {
  try {
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    
    // Play a dual-tone premium alert chime
    const playTone = (freq: number, start: number, duration: number) => {
      const osc = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      
      gainNode.gain.setValueAtTime(0.3, start);
      gainNode.gain.exponentialRampToValueAtTime(0.01, start + duration);
      
      osc.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      osc.start(start);
      osc.stop(start + duration);
    };

    const now = audioContext.currentTime;
    playTone(587.33, now, 0.15); // D5
    playTone(880.00, now + 0.12, 0.35); // A5
  } catch (err) {
    console.warn("Audio context playback choked or user interaction required:", err);
  }
}

/**
 * Dispatches a native browser notification, proxying through the Service Worker 
 * so it cleanly works even when the phone display is locked or off-screen.
 */
export function sendBackgroundAlert(title: string, body: string, tag: string = 'waypoint-alert') {
  console.log(`[Notification Service] Dispatching background alert: "${title}" - ${body}`);
  
  // 1. Play beautiful responsive chime
  playAlertTone();

  // 2. Trigger native vibration pattern
  if ('vibrate' in navigator) {
    try {
      navigator.vibrate([200, 100, 200]);
    } catch (_) {}
  }

  // 3. Fallback to main thread Notification if Service Worker controller is not active
  if (navigator.serviceWorker && navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({
      type: 'SHOW_NOTIFICATION',
      title,
      body,
      tag,
      icon: '/compass.png'
    });
  } else if (isNotificationSupported() && Notification.permission === 'granted') {
    // Standard desktop / active foreground window notification fallback
    new Notification(title, {
      body,
      tag,
      requireInteraction: true
    });
  }
}

/**
 * Calculates distance in Kilometers
 */
export function getDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth default radius
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Calculates distance in Miles
 */
export function getDistanceMiles(lat1: number, lon1: number, lat2: number, lon2: number): number {
  return getDistanceKm(lat1, lon1, lat2, lon2) * 0.621371;
}
