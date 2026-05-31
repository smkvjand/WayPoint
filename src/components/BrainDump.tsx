import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Brain, 
  ShoppingCart, 
  Pill, 
  Dumbbell, 
  Coffee, 
  FileText, 
  MoreHorizontal, 
  Trash2, 
  Check, 
  Activity,
  Play,
  Wrench,
  Smartphone,
  Loader2
} from 'lucide-react';
import { Task, TaskCategory } from '../types';

interface BrainDumpProps {
  tasks: Task[];
  onAddTask: (text: string) => void;
  onRemoveTask: (id: string) => void;
  onToggleComplete: (id: string) => void;
  onStartSimulation: () => void;
  onToggleStoreSelection?: (taskId: string, storeId: string) => void;
}

export default function BrainDump({
  tasks,
  onAddTask,
  onRemoveTask,
  onToggleComplete,
  onStartSimulation,
  onToggleStoreSelection,
}: BrainDumpProps) {
  const [inputText, setInputText] = useState('');
  const [activeMenu, setActiveMenu] = useState<string | null>(null);

  // Quick action tags
  const QUICK_SUGGESTIONS = [
    'Buy AA batteries',
    'Caffeine pills',
    'Return gym protein',
    'Grab iced matcha',
    'Pick up pharmacy prescription'
  ];

  const handleAdd = () => {
    if (!inputText.trim()) return;
    onAddTask(inputText);
    setInputText('');
  };

  const getCategoryIcon = (category: TaskCategory) => {
    switch (category) {
      case 'shopping':
      case 'groceries':
        return <ShoppingCart className="w-6 h-6 text-indigo-600" />;
      case 'health':
      case 'pharmacy':
        return <Pill className="w-6 h-6 text-red-500" />;
      case 'fitness':
        return <Dumbbell className="w-6 h-6 text-emerald-600" />;
      case 'food':
        return <Coffee className="w-6 h-6 text-amber-600" />;
      case 'hardware':
        return <Wrench className="w-6 h-6 text-amber-500" />;
      case 'electronics':
        return <Smartphone className="w-6 h-6 text-blue-500" />;
      default:
        return <FileText className="w-6 h-6 text-slate-500" />;
    }
  };

  const getCategoryImageColor = (category: TaskCategory) => {
    switch (category) {
      case 'shopping':
      case 'groceries':
        return 'bg-indigo-50 border-indigo-100';
      case 'health':
      case 'pharmacy':
        return 'bg-red-50 border-red-100';
      case 'fitness':
        return 'bg-emerald-50 border-emerald-100';
      case 'food':
        return 'bg-orange-50 border-orange-100';
      case 'hardware':
        return 'bg-amber-50 border-amber-100';
      case 'electronics':
        return 'bg-blue-50 border-blue-100';
      default:
        return 'bg-slate-50 border-slate-100';
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-140px)] w-full py-6">
      {/* Background Mesh Orbs */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute top-10 left-[-100px] w-96 h-96 bg-indigo-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-pulse" />
        <div className="absolute bottom-20 right-[-100px] w-96 h-96 bg-emerald-200 rounded-full mix-blend-multiply filter blur-3xl opacity-20" />
      </div>

      <div className="relative z-10 max-w-2xl mx-auto px-4">
        {/* Intro Section */}
        <section className="mb-10 text-center md:text-left">
          <motion.h1 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-4xl md:text-5xl font-extrabold text-slate-900 tracking-tight leading-none mb-3"
          >
            What's on your mind?
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="text-lg text-slate-500 font-medium"
          >
            Offload your thoughts. We'll find the way.
          </motion.p>
        </section>

        {/* Input Bar */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.15 }}
          className="relative group mb-8 p-1.5 rounded-full premium-input bg-white/70 backdrop-blur-md flex items-center shadow-lg transition-all focus-within:ring-2 focus-within:ring-indigo-500/20"
        >
          <div className="pl-4 pr-2 text-indigo-500">
            <Brain className="w-6 h-6 animate-pulse" />
          </div>
          <input 
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
            placeholder="Type a task or idea (e.g. caffeine pills, buy batteries...)"
            className="w-full py-3 px-2 bg-transparent border-none text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-0 text-base md:text-lg"
          />
          <button 
            type="button"
            onClick={handleAdd}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-full px-6 md:px-8 py-3.5 shadow-md hover:shadow-indigo-500/20 active:scale-95 transition-all text-sm md:text-base shrink-0"
          >
            Add
          </button>
        </motion.div>

        {/* Suggestions pills */}
        <div className="flex flex-wrap gap-2 items-center mb-10 overflow-x-auto pb-2 scrollbar-none">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-widest mr-1">Suggestions:</span>
          {QUICK_SUGGESTIONS.map((sug) => (
            <button
              key={sug}
              onClick={() => setInputText(sug)}
              className="text-xs md:text-sm bg-white/60 hover:bg-indigo-50 hover:text-indigo-600 text-slate-600 border border-slate-200/60 rounded-full px-3.5 py-1.5 transition-all font-medium whitespace-nowrap shrink-0 hover:border-indigo-200"
            >
              {sug}
            </button>
          ))}
        </div>

        {/* Header Count */}
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xs uppercase tracking-widest font-bold text-slate-400 flex items-center gap-2">
            <span>Intent Corridors</span>
            <span className="bg-indigo-100 text-indigo-700 rounded-full px-2 py-0.5 text-[10px] font-black">{tasks.length} active</span>
          </h2>
          {tasks.length > 0 && (
            <span className="text-xs text-slate-400 italic">Tap items near simulated locations to interact</span>
          )}
        </div>

        {/* Task List */}
        <div className="space-y-4 mb-40">
          <AnimatePresence mode="popLayout">
            {tasks.length === 0 ? (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="glass-card hover:bg-white/60 p-8 rounded-2xl text-center border border-dashed border-slate-300"
              >
                <Brain className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                <h3 className="font-bold text-slate-700 text-lg mb-1">Your Brain Vault is Empty</h3>
                <p className="text-sm text-slate-400 max-w-sm mx-auto">
                  Type an idea above. WayPoint will automatically map proximity triggers on your commute trajectory!
                </p>
              </motion.div>
            ) : (
              tasks.map((task, i) => (
                <motion.div
                  key={task.id}
                  initial={{ opacity: 0, y: 30, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9, y: -20 }}
                  transition={{ duration: 0.4, cubicBezier: [0.16, 1, 0.3, 1], delay: Math.min(i * 0.05, 0.3) }}
                  className="glass-card bg-white/40 hover:bg-white/75 border border-white/60 p-5 rounded-2xl group transition-all duration-300 hover:shadow-lg hover:shadow-indigo-500/5 hover:-translate-y-0.5 relative flex flex-col gap-4"
                >
                  {/* Top Row: Icon, Title, and Options button */}
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-4">
                      {/* Category Icon Container */}
                      <div className={`w-14 h-14 rounded-2xl flex items-center justify-center border ${getCategoryImageColor(task.category)} shadow-sm transition-all duration-300 group-hover:scale-105 shrink-0`}>
                        {task.isAnalyzing ? <Loader2 className="w-6 h-6 text-indigo-600 animate-spin" /> : getCategoryIcon(task.category)}
                      </div>

                      <div>
                        <h3 className={`font-bold text-lg text-slate-900 tracking-tight leading-tight ${task.status === 'Completed' || task.status === 'Optimized' ? 'line-through text-slate-400' : ''}`}>
                          {task.text}
                        </h3>
                        
                        {/* Label badge */}
                        <div className="flex flex-wrap items-center gap-2 mt-1.5">
                          {task.isAnalyzing ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 animate-pulse">
                              Mapping real-time triggers...
                            </span>
                          ) : task.status === 'Completed' || task.status === 'Optimized' ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5"></span>
                              {task.status}
                            </span>
                          ) : task.status === 'New Thought' ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100/50">
                              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mr-1.5 animate-pulse"></span>
                              New Thought
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-100/50">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mr-1.5 animate-pulse"></span>
                              {task.status}
                            </span>
                          )}

                          {task.triggerLocation && !task.isAnalyzing && (
                            <span className="text-xs text-slate-400 font-medium flex items-center gap-1">
                              • Proximity: <span className="font-semibold text-slate-500 max-w-[150px] truncate">{task.triggerLocation.name}</span>
                            </span>
                          )}
                          {task.label && !task.isAnalyzing && (
                            <span className="bg-slate-100 px-2.5 py-0.5 rounded-md font-mono text-[10px] text-slate-500">
                              {task.label}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="relative">
                      <button 
                        onClick={() => setActiveMenu(activeMenu === task.id ? null : task.id)}
                        className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-slate-100/80 text-slate-500 transition-colors focus:outline-none"
                      >
                        <MoreHorizontal className="w-5 h-5" />
                      </button>

                      {/* Popover Action Menu */}
                      {activeMenu === task.id && (
                        <>
                          <div 
                            className="fixed inset-0 z-40" 
                            onClick={() => setActiveMenu(null)}
                          />
                          <div className="absolute right-0 top-11 bg-white border border-slate-200 shadow-xl rounded-xl p-1.5 z-50 w-44 animate-in fade-in slide-in-from-top-2">
                            <button
                              onClick={() => {
                                onToggleComplete(task.id);
                                setActiveMenu(null);
                              }}
                              className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 hover:text-indigo-600 rounded-lg font-medium transition-colors"
                            >
                              <Check className="w-4 h-4" />
                              {task.status === 'Completed' ? 'Mark Pending' : 'Mark Completed'}
                            </button>
                            <button
                              onClick={() => {
                                onRemoveTask(task.id);
                                setActiveMenu(null);
                              }}
                              className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 hover:text-red-700 rounded-lg font-medium transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                              Delete Idea
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Mapped Stores checklist section */}
                  {task.stores && task.stores.length > 0 && (
                    <div className="pt-3 border-t border-slate-200/50">
                      <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider mb-2 font-mono">
                        Target Locations ({(task.selectedStores || (task.selectedStore ? [task.selectedStore] : [])).length} selected)
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {task.stores.map((store) => {
                          const isSelected = (task.selectedStores || (task.selectedStore ? [task.selectedStore] : [])).some(s => s.id === store.id);
                          return (
                            <button
                              key={store.id}
                              type="button"
                              onClick={() => onToggleStoreSelection?.(task.id, store.id)}
                              className={`flex items-center justify-between p-2.5 rounded-xl border text-left transition-all ${
                                isSelected 
                                  ? 'bg-indigo-50/50 border-indigo-200 text-indigo-950 font-semibold shadow-xs' 
                                  : 'bg-white/40 hover:bg-white/80 border-slate-200/50 text-slate-600'
                              }`}
                            >
                              <div className="truncate pr-2">
                                <span className="block text-xs font-bold truncate text-slate-800">{store.name}</span>
                                <span className="block text-[10px] text-slate-400 truncate font-medium">{store.address}</span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[9px] font-mono font-bold text-slate-400">{store.distanceKm} km</span>
                                <div className={`w-4 h-4 rounded flex items-center justify-center border transition-colors ${
                                  isSelected ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-slate-300'
                                }`}>
                                  {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </motion.div>
              ))
            )}
          </AnimatePresence>
        </div>

        {/* Simulated commute callout overlay at the bottom right */}
        {tasks.length > 0 && (
          <motion.button 
            onClick={onStartSimulation}
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            whileHover={{ y: -4, scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="fixed bottom-24 right-4 md:right-8 z-30 bg-gradient-to-r from-indigo-600 via-indigo-700 to-emerald-500 text-white font-bold rounded-full py-4.5 px-8 md:px-10 shadow-[0_15px_40px_-5px_rgba(70,72,212,0.4)] hover:shadow-[0_15px_40px_rgba(70,72,212,0.6)] flex items-center gap-3 transition-all duration-300 border border-white/20 select-none cursor-pointer"
          >
            <div className="w-2 h-2 bg-emerald-400 rounded-full animate-ping" />
            <Play className="w-5 h-5 fill-white" />
            <span className="uppercase tracking-wider font-extrabold text-xs md:text-sm">Simulate Commute</span>
          </motion.button>
        )}
      </div>
    </div>
  );
}
