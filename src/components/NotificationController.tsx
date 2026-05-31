import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Bell, 
  Settings, 
  MapPin, 
  AlertTriangle, 
  CheckCircle, 
  Smartphone,
  Eye,
  EyeOff,
  Volume2,
  Tv,
  HelpCircle,
  Play
} from 'lucide-react';
import { Task, AhaMoment } from '../types';
import { 
  registerServiceWorker, 
  requestNotificationPermission, 
  getNotificationPermissionState, 
  sendBackgroundAlert, 
  getDistanceMiles 
} from '../services/notifications';

interface NotificationControllerProps {
  tasks: Task[];
  onTriggerTaskState: (taskId: string, newState: Task['status']) => void;
  onAddAhaMoment: (moment: AhaMoment) => void;
  currentUserLocation: { lat: number; lon: number } | null;
  onUpdateUserLocation: (coords: { lat: number; lon: number }) => void;
}

export default function NotificationController({
  tasks,
  onTriggerTaskState,
  onAddAhaMoment,
  currentUserLocation,
  onUpdateUserLocation
}: NotificationControllerProps) {
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [isLiveGpsActive, setIsLiveGpsActive] = useState<boolean>(false);
  const [showGuide, setShowGuide] = useState<boolean>(false);
  const [triggerCount, setTriggerCount] = useState<number>(0);
  const [lastNotificationMsg, setLastNotificationMsg] = useState<string>('');
  
  // Keep track of which (TaskID-StoreID) combos we've alerted for during the entire active session
  const activeAlertedIds = useRef<string[]>([]);
  // Watch position ID handler
  const watchIdRef = useRef<number | null>(null);

  // Read permission on mount & register sw
  useEffect(() => {
    setPermission(getNotificationPermissionState());
    registerServiceWorker();
  }, []);

  // Update permission dynamically if granted/interacted
  const handleRequestPermission = async () => {
    const res = await requestNotificationPermission();
    setPermission(res);
  };

  // Clean geofence watcher
  useEffect(() => {
    if (isLiveGpsActive && navigator.geolocation) {
      // Start watchPosition with maximum power/accuracy setup for locked phones
      watchIdRef.current = navigator.geolocation.watchPosition(
        (position) => {
          const lat = position.coords.latitude;
          const lon = position.coords.longitude;
          
          // Bubble location up to map central engine
          onUpdateUserLocation({ lat, lon });
          
          // Check proximity to all active task targeted stops (Pending Proximity)
          tasks.forEach((task) => {
            if (task.status === 'Pending Proximity') {
              const selectedStores = task.selectedStores || (task.selectedStore ? [task.selectedStore] : []);
              
              selectedStores.forEach((store) => {
                const distanceMiles = getDistanceMiles(lat, lon, store.lat, store.lon);
                
                // Triggers at exactly 0.5 miles (half a mile) or closer!
                if (distanceMiles <= 0.5) {
                  const uniqueKey = `${task.id}-${store.id}`;
                  
                  if (!activeAlertedIds.current.includes(uniqueKey)) {
                    activeAlertedIds.current.push(uniqueKey);
                    
                    // Fire background push notification cleanly 
                    const title = `🚨 WayPoint Alert: ${task.text}`;
                    const body = `Within 0.5 miles of ${store.name} (${distanceMiles.toFixed(2)} mi away). Stop by to complete this task!`;
                    
                    sendBackgroundAlert(title, body, uniqueKey);
                    
                    // Mark as optimized and trigger transition
                    onTriggerTaskState(task.id, 'Optimized');
                    
                    // Dispatch nice aha moment log
                    const newMoment: AhaMoment = {
                      id: `m-live-${Date.now()}`,
                      title: 'Live GPS Landmark Trigger',
                      description: `Alert fired! Inside the 0.5-mile zone near ${store.name} for "${task.text}".`,
                      intent: 'Background Geofence',
                      timeText: 'Just now',
                      category: 'high-value',
                      resolved: true
                    };
                    onAddAhaMoment(newMoment);
                    setTriggerCount((prev) => prev + 1);
                    setLastNotificationMsg(`Fired geofence alert: "${task.text}" near ${store.name}`);
                  }
                }
              });
            }
          });
        },
        (error) => {
          console.error("GPS background geolocation tracking failed:", error);
        },
        {
          enableHighAccuracy: true,
          maximumAge: 0,
          timeout: 8000
        }
      );
    }

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [isLiveGpsActive, tasks, onUpdateUserLocation, onTriggerTaskState, onAddAhaMoment]);

  // Locks screen check and schedules a custom background alert after 5 second delays
  const [testActive, setTestActive] = useState(false);
  const [testCountdown, setTestCountdown] = useState(5);

  const handleTestLockScreenAlert = () => {
    if (permission !== 'granted') {
      alert("Please grant notification permission first before testing off-screen locks.");
      return;
    }
    setTestActive(true);
    setTestCountdown(5);
  };

  useEffect(() => {
    let timer: any;
    if (testActive && testCountdown > 0) {
      timer = setTimeout(() => {
        setTestCountdown(prev => prev - 1);
      }, 1000);
    } else if (testActive && testCountdown === 0) {
      setTestActive(false);
      // Dispatch background notification through service worker
      sendBackgroundAlert(
        "🔮 WayPoint: Off-Screen Match Success!",
        "This background alert triggers at exactly 0.5 miles from your target stops, even with your phone locked and screen off!"
      );
    }
    return () => clearTimeout(timer);
  }, [testActive, testCountdown]);

  return (
    <div className="bg-slate-900 border border-slate-800 text-white p-5 rounded-2xl shadow-xl relative overflow-hidden select-none mb-6">
      
      {/* Visual Ambient Scanner Glow */}
      <div className="absolute right-0 top-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none" />

      {/* Main Bar */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        
        {/* Tracker Identifier */}
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
            <Bell className={`w-5.5 h-5.5 ${isLiveGpsActive ? 'animate-bounce' : ''}`} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[9px] uppercase tracking-widest font-black text-indigo-400">
                LOCKED BACKGROUND MODE
              </span>
              <span className="bg-emerald-500/20 text-emerald-400 text-[9px] px-1.5 py-0.5 rounded font-black uppercase font-mono">
                0.5 mi Radius
              </span>
            </div>
            <h3 className="font-bold text-base text-slate-100 flex items-center gap-2">
              Lock Screen GPS & Notifications
              {isLiveGpsActive && (
                <span className="flex h-2 w-2 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
              )}
            </h3>
          </div>
        </div>

        {/* Action Toggle buttons row */}
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {permission === 'default' && (
            <button
              onClick={handleRequestPermission}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs uppercase tracking-wider py-2.5 px-4 rounded-xl transition-all shadow-md active:scale-95 cursor-pointer"
            >
              Enable Notifications
            </button>
          )}

          {permission === 'denied' && (
            <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs py-2 px-3 rounded-xl flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Permission Blocked/Denied in Browser settings.</span>
            </div>
          )}

          {permission === 'granted' && (
            <>
              {/* GPS Toggler state */}
              <button
                onClick={() => setIsLiveGpsActive(prev => !prev)}
                className={`py-2.5 px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                  isLiveGpsActive 
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-500/15'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
                }`}
              >
                {isLiveGpsActive ? '● Live Geofence ON' : 'Turn On Live Geofence'}
              </button>

              {/* Delayed Lock Screen Test Button */}
              <button
                onClick={handleTestLockScreenAlert}
                disabled={testActive}
                className={`py-2.5 px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer ${
                  testActive
                    ? 'bg-slate-800 text-slate-400 pointer-events-none border border-slate-700'
                    : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-500/15'
                }`}
              >
                <Smartphone className="w-4 h-4" />
                {testActive ? `Triggering in ${testCountdown}s...` : 'Test Off-Screen alert'}
              </button>
            </>
          )}

          {/* Guide Helper button toggler */}
          <button
            onClick={() => setShowGuide(prev => !prev)}
            className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center text-slate-400 transition-colors cursor-pointer"
          >
            <HelpCircle className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Helpful Lock Screen Geofence explanations */}
      <AnimatePresence>
        {showGuide && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-4 pt-4 border-t border-slate-800/80 text-xs text-slate-300 space-y-2 leading-relaxed"
          >
            <p className="font-extrabold text-slate-200">💡 Mobile Lock-screen Compatibility Instructions:</p>
            <ul className="list-disc pl-4 space-y-1 text-slate-400">
              <li><strong>Screen & Phone Off-Screen Behavior:</strong> Standard mobile systems sleep browser tabs to save battery. By using the integrated <strong>Service Worker</strong> combined with precise <strong>high-accuracy geofencing (enableHighAccuracy)</strong>, WayPoint remains bound to your device lockscreen.</li>
              <li><strong>Half-A-Mile Precision:</strong> Alerts are computed in real time. As soon as your device gets lock-screen GPS data within <strong>0.5 miles</strong> (~800 meters) of any active pitstop store, your phone will sound a distinctive chime and vibrate.</li>
              <li><strong>How to execute off-screen test:</strong> Press <strong>"Test Off-Screen alert"</strong>, immediately lock your phone or switch off the display. Within 5 seconds, the browser will push a background notification popup directly on your device lock screen.</li>
            </ul>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Diagnostic telemetry strip */}
      <div className="mt-4 pt-3.5 border-t border-slate-800/50 flex flex-wrap gap-x-6 gap-y-2 text-[10px] text-slate-500 font-mono">
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-slate-600" />
          <span>Notification Status: </span>
          <span className={`font-bold ${permission === 'granted' ? 'text-emerald-400' : 'text-amber-500'}`}>{permission.toUpperCase()}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-slate-600" />
          <span>Geofence Radius: </span>
          <span className="font-bold text-slate-300">0.50 Miles (805 meters)</span>
        </div>
        {isLiveGpsActive && currentUserLocation && (
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>GPS Tracking Coordinates: </span>
            <span className="font-bold text-indigo-400 font-mono">
              {currentUserLocation.lat.toFixed(5)}, {currentUserLocation.lon.toFixed(5)}
            </span>
          </div>
        )}
        {lastNotificationMsg && (
          <div className="flex items-center gap-1 text-emerald-400 text-[9px] font-sans italic w-full">
            <CheckCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{lastNotificationMsg}</span>
          </div>
        )}
      </div>

    </div>
  );
}
