// Regional Game Board Data Structure für Fagri Family Dashboard
// 5 Makroregionen + 20 Einzelne italienische Regionen

export const regionalData = {
  'nord-ovest': {
    name: 'Nord-Ovest',
    emoji: '',
    color: 'amber',
    totalActivities: 38,
    totalCO2Savings: 4200,
    regions: [
      { name: 'Lombardia', carbonFarming: 3, renewableEnergy: 2, co2Savings: 1800, contracts: 18, certificates: 2 },
      { name: 'Piemonte', carbonFarming: 2, renewableEnergy: 1, co2Savings: 1200, contracts: 12, certificates: 1 },
      { name: 'Liguria', carbonFarming: 1, renewableEnergy: 1, co2Savings: 800, contracts: 6, certificates: 1 },
      { name: 'Valle d\'Aosta', carbonFarming: 0, renewableEnergy: 1, co2Savings: 400, contracts: 2, certificates: 0 },
    ]
  },
  'nord-est': {
    name: 'Nord-Est',
    emoji: '',
    color: 'blue',
    totalActivities: 32,
    totalCO2Savings: 3500,
    regions: [
      { name: 'Veneto', carbonFarming: 2, renewableEnergy: 1, co2Savings: 1200, contracts: 12, certificates: 1 },
      { name: 'Emilia-Romagna', carbonFarming: 2, renewableEnergy: 1, co2Savings: 1100, contracts: 10, certificates: 1 },
      { name: 'Trentino-Alto Adige', carbonFarming: 0, renewableEnergy: 2, co2Savings: 900, contracts: 7, certificates: 1 },
      { name: 'Friuli-Venezia Giulia', carbonFarming: 1, renewableEnergy: 0, co2Savings: 300, contracts: 3, certificates: 0 },
    ]
  },
  'centro': {
    name: 'Centro',
    emoji: '',
    color: 'emerald',
    totalActivities: 20,
    totalCO2Savings: 2200,
    regions: [
      { name: 'Lazio', carbonFarming: 1, renewableEnergy: 1, co2Savings: 800, contracts: 8, certificates: 1 },
      { name: 'Toscana', carbonFarming: 1, renewableEnergy: 0, co2Savings: 600, contracts: 5, certificates: 1 },
      { name: 'Marche', carbonFarming: 1, renewableEnergy: 0, co2Savings: 500, contracts: 4, certificates: 0 },
      { name: 'Umbria', carbonFarming: 0, renewableEnergy: 0, co2Savings: 300, contracts: 3, certificates: 0 },
    ]
  },
  'sud': {
    name: 'Sud',
    emoji: '',
    color: 'orange',
    totalActivities: 18,
    totalCO2Savings: 2400,
    regions: [
      { name: 'Campania', carbonFarming: 2, renewableEnergy: 0, co2Savings: 900, contracts: 7, certificates: 0 },
      { name: 'Puglia', carbonFarming: 2, renewableEnergy: 0, co2Savings: 800, contracts: 5, certificates: 0 },
      { name: 'Calabria', carbonFarming: 1, renewableEnergy: 0, co2Savings: 400, contracts: 3, certificates: 0 },
      { name: 'Basilicata', carbonFarming: 1, renewableEnergy: 0, co2Savings: 200, contracts: 2, certificates: 0 },
      { name: 'Abruzzo', carbonFarming: 0, renewableEnergy: 0, co2Savings: 100, contracts: 1, certificates: 0 },
      { name: 'Molise', carbonFarming: 0, renewableEnergy: 0, co2Savings: 0, contracts: 0, certificates: 0 },
    ]
  },
  'isole': {
    name: 'Isole',
    emoji: '',
    color: 'purple',
    totalActivities: 15,
    totalCO2Savings: 2100,
    regions: [
      { name: 'Sicilia', carbonFarming: 3, renewableEnergy: 0, co2Savings: 1400, contracts: 9, certificates: 0 },
      { name: 'Sardegna', carbonFarming: 2, renewableEnergy: 0, co2Savings: 700, contracts: 6, certificates: 0 },
    ]
  }
};

export const getColorClasses = (color: string, variant: 'border' | 'bg' | 'text') => {
  const colors: Record<string, Record<string, string>> = {
    amber: {
      border: 'border-amber-300',
      bg: 'bg-gradient-to-r from-amber-50 to-orange-50 hover:from-amber-100 hover:to-orange-100',
      text: 'text-amber-900'
    },
    blue: {
      border: 'border-blue-300',
      bg: 'bg-gradient-to-r from-blue-50 to-indigo-50 hover:from-blue-100 hover:to-indigo-100',
      text: 'text-blue-900'
    },
    emerald: {
      border: 'border-emerald-300',
      bg: 'bg-gradient-to-r from-emerald-50 to-green-50 hover:from-emerald-100 hover:to-green-100',
      text: 'text-emerald-900'
    },
    orange: {
      border: 'border-orange-300',
      bg: 'bg-gradient-to-r from-orange-50 to-amber-50 hover:from-orange-100 hover:to-amber-100',
      text: 'text-orange-900'
    },
    purple: {
      border: 'border-purple-300',
      bg: 'bg-gradient-to-r from-purple-50 to-pink-50 hover:from-purple-100 hover:to-pink-100',
      text: 'text-purple-900'
    }
  };
  
  return colors[color]?.[variant] || '';
};
