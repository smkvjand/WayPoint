import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Play, 
  Square, 
  MapPin, 
  RefreshCw, 
  TrendingUp, 
  Navigation,
  CheckCircle,
  Bell,
  ExternalLink,
  ChevronRight,
  TrendingDown,
  Info,
  DollarSign,
  Map as MapIcon,
  ChevronLeft,
  Loader2
} from 'lucide-react';
import { Task, AhaMoment, CommerceBid, StoreResult } from '../types';

interface TechnicalMapProps {
  tasks: Task[];
  userLocation: { lat: number; lon: number } | null;
  ahaMoments: AhaMoment[];
  commerceBids: CommerceBid[];
  onTriggerTaskState: (taskId: string, newState: Task['status']) => void;
  onAddAhaMoment: (moment: AhaMoment) => void;
  onChangeSelectedStore?: (taskId: string, storeId: string) => void;
}

function getCategoryInitial(category: string): string {
  switch (category) {
    case 'groceries': return 'GR';
    case 'hardware': return 'HW';
    case 'pharmacy': return 'PH';
    case 'electronics': return 'EL';
    case 'food': return 'FD';
    case 'fitness': return 'FT';
    default: return 'OT';
  }
}

function getDistanceSimple(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

export default function TechnicalMap({
  tasks,
  userLocation,
  ahaMoments,
  commerceBids,
  onTriggerTaskState,
  onAddAhaMoment,
  onChangeSelectedStore
}: TechnicalMapProps) {
  // Sim state
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0); // 0 to 100
  const [latency, setLatency] = useState(14);
  const [nodes, setNodes] = useState(1402);
  const [engineEfficiency, setEngineEfficiency] = useState(94);
  const [bids, setBids] = useState<CommerceBid[]>(commerceBids);
  const [moments, setMoments] = useState<AhaMoment[]>(ahaMoments);

  // Routing State
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [routeResult, setRouteResult] = useState<any>(null);
  
  // Active Alert Trigger Dialog
  const [activeAlert, setActiveAlert] = useState<{
    task: Task;
    locationName: string;
    alertId: string;
  } | null>(null);

  // Keep track of which landmarks have already fired proximity alerts during this session
  const triggeredLandmarks = useRef<string[]>([]);

  // Simulation speed controller
  const simSpeedRef = useRef<number>(1); // seconds per interval

  // Interactive user state
  const [liveRoutingEnabled, setLiveRoutingEnabled] = useState(true);

  // Map Refs
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersLayerRef = useRef<any>(null);
  const routePolylineRef = useRef<any>(null);

  // Derive active tasks with matched stores
  const tasksWithStores = tasks.filter(t => {
    const selected = t.selectedStores || (t.selectedStore ? [t.selectedStore] : []);
    return selected.length > 0 && t.status !== 'Completed';
  });

  // Calculate all selected stores across all tasks
  const allSelectedStores = tasks
    .filter(t => t.status !== 'Completed')
    .flatMap(t => t.selectedStores || (t.selectedStore ? [t.selectedStore] : []));

  // Compute simulated moving location along route geometry
  let userCoord = { lat: userLocation?.lat || 34.0522, lon: userLocation?.lon || -118.2437 };

  if (routeResult && routeResult.routeGeometry && routeResult.routeGeometry.length > 0) {
    const geo = routeResult.routeGeometry;
    const idx = Math.min(geo.length - 1, Math.floor((progress / 100) * geo.length));
    userCoord = { lat: geo[idx][0], lon: geo[idx][1] };
  }

  // 1. Initialize Map Instance
  useEffect(() => {
    if (!mapContainerRef.current) return;
    const L = (window as any).L;
    if (!L) {
      console.warn("Leaflet library not loaded yet.");
      return;
    }

    const initialLat = userLocation?.lat || 34.0522;
    const initialLon = userLocation?.lon || -118.2437;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        zoomControl: false,
        attributionControl: false
      }).setView([initialLat, initialLon], 14);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19
      }).addTo(map);

      L.control.zoom({ position: 'bottomright' }).addTo(map);

      mapInstanceRef.current = map;
      markersLayerRef.current = L.layerGroup().addTo(map);

      routePolylineRef.current = L.polyline([], {
        color: '#10b981', // emerald glow
        weight: 5,
        opacity: 0.85,
        lineCap: 'round',
        lineJoin: 'round'
      }).addTo(map);
    } else if (userLocation && !isPlaying) {
      mapInstanceRef.current.setView([userLocation.lat, userLocation.lon], mapInstanceRef.current.getZoom());
    }
  }, [userLocation]);

  // Bind global select store click helper
  useEffect(() => {
    (window as any).selectStoreForTask = (taskId: string, storeId: string) => {
      if (onChangeSelectedStore) {
        onChangeSelectedStore(taskId, storeId);
      }
    };
    return () => {
      delete (window as any).selectStoreForTask;
    };
  }, [onChangeSelectedStore]);

  // Update center as simulated beacon drives
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (map && isPlaying) {
      map.setView([userCoord.lat, userCoord.lon], map.getZoom());
    }
  }, [progress, isPlaying]);

  // 2. Synchronize markers on map
  useEffect(() => {
    const map = mapInstanceRef.current;
    const markersLayer = markersLayerRef.current;
    const L = (window as any).L;
    if (!map || !markersLayer || !L) return;

    markersLayer.clearLayers();

    // Plot simulated user coordinates
    const userIcon = L.divIcon({
      className: 'user-marker',
      html: `
        <div class="relative flex items-center justify-center">
          <span class="absolute w-8 h-8 rounded-full bg-indigo-500/30 border border-indigo-400 animate-ping"></span>
          <div class="w-5 h-5 bg-indigo-600 rounded-full border-2 border-white shadow-lg shadow-indigo-600/50"></div>
        </div>
      `,
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    });

    L.marker([userCoord.lat, userCoord.lon], { icon: userIcon })
      .bindPopup("<b class='font-sans text-xs text-slate-800 font-bold'>Your Real-Time Location</b>")
      .addTo(markersLayer);

    // Plot each matched store
    tasks.forEach((task) => {
      if (task.stores && task.stores.length > 0) {
        task.stores.forEach((store) => {
          const selected = task.selectedStores || (task.selectedStore ? [task.selectedStore] : []);
          const isSelected = selected.some(s => s.id === store.id);
          
          let color = '#6366F1'; // indigo
          switch (task.category) {
            case 'groceries': color = '#10B981'; break;
            case 'hardware': color = '#F59E0B'; break;
            case 'pharmacy': color = '#EF4444'; break;
            case 'electronics': color = '#3B82F6'; break;
            case 'food': color = '#EC4899'; break;
            case 'fitness': color = '#06B6D4'; break;
          }

          const storeIcon = L.divIcon({
            className: 'store-marker-icon',
            html: `
              <div class="relative flex items-center justify-center transition-all ${isSelected ? 'scale-110' : 'scale-90 opacity-70 hover:opacity-100'}">
                <div class="w-9 h-9 rounded-xl flex items-center justify-center text-white font-extrabold text-xs shadow-md border-2" style="background-color: ${color}; border-color: ${isSelected ? '#ffffff' : 'transparent'};">
                  ${getCategoryInitial(task.category)}
                </div>
                ${isSelected ? `<span class="absolute right-[-4px] top-[-4px] w-3 h-3 rounded-full bg-emerald-400 border-2 border-white shadow"></span>` : ''}
              </div>
            `,
            iconSize: [36, 36],
            iconAnchor: [18, 18]
          });

          const popupContent = `
            <div class="p-1.5 text-xs text-slate-800 font-sans min-w-[170px]">
              <h4 class="font-black text-slate-900 mb-0.5 leading-tight">${store.name}</h4>
              <p class="text-slate-500 mb-1 truncate leading-tight">${store.address}</p>
              <div class="flex items-center gap-1 mb-1 mt-0.5">
                <span class="inline-block w-1.5 h-1.5 rounded-full" style="background-color: ${color}"></span>
                <span class="text-[9px] uppercase font-bold text-slate-400 tracking-wider">${task.category}</span>
              </div>
              <p class="text-indigo-600 font-bold mb-2">${store.distanceKm} km away</p>
              <div class="flex flex-col gap-1.5">
                <button 
                  onclick="window.selectStoreForTask('${task.id}', '${store.id}')"
                  class="w-full font-bold text-[10px] text-white py-1.5 px-2 rounded-lg transition-all shadow-xs cursor-pointer ${
                    isSelected 
                      ? 'bg-rose-500 hover:bg-rose-600 text-white' 
                      : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                  }"
                >
                  ${isSelected ? 'Remove Pitstop' : 'Add to Pitstops'}
                </button>
                ${isSelected ? `
                  <span class="text-emerald-600 font-bold flex items-center justify-center gap-1 text-[10px] bg-emerald-50 py-0.5 rounded">
                    <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>Active Pitstop
                  </span>
                ` : ''}
              </div>
            </div>
          `;

          L.marker([store.lat, store.lon], { icon: storeIcon })
            .bindPopup(popupContent)
            .addTo(markersLayer);
        });
      }
    });
  }, [tasks, userCoord]);

  // 3. Synchronize Route Polyline
  useEffect(() => {
    const routePolyline = routePolylineRef.current;
    if (!routePolyline) return;

    if (routeResult && routeResult.routeGeometry && routeResult.routeGeometry.length > 0) {
      routePolyline.setLatLngs(routeResult.routeGeometry);
      routePolyline.setStyle({ color: '#10b981', weight: 5, opacity: 0.85 });
      try {
        mapInstanceRef.current.fitBounds(routePolyline.getBounds(), { padding: [50, 50] });
      } catch (e) {
        // Safe check
      }
    } else {
      routePolyline.setLatLngs([]);
    }
  }, [routeResult]);

  // Simulation Loop
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isPlaying) {
      interval = setInterval(() => {
        setProgress((prev) => {
          let next = prev + 0.5 * simSpeedRef.current;
          if (next >= 100) {
            setIsPlaying(false);
            next = 100;
          }
          return next;
        });

        // Jiggle markers for dynamic latency look
        setLatency((prev) => Math.max(10, Math.min(22, prev + (Math.random() > 0.5 ? 1 : -1))));
        setNodes((prev) => Math.max(1390, Math.min(1420, prev + Math.floor(Math.random() * 5 - 2))));
        setEngineEfficiency((prev) => Math.max(91, Math.min(97, prev + (Math.random() > 0.7 ? 1 : Math.random() < 0.3 ? -1 : 0))));
      }, 100);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isPlaying]);

  // Reset simulation handler
  const handleReset = () => {
    setProgress(0);
    setIsPlaying(false);
    triggeredLandmarks.current = [];
    setActiveAlert(null);
  };

  // Perform route optimization via OSRM
  const handleOptimizeRoute = async () => {
    if (!userLocation) return;
    setIsOptimizing(true);
    setRouteResult(null);
    try {
      const { optimizeRouteOSRM } = await import('../services/routing');
      const storeList = allSelectedStores;
      const result = await optimizeRouteOSRM(userLocation.lat, userLocation.lon, storeList);
      setRouteResult(result);
    } catch (err) {
      console.error("OSRM call failed", err);
    } finally {
      setIsOptimizing(false);
    }
  };

  // Listen to simulated advances to trigger proximity popups
  useEffect(() => {
    if (!isPlaying) return;

    tasks.forEach((task) => {
      if (task.status === 'Pending Proximity') {
        const selected = task.selectedStores || (task.selectedStore ? [task.selectedStore] : []);
        selected.forEach((store) => {
          const dist = getDistanceSimple(userCoord.lat, userCoord.lon, store.lat, store.lon);
          // Alert when we drive within half a mile (approx 0.805 km)
          if (dist <= 0.805) {
            const landmarkKey = `${task.id}-${store.id}`;
            if (!triggeredLandmarks.current.includes(landmarkKey)) {
              triggeredLandmarks.current.push(landmarkKey);
              setIsPlaying(false); // Pause simulation
              
              // Direct background alert through Web Notifications
              import('../services/notifications').then((service) => {
                const title = `🚨 WayPoint Proximity: ${task.text}`;
                const body = `Within 0.5 miles of ${store.name} (~${dist.toFixed(2)} km away). Stop by to complete this task!`;
                service.sendBackgroundAlert(title, body, landmarkKey);
              });

              setActiveAlert({
                task,
                locationName: store.name,
                alertId: `alert-${Date.now()}`
              });
            }
          }
        });
      }
    });
  }, [progress, isPlaying, tasks, userCoord]);

  // Resolve active alert (Complete or dismiss)
  const handleResolveAlert = (accepted: boolean) => {
    if (!activeAlert) return;
    const { task, locationName } = activeAlert;

    if (accepted) {
      onTriggerTaskState(task.id, 'Optimized');

      // Create a nice Aha moment for the side feed
      const priceText = task.category === 'food' ? '$3 savings' : task.category === 'groceries' ? '$12 savings' : 'Optimal pitstop';
      const newMoment: AhaMoment = {
        id: `m-dyn-${Date.now()}`,
        title: 'High-Value Conversion',
        description: `Diverted to ${locationName} — ${priceText} successfully processed to resolve "${task.text}" intent.`,
        intent: task.category === 'health' || task.category === 'pharmacy' ? 'Health Proximity' : 'Quick Stop',
        timeText: 'Just now',
        category: 'high-value',
        resolved: true
      };

      onAddAhaMoment(newMoment);
      setMoments((prev) => [newMoment, ...prev]);

      // Pop in a active commerce bid
      const bidDiscountText = task.category === 'food' ? '-$1.50' : '-$2.50';
      const updatedBid: CommerceBid = {
        id: `b-dyn-${Date.now()}`,
        merchant: locationName,
        intent: task.text,
        discount: bidDiscountText,
        active: true
      };
      setBids((prev) => [updatedBid, ...prev.slice(0, 3)]);
    }

    setActiveAlert(null);
    setIsPlaying(true); // Resume driving
  };

  return (
    <div className="w-full flex-1 flex flex-col xl:flex-row h-full overflow-hidden bg-slate-950 relative min-h-[calc(100vh-140px)]">
      
      {/* Interactive Main Map Left Compartment */}
      <div className="flex-1 relative flex flex-col justify-between h-auto xl:h-full min-h-[500px] overflow-hidden select-none">
        
        {/* Animated technical scanning lines and telemetry */}
        <div className="absolute inset-0 z-0 bg-slate-900 technical-grid-fine opacity-20 pointer-events-none" />

        {/* Live Top Status Telemetry Row */}
        <header className="absolute top-4 left-4 right-4 z-20 flex flex-col sm:flex-row gap-2 justify-between items-start sm:items-center">
          <div className="flex items-center gap-2 px-4 py-2 rounded-full glass-premium bg-slate-900/80 text-white border border-white/10 shadow-lg">
            <span className={`w-2.5 h-2.5 rounded-full ${isPlaying ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
            <span className="text-xs font-bold font-mono tracking-tight text-slate-100">
              {isPlaying ? 'Live Route Traversal Active' : 'Traversal Standby'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 p-1 rounded-full bg-slate-900/80 border border-slate-700/50 shadow-lg">
            <span className="px-3.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-600/30 text-indigo-400 border border-indigo-500/20 shadow-sm">
              TECHNICAL MAP
            </span>
            <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider text-slate-400 font-mono">
              Nodes: {nodes}
            </span>
          </div>
        </header>

        {/* The Technical Interactive Map Area */}
        <div className="absolute inset-0 z-10 w-full h-full flex items-center justify-center bg-slate-900">
          <div ref={mapContainerRef} className="w-full h-full" style={{ zIndex: 1 }} />
        </div>

        {/* Floating Data Chips on Map (Optimized, Priority) */}
        <div className="absolute right-4 top-16 flex flex-col gap-2 z-20">
          <div className="backdrop-blur-md bg-slate-900/85 border border-emerald-500/30 px-3 py-1 rounded-md shadow-sm flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-mono text-[9px] uppercase font-black text-emerald-400 tracking-wider">Engine Optimized</span>
          </div>
          <div className="backdrop-blur-md bg-slate-900/85 border border-indigo-500/30 px-3 py-1 rounded-md shadow-sm flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
            <span className="font-mono text-[9px] uppercase font-black text-indigo-400 tracking-wider">Priority Cast</span>
          </div>
        </div>

        {/* Dynamic Glassmorphic "Aha! Moment" Proximity Alert Overlay */}
        <AnimatePresence>
          {activeAlert && (
            <motion.div 
              initial={{ opacity: 0, y: -40, scale: 0.9, x: '-50%' }}
              animate={{ opacity: 1, y: 0, scale: 1, x: '-50%' }}
              exit={{ opacity: 0, y: -25, scale: 0.95, x: '-50%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 220 }}
              className="absolute top-28 left-1/2 transform -translate-x-1/2 z-50 w-[calc(100%-32px)] max-w-md"
            >
              <div className="glass-premium rounded-2xl shadow-[0_30px_60px_rgba(0,0,0,0.4)] border border-white/20 select-none overflow-hidden relative">
                {/* Shiny prismatic light effect */}
                <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-indigo-400 via-emerald-300 to-amber-400 opacity-60" />

                <div className="p-6">
                  <div className="flex items-start gap-4 mb-4">
                    
                    {/* Ring Icon enclosure */}
                    <div className="w-12 h-12 rounded-full bg-indigo-600 flex items-center justify-center shrink-0 shadow-lg relative overflow-hidden">
                      <div className="absolute inset-0 bg-gradient-to-tr from-white/10 to-transparent" />
                      <Bell className="w-5 h-5 text-white animate-bounce" />
                    </div>

                    <div className="space-y-1 text-left">
                      <p className="text-[10px] font-black tracking-[0.25em] text-indigo-400 uppercase">
                        Aha! Moment Trigger
                      </p>
                      
                      <p className="text-sm font-semibold text-slate-100 leading-snug tracking-tight">
                        WayPoint Alert: 📍 You're passing the <span className="text-indigo-300 font-extrabold border-b border-indigo-500/40">{activeAlert.locationName}</span>. Stop in and resolve the <span className="font-bold underline">"{activeAlert.task.text}"</span> task?
                      </p>
                    </div>

                  </div>

                  {/* Option Buttons */}
                  <div className="flex gap-3">
                    <button 
                      onClick={() => handleResolveAlert(true)}
                      className="flex-1 bg-indigo-600 hover:bg-indigo-500 cursor-pointer text-white text-xs font-bold py-3 px-4 rounded-full transition-all flex items-center justify-center gap-1.5 shadow-md shadow-indigo-600/30"
                    >
                      <CheckCircle className="w-4 h-4" />
                      Open & Done
                    </button>
                    <button 
                      onClick={() => handleResolveAlert(false)}
                      className="flex-1 bg-white/10 hover:bg-white/20 cursor-pointer text-slate-200 text-xs font-bold py-3 px-4 rounded-full border border-white/10 transition-all"
                    >
                      Ignore (Dismiss)
                    </button>
                  </div>
                </div>

                {/* Constant countdown progress line */}
                <div className="h-1 bg-slate-800">
                  <motion.div 
                    initial={{ width: '0%' }}
                    animate={{ width: '100%' }}
                    transition={{ duration: 7, ease: 'linear' }}
                    onAnimationComplete={() => handleResolveAlert(true)}
                    className="h-full bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,1)]"
                  />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Float active commute card controller dashboard */}
        <section className="absolute bottom-6 left-1/2 transform -translate-x-1/2 z-20 w-[calc(100%-32px)] max-w-lg">
          <div className="backdrop-blur-xl bg-slate-900/90 border border-slate-700/60 p-5 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.4)] flex flex-col gap-4">
            
            <div className="flex justify-between items-center bg-slate-900/40 p-1 rounded-xl">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setIsPlaying(!isPlaying)}
                  className={`w-11 h-11 flex items-center justify-center rounded-lg border cursor-pointer select-none transition-all ${
                    isPlaying 
                      ? 'bg-amber-600 hover:bg-amber-500 text-white border-amber-600' 
                      : 'bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-600'
                  }`}
                >
                  {isPlaying ? <Square className="w-4 h-4 fill-white" /> : <Play className="w-4 h-4 fill-white ml-0.5" />}
                </button>
                
                <div className="text-left">
                  <h3 className="font-bold text-sm text-white leading-tight">
                    {isPlaying ? 'Traversing Route...' : 'Traversal Ready'}
                  </h3>
                  <p className="text-[11px] text-slate-400 font-mono">
                    Progress: {progress.toFixed(1)}% (${userCoord.lat.toFixed(4)}N, ${userCoord.lon.toFixed(4)}W)
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {[1, 2, 4].map((s) => (
                  <button
                    key={s}
                    onClick={() => {
                      simSpeedRef.current = s;
                      if (isPlaying) {
                        setIsPlaying(false);
                        setTimeout(() => setIsPlaying(true), 30);
                      }
                    }}
                    className={`px-2.5 py-1 text-[10px] font-black rounded font-mono ${
                      simSpeedRef.current === s 
                        ? 'bg-indigo-600 text-white border border-indigo-500' 
                        : 'bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-700'
                    }`}
                  >
                    {s}x
                  </button>
                ))}
                
                <button 
                  onClick={handleReset} 
                  title="Reset simulator"
                  className="p-1 px-2.5 hover:bg-slate-800 text-slate-400 hover:text-slate-200 rounded text-xs select-none cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Live Routing Controls & Optimization Trigger */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800 text-left">
                <span className="block text-[10px] uppercase font-bold text-slate-400 tracking-wider">Coordinates</span>
                <span className="block text-xs font-bold font-mono text-emerald-400 mt-1">
                  {userLocation ? `${userLocation.lat.toFixed(4)}, ${userLocation.lon.toFixed(4)}` : 'Resolving GPS...'}
                </span>
              </div>

              {/* Optimize Route Button */}
              <div className="flex items-center justify-center">
                {allSelectedStores.length >= 2 ? (
                  <button
                    onClick={handleOptimizeRoute}
                    disabled={isOptimizing}
                    className="w-full h-full bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-extrabold text-xs uppercase py-2.5 px-4 rounded-xl shadow-lg shadow-emerald-500/10 flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                  >
                    {isOptimizing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Solving...</span>
                      </>
                    ) : (
                      <>
                        <Navigation className="w-4 h-4 animate-pulse" />
                        <span>Optimize Route</span>
                      </>
                    )}
                  </button>
                ) : (
                  <div className="w-full text-center p-2 text-[10px] text-slate-500 leading-tight flex items-center justify-center bg-slate-950/40 rounded-xl border border-dashed border-slate-800">
                    Add 2+ target locations to unlock route path trace optimization
                  </div>
                )}
              </div>
            </div>

            {/* Commute Progress Bar */}
            <div className="w-full">
              <div className="relative h-2 bg-indigo-950 rounded-full overflow-hidden p-[1px] border border-indigo-900/30">
                <div 
                  className="h-full bg-indigo-600 rounded-full shadow-[0_0_10px_rgba(99,102,241,1)] transition-all duration-100 relative"
                  style={{ width: `${progress}%` }}
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent translate-x-[-100%] animate-[flow_2s_linear_infinite]" />
                </div>
              </div>
            </div>

          </div>
        </section>

      </div>

      {/* Right Inteligents Feed Sidebar (Slide 2 structure) */}
      <aside className="w-full xl:w-80 shrink-0 border-t xl:border-t-0 xl:border-l border-slate-800 bg-slate-900 overflow-y-auto flex flex-col select-none h-auto xl:h-full">
        
        {/* Optimized Route Summary Panel (Shown only when optimized route exists) */}
        {routeResult && (
          <section className="border-b border-slate-800 bg-slate-950 p-4 space-y-3.5 text-left">
            <div className="flex justify-between items-center border-b border-slate-800 pb-2">
              <h3 className="text-xs font-black uppercase tracking-widest text-emerald-400 font-mono flex items-center gap-1.5">
                <Navigation className="w-4 h-4 animate-pulse text-emerald-400" />
                OPTIMIZED PATH
              </h3>
              <button 
                onClick={() => setRouteResult(null)}
                className="text-[10px] text-slate-500 hover:text-slate-300 font-mono underline"
              >
                Clear Route
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 bg-slate-900 p-3 rounded-xl border border-slate-800">
              <div>
                <span className="block text-[9px] uppercase font-bold text-slate-500">Trip Distance</span>
                <span className="text-base font-black text-white font-mono">{routeResult.distanceKm} km</span>
              </div>
              <div>
                <span className="block text-[9px] uppercase font-bold text-slate-500">Driving Time</span>
                <span className="text-base font-black text-emerald-400 font-mono">{routeResult.durationMinutes} mins</span>
              </div>
            </div>

            <div className="space-y-3 pt-1 max-h-[220px] overflow-y-auto scrollbar-none">
              <span className="block text-[9px] uppercase font-black tracking-wider text-slate-400 font-mono">STOPS SEQUENCE</span>
              {routeResult.orderedStops.map((stop: any, idx: number) => {
                const matchingTask = tasks.find(t => {
                  const selected = t.selectedStores || (t.selectedStore ? [t.selectedStore] : []);
                  return selected.some(s => s.id === stop.store.id);
                });
                return (
                  <div key={idx} className="flex gap-2.5 text-xs border-l-2 border-emerald-500/50 pl-3.5 py-1 relative">
                    <span className="absolute left-[-5px] top-2 w-2 h-2 rounded-full bg-emerald-400" />
                    <div className="flex-1">
                      <p className="font-extrabold text-slate-200 leading-tight">
                        {stop.stopIndex}. {stop.store.name}
                      </p>
                      <p className="text-[11px] text-slate-400 font-medium">
                        {matchingTask ? matchingTask.text : 'Store Visit'}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono text-indigo-400 font-bold shrink-0">
                      {stop.distanceKm} km
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Aha Moments */}
        <section className="flex-1 flex flex-col border-b border-slate-800 min-h-[250px]">
          <div className="p-4 border-b border-slate-800/80 bg-slate-950 flex items-center justify-between">
            <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 font-mono">
              Aha! Moments (Live Feed)
            </h3>
            <span className="bg-indigo-600/20 text-indigo-400 text-[10px] font-semibold px-2 py-0.5 rounded border border-indigo-500/20">
              Active Monitoring
            </span>
          </div>

          <div className="p-4 space-y-3.5 max-h-[300px] xl:max-h-none overflow-y-auto">
            {moments.map((moment) => (
              <motion.div 
                key={moment.id}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="p-3.5 rounded-xl bg-slate-950/80 hover:bg-slate-950 border border-slate-800 border-l-4 border-l-indigo-500 shadow-sm transition-all text-left"
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-indigo-400 font-mono">
                      {moment.title}
                    </span>
                  </div>
                  <span className="text-[9px] font-mono text-slate-500">{moment.timeText}</span>
                </div>
                <p className="text-xs font-medium text-slate-200 leading-normal mb-2.5">
                  {moment.description}
                </p>
                <div className="flex justify-between items-center text-[10px] text-slate-500">
                  <span className="font-mono">Intent: {moment.intent}</span>
                  {moment.resolved && (
                    <span className="text-emerald-400 font-bold flex items-center gap-1">
                      <CheckCircle className="w-3 h-3" /> Resolved
                    </span>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Live Commerce Bids table (Bottom half) */}
        <section className="flex-1 flex flex-col bg-slate-950 min-h-[250px]">
          <div className="p-4 border-b border-slate-800 bg-slate-950 flex items-center justify-between">
            <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 font-mono">
              Live Commerce Bids
            </h3>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[10px] font-bold text-emerald-400 font-mono uppercase tracking-tight">
                {bids.length} Active Bids
              </span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            <table className="w-full text-left font-mono">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] text-slate-500 font-black tracking-widest bg-slate-900/40">
                  <th className="py-2.5 px-4 font-normal">Merchant Match</th>
                  <th className="py-2.5 px-4 font-normal text-right">Bid Intent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-xs">
                {bids.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-900/40 cursor-help transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-200">{b.merchant}</span>
                        <span className="text-[10px] text-slate-500 font-mono">Match trigger</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex flex-col items-end">
                        <span className="font-black text-emerald-400 text-sm">{b.discount}</span>
                        <span className="text-[10px] text-slate-400 block truncate max-w-[130px]">{b.intent}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Engine telemetry indicator gauge */}
          <div className="p-4 bg-slate-900 border-t border-slate-800">
            <div className="flex justify-between items-end mb-1">
              <span className="text-[10px] uppercase font-black tracking-widest text-slate-400 font-mono">
                Engine Optimization Rate
              </span>
              <span className="text-sm font-black text-indigo-400 font-mono">
                {engineEfficiency}%
              </span>
            </div>
            <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden p-[1px] border border-slate-800">
              <div 
                className="bg-indigo-600 h-full rounded-full shadow-[0_0_8px_rgba(99,102,241,1)] transition-all duration-500" 
                style={{ width: `${engineEfficiency}%` }}
              />
            </div>
          </div>
        </section>

      </aside>

    </div>
  );
}
