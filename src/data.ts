import { Task, TaskCategory, AhaMoment, CommerceBid } from './types';

export const INITIAL_TASKS: Task[] = [
  {
    id: 't-1',
    text: 'Buy AA batteries',
    category: 'shopping',
    status: 'Pending Proximity',
    createdAt: Date.now() - 3600000 * 2,
    triggerLocation: {
      name: 'CVS Pharmacy',
      x: 35,
      y: 55,
      icon: 'medical_services',
      color: '#E02424'
    }
  },
  {
    id: 't-2',
    text: 'Caffeine pills',
    category: 'health',
    status: 'Pending Proximity',
    createdAt: Date.now() - 3600000,
    triggerLocation: {
      name: '7-Eleven',
      x: 65,
      y: 45,
      icon: 'local_convenience_store',
      color: '#006c49'
    }
  },
  {
    id: 't-3',
    text: 'Return gym protein',
    category: 'fitness',
    status: 'Pending Proximity',
    createdAt: Date.now() - 1800000,
    triggerLocation: {
      name: 'Whole Foods',
      x: 28,
      y: 40,
      icon: 'shopping_basket',
      color: '#006c49'
    }
  }
];

export const INITIAL_MOMENTS: AhaMoment[] = [
  {
    id: 'm-1',
    title: 'High-Value Conversion',
    description: 'User diverted to 7-Eleven — $14 savings alert triggered successful reroute.',
    intent: 'Late-night Snack',
    timeText: '2m ago',
    category: 'high-value'
  },
  {
    id: 'm-2',
    title: 'Route Optimized',
    description: 'Avoided 12min traffic spike on I-280 via Shell Station pitstop bid.',
    intent: 'Commute Home',
    timeText: '8m ago',
    category: 'route-optimized'
  },
  {
    id: 'm-3',
    title: 'Market Opportunity',
    description: "User matched with Whole Foods promo during 'Grocery' intent surge.",
    intent: 'Dinner Prep',
    timeText: '14m ago',
    category: 'market-opportunity'
  }
];

export const INITIAL_BIDS: CommerceBid[] = [
  {
    id: 'b-1',
    merchant: 'Coffee Shop A',
    intent: 'Break',
    discount: '-$2.50',
    active: true
  },
  {
    id: 'b-2',
    merchant: 'Fast Gas Co.',
    intent: 'Fuel',
    discount: '-$0.15/gal',
    active: true
  },
  {
    id: 'b-3',
    merchant: 'MegaMart',
    intent: 'Grocery',
    discount: '-$5.00',
    active: true
  },
  {
    id: 'b-4',
    merchant: 'Zen Spa',
    intent: 'Relax',
    discount: '-15%',
    active: true
  }
];

export { classifyTask } from './services/ai';

