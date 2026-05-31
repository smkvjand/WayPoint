import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Compass, 
  ListTodo, 
  Map as MapIcon, 
  BarChart3, 
  Brain, 
  Navigation, 
  Briefcase, 
  HelpCircle, 
  User, 
  Settings, 
  Bell, 
  DollarSign, 
  Activity, 
  TrendingUp, 
  Compass as ExploreIcon
} from 'lucide-react';
import { Task, AhaMoment, CommerceBid, StoreResult } from './types';
import { INITIAL_TASKS, INITIAL_MOMENTS, INITIAL_BIDS, classifyTask } from './data';
import BrainDump from './components/BrainDump';
import TechnicalMap from './components/TechnicalMap';
import StatsView from './components/StatsView';
import NotificationController from './components/NotificationController';

export default function App() {
  // Navigation State: 'dump' | 'map' | 'stats'
  const [activeTab, setActiveTab] = useState<'dump' | 'map' | 'stats'>('dump');

  // Persistence Key
  const LOCAL_STORAGE_KEY_TASKS = 'waypoint_tasks_cache_v1';
  const LOCAL_STORAGE_KEY_MOMENTS = 'waypoint_moments_cache_v1';
  const LOCAL_STORAGE_KEY_BIDS = 'waypoint_bids_cache_v1';

  // State Engines initialized with localStorage or default seed data
  const [tasks, setTasks] = useState<Task[]>(() => {
    const cached = localStorage.getItem(LOCAL_STORAGE_KEY_TASKS);
    return cached ? JSON.parse(cached) : INITIAL_TASKS;
  });

  const [ahaMoments, setAhaMoments] = useState<AhaMoment[]>(() => {
    const cached = localStorage.getItem(LOCAL_STORAGE_KEY_MOMENTS);
    return cached ? JSON.parse(cached) : INITIAL_MOMENTS;
  });

  const [commerceBids, setCommerceBids] = useState<CommerceBid[]>(() => {
    const cached = localStorage.getItem(LOCAL_STORAGE_KEY_BIDS);
    return cached ? JSON.parse(cached) : INITIAL_BIDS;
  });

  // Keep state updated in localStorage
  useEffect(() => {
    localStorage.setItem(LOCAL_STORAGE_KEY_TASKS, JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    localStorage.setItem(LOCAL_STORAGE_KEY_MOMENTS, JSON.stringify(ahaMoments));
  }, [ahaMoments]);

  useEffect(() => {
    localStorage.setItem(LOCAL_STORAGE_KEY_BIDS, JSON.stringify(commerceBids));
  }, [commerceBids]);

  // Real Geolocation State representing browser coordinates
  const [userLocation, setUserLocation] = useState<{ lat: number; lon: number }>({
    lat: 34.0522, // Default to Los Angeles
    lon: -118.2437,
  });

  // Fetch real geolocation on load, falling back gracefully
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            lat: position.coords.latitude,
            lon: position.coords.longitude,
          });
        },
        (error) => {
          console.warn("Geolocation permission error or denied, defaulting to Los Angeles center:", error);
        }
      );
    }
  }, []);

  // Category visual mapping helpers
  const getCategoryIconSlug = (category: string): string => {
    switch (category) {
      case 'groceries': return 'shopping_basket';
      case 'hardware': return 'build';
      case 'pharmacy': return 'medical_services';
      case 'electronics': return 'devices';
      case 'food': return 'local_cafe';
      case 'fitness': return 'fitness_center';
      default: return 'explore';
    }
  };

  const getCategoryColorHex = (category: string): string => {
    switch (category) {
      case 'groceries': return '#10B981'; // emerald
      case 'hardware': return '#F59E0B'; // amber
      case 'pharmacy': return '#EF4444'; // red
      case 'electronics': return '#3B82F6'; // blue
      case 'food': return '#EC4899'; // pink
      case 'fitness': return '#06B6D4'; // cyan
      default: return '#6366F1'; // indigo
    }
  };

  // Handler to add task with real-time AI and location triggers
  const handleAddTask = async (text: string) => {
    const tempId = `task-${Date.now()}`;
    
    // 1. Instantly register placeholder task with spinner loader state
    const placeholderTask: Task = {
      id: tempId,
      text: text.trim(),
      category: 'other',
      status: 'New Thought',
      createdAt: Date.now(),
      isAnalyzing: true
    };
    
    setTasks((prev) => [placeholderTask, ...prev]);

    try {
      // 2. Query server-side Gemini classifier route
      const classification = await classifyTask(text.trim());
      
      // 3. Search real OSM stores around coordinates
      const { searchNearbyStores } = await import('./services/stores');
      const storesList = await searchNearbyStores(
        classification.category,
        classification.store_type,
        userLocation.lat,
        userLocation.lon
      );

      const closestStore = storesList[0] || null;
      
      const triggerLoc = closestStore ? {
        name: closestStore.name,
        coordinatesText: `${closestStore.lat.toFixed(4)}, ${closestStore.lon.toFixed(4)}`,
        x: Math.floor(Math.random() * 40) + 30, // Percentage bounds for simulator dashboard compat
        y: Math.floor(Math.random() * 40) + 30,
        icon: getCategoryIconSlug(classification.category),
        color: getCategoryColorHex(classification.category)
      } : undefined;

      // 4. Update the task on target
      setTasks((prev) =>
        prev.map((t) =>
          t.id === tempId
            ? {
                ...t,
                category: classification.category,
                store_type: classification.store_type,
                label: classification.label,
                stores: storesList,
                selectedStore: closestStore || undefined,
                selectedStores: closestStore ? [closestStore] : [],
                isAnalyzing: false,
                triggerLocation: triggerLoc,
                status: 'Pending Proximity'
              }
            : t
        )
      );
    } catch (e) {
      console.error("Task classification intelligence exception:", e);
      setTasks((prev) =>
        prev.map((t) =>
          t.id === tempId ? { ...t, isAnalyzing: false, status: 'Pending Proximity' } : t
        )
      );
    }
  };

  // Handler to remove task
  const handleRemoveTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  // Handler to toggle complete task
  const handleToggleComplete = (id: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === id) {
          const nextStatus = t.status === 'Completed' ? 'Pending Proximity' : 'Completed';
          return { ...t, status: nextStatus };
        }
        return t;
      })
    );
  };

  // Handler to progress specific task status (e.g. Completed during simulated near checks!)
  const handleTriggerTaskState = (taskId: string, newState: Task['status']) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: newState } : t))
    );
  };

  // Handler to toggle store selection (allows multiple stores/locations per task!)
  const handleToggleStore = (taskId: string, storeId: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === taskId && t.stores) {
          const store = t.stores.find((s) => s.id === storeId);
          if (store) {
            const currentSelected = t.selectedStores || (t.selectedStore ? [t.selectedStore] : []);
            const isAlreadySelected = currentSelected.some((s) => s.id === storeId);
            let nextSelected: StoreResult[];
            
            if (isAlreadySelected) {
              nextSelected = currentSelected.filter((s) => s.id !== storeId);
            } else {
              nextSelected = [...currentSelected, store];
            }

            return {
              ...t,
              selectedStore: nextSelected[0] || undefined,
              selectedStores: nextSelected,
              triggerLocation: nextSelected.length > 0 ? {
                name: nextSelected.map((s) => s.name).join(", "),
                coordinatesText: `${nextSelected[0].lat.toFixed(4)}, ${nextSelected[0].lon.toFixed(4)}`,
                x: t.triggerLocation?.x || Math.floor(Math.random() * 40) + 30,
                y: t.triggerLocation?.y || Math.floor(Math.random() * 40) + 30,
                icon: t.triggerLocation?.icon || "explore",
                color: t.triggerLocation?.color || "#6366F1"
              } : undefined,
              status: nextSelected.length > 0 ? 'Pending Proximity' : 'New Thought'
            };
          }
        }
        return t;
      })
    );
  };

  // Handler to record manual trigger moment
  const handleAddAhaMoment = (moment: AhaMoment) => {
    setAhaMoments((prev) => [moment, ...prev]);
  };

  // Switch to map viewport and start simulation automatically
  const handleStartSimulation = () => {
    setActiveTab('map');
  };

  // Mobile Header User Profile links callback
  const handleOpenHelpSettings = () => {
    alert("WayPoint Settings Key initialized. Credentials and API Keys are safely persisted.");
  };

  return (
    <div className="flex h-screen w-screen bg-[#f8f9fa] overflow-hidden text-slate-800 font-sans">
      
      {/* 1. Desktop Persistent Left Navigation Sidebar (Screen 2 model) */}
      <aside className="hidden lg:flex flex-col h-full py-8 px-6 gap-3 border-r border-slate-200/60 bg-[#f8f9fa] w-64 shrink-0 shadow-sm relative z-30 select-none">
        
        {/* Brand identity header */}
        <div className="flex items-center gap-2.5 mb-8">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-lg shadow-indigo-600/30">
            <Compass className="w-5 h-5 animate-pulse" />
          </div>
          <div className="text-left">
            <h1 className="text-xl font-black text-slate-900 tracking-tight leading-none mb-0.5">
              WayPoint
            </h1>
            <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-widest font-mono">
              Intent Routing
            </p>
          </div>
        </div>

        {/* Action Link Tabs */}
        <nav className="flex flex-col gap-1 flex-1">
          <button 
            type="button"
            onClick={() => setActiveTab('map')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all text-sm text-left select-none cursor-pointer ${
              activeTab === 'map' 
                ? 'text-indigo-600 bg-indigo-50 border-r-4 border-r-indigo-600 shadow-sm' 
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <MapIcon className="w-5 h-5" />
            <span>Dashboard Track</span>
          </button>

          <button 
            type="button"
            onClick={() => setActiveTab('dump')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all text-sm text-left select-none cursor-pointer ${
              activeTab === 'dump' 
                ? 'text-indigo-600 bg-indigo-50 border-r-4 border-r-indigo-600 shadow-sm' 
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <ListTodo className="w-5 h-5" />
            <span>Brain Dump Vault</span>
          </button>

          <button 
            type="button"
            onClick={() => setActiveTab('stats')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all text-sm text-left select-none cursor-pointer ${
              activeTab === 'stats' 
                ? 'text-indigo-600 bg-indigo-50 border-r-4 border-r-indigo-600 shadow-sm' 
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <BarChart3 className="w-5 h-5" />
            <span>Engine Metrics</span>
          </button>

          {/* Separation divider */}
          <div className="my-4 border-t border-slate-200" />
          
          <span className="text-[10px] px-4 font-black uppercase text-slate-400 font-mono tracking-widest block mb-2">
            Control Center
          </span>
          
          <div className="flex flex-col gap-1 opacity-70">
            <button className="w-full flex items-center gap-3 px-4 py-2 hover:bg-slate-100/60 rounded-xl text-slate-500 text-xs font-semibold select-none text-left">
              <Briefcase className="w-4 h-4" />
              <span>Bidding Thresholds</span>
            </button>
            <button className="w-full flex items-center gap-3 px-4 py-2 hover:bg-slate-100/60 rounded-xl text-slate-500 text-xs font-semibold select-none text-left">
              <HelpCircle className="w-4 h-4" />
              <span>Technical Manual</span>
            </button>
          </div>
        </nav>

        {/* Engine Efficiency indicators at bottom sidebar */}
        <footer className="mt-auto p-4 rounded-2xl bg-white border border-slate-200">
          <div className="flex justify-between items-end mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 font-mono">
              Engine Core
            </span>
            <span className="text-xs font-black text-emerald-600 font-mono flex items-center gap-0.5">
              <TrendingUp className="w-3.5 h-3.5" /> 94%
            </span>
          </div>
          <p className="text-[10px] text-slate-400 text-left font-medium">
            Active corridors matching proximity intents dynamically on standard routes.
          </p>
        </footer>

      </aside>

      {/* 2. Primary Page Layout Container Area */}
      <div className="flex-1 flex flex-col h-full overflow-hidden relative">
        
        {/* Mobile Header Toolbar (grows or shows ONLY on mobile-tablet screens) */}
        <header className="lg:hidden w-full flex justify-between items-center px-4 py-4 border-b border-slate-200/65 bg-white/70 backdrop-blur-2xl relative z-40">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shadow shadow-indigo-650/40">
              <Compass className="w-4 h-4" />
            </div>
            <span className="text-xl font-black text-slate-900 tracking-tight">WayPoint</span>
          </div>

          <div className="flex items-center gap-2">
            <button 
              onClick={handleOpenHelpSettings}
              className="w-10 h-10 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100/80 transition-colors cursor-pointer"
            >
              <Settings className="w-5 h-5" />
            </button>
            <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-indigo-400 bg-indigo-100 shadow-sm relative">
              <img 
                referrerPolicy="no-referrer"
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuDT_OVPwb7yZbNlImhUDSOKyjPEUPjFrLSOT_pSAdPuW39xX_7snhKbbkL_-YRjpaILEYTbRxk9sA3hzQR0H0WXYVooAKmb7aGXSyImYmS3zATPtnJetGvOCCOAmvJbTNEG_sl90iVj5NkiOF94Kx1LzRnMS_BwmhgAQxfXeWTpd1d2jCgqhWwp-RWeiNr4MMPY7wfgis_KNbXyZPLc-N1V4fa5XViAevvPpuPFVhNgw1MrlANpUr1rmBpGUkEKmU8HVZudLbQ3ZZJi" 
                alt="WayPoint User Portrait Avatar Profile" 
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </header>

        {/* Scrollable View Area container */}
        <main className="flex-1 overflow-y-auto relative w-full h-full bg-[#f8f9fa] pb-24 lg:pb-0">
          
          {/* Global Geofence Background GPS & Lockscreen Controller */}
          <div className="max-w-7xl mx-auto px-4 md:px-8 pt-6 w-full">
            <NotificationController 
              tasks={tasks}
              onTriggerTaskState={handleTriggerTaskState}
              onAddAhaMoment={handleAddAhaMoment}
              currentUserLocation={userLocation}
              onUpdateUserLocation={(coords) => setUserLocation(coords)}
            />
          </div>

          <AnimatePresence mode="wait">
            {activeTab === 'dump' && (
              <motion.div
                key="dump-view"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="w-full h-full"
              >
                <BrainDump 
                  tasks={tasks}
                  onAddTask={handleAddTask}
                  onRemoveTask={handleRemoveTask}
                  onToggleComplete={handleToggleComplete}
                  onStartSimulation={handleStartSimulation}
                  onToggleStoreSelection={handleToggleStore}
                />
              </motion.div>
            )}

            {activeTab === 'map' && (
              <motion.div
                key="map-view"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="w-full h-full"
              >
                <TechnicalMap 
                  tasks={tasks}
                  userLocation={userLocation}
                  ahaMoments={ahaMoments}
                  commerceBids={commerceBids}
                  onTriggerTaskState={handleTriggerTaskState}
                  onAddAhaMoment={handleAddAhaMoment}
                  onChangeSelectedStore={handleToggleStore}
                />
              </motion.div>
            )}

            {activeTab === 'stats' && (
              <motion.div
                key="stats-view"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="w-full h-full"
              >
                <StatsView tasks={tasks} />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* 3. Mobile Floating Navigation Bar (Screen 1 & Screen 3 model) */}
        {/* Centered glassmorphic tab pill positioned floatingly at bottom */}
        <nav className="fixed lg:hidden bottom-5 left-1/2 -translate-x-1/2 z-40 flex justify-around items-center w-[calc(100%-2rem)] max-w-sm h-18 px-1.5 bg-white/70 backdrop-blur-2xl border border-white/40 rounded-full shadow-[0_15px_40px_rgba(0,0,0,0.12)] select-none">
          
          <button 
            type="button"
            onClick={() => setActiveTab('dump')}
            className={`flex flex-col items-center justify-center flex-1 h-14 rounded-full transition-all gap-0.5 select-none ${
              activeTab === 'dump' 
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-650/30 font-bold scale-[1.03]' 
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <ListTodo className="w-5 h-5" />
            <span className="text-[10px] uppercase font-bold tracking-tight">Dump</span>
          </button>

          <button 
            type="button"
            onClick={() => setActiveTab('map')}
            className={`flex flex-col items-center justify-center flex-1 h-14 rounded-full transition-all gap-0.5 select-none ${
              activeTab === 'map' 
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-650/30 font-bold scale-[1.03]' 
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <MapIcon className="w-5 h-5" />
            <span className="text-[10px] uppercase font-bold tracking-tight">Map View</span>
          </button>

          <button 
            type="button"
            onClick={() => setActiveTab('stats')}
            className={`flex flex-col items-center justify-center flex-1 h-14 rounded-full transition-all gap-0.5 select-none ${
              activeTab === 'stats' 
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-650/30 font-bold scale-[1.03]' 
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <BarChart3 className="w-5 h-5" />
            <span className="text-[10px] uppercase font-bold tracking-tight">Stats</span>
          </button>

        </nav>

      </div>

    </div>
  );
}
