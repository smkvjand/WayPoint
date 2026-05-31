export type TaskCategory = 'shopping' | 'health' | 'fitness' | 'food' | 'other' | 'groceries' | 'hardware' | 'pharmacy' | 'electronics';

export interface StoreResult {
  id: string;
  name: string;
  lat: number;
  lon: number;
  address: string;
  distanceKm: number;
  category: TaskCategory;
}

export interface Task {
  id: string;
  text: string;
  category: TaskCategory;
  status: 'Pending Proximity' | 'New Thought' | 'Optimized' | 'Completed';
  createdAt: number;
  isAnalyzing?: boolean;
  store_type?: string;
  label?: string;
  stores?: StoreResult[];
  selectedStore?: StoreResult;
  selectedStores?: StoreResult[];
  triggerLocation?: {
    name: string;
    coordinatesText?: string;
    x: number; // Percent relative position in map
    y: number; // Percent relative position in map
    icon: string;
    color: string;
  };
}

export interface AhaMoment {
  id: string;
  title: string;
  description: string;
  timeText: string;
  intent: string;
  category: 'high-value' | 'route-optimized' | 'market-opportunity';
  resolved?: boolean;
}

export interface CommerceBid {
  id: string;
  merchant: string;
  intent: string;
  discount: string;
  active: boolean;
}

export interface NavigationTab {
  id: 'dump' | 'map' | 'stats';
  label: string;
  icon: string;
}
