export const FUEL_DEFAULTS = {
  benzine: { price: 1.72, consumption: 6.5, label: 'Benzine (E10)', code: 'E10', unit: '€/L' },
  diesel: { price: 1.68, consumption: 5.5, label: 'Diesel (B7)', code: 'B7', unit: '€/L' },
  lpg: { price: 0.85, consumption: 8.0, label: 'LPG', code: 'LPG', unit: '€/L' },
  hybride: { price: 1.7, consumption: 4.5, label: 'Hybride (E10)', code: 'E10', unit: '€/L' },
  elektrisch: { price: 0.3, consumption: 15, label: 'Elektrisch', code: 'Electrique', unit: '€/kWh' },
};

export function getFuelDefaults(fuelType) {
  return FUEL_DEFAULTS[fuelType] || FUEL_DEFAULTS.benzine;
}

export function calcFuelCost(distKm, fuelType, pricePerUnit, consumption) {
  const trip = (distKm / 100) * consumption * pricePerUnit;
  return +trip.toFixed(2);
}

export function buildCarbuUrl(city, postcode, fuelType) {
  const fuel = getFuelDefaults(fuelType);
  const cityEnc = encodeURIComponent(city.trim());
  const pc = encodeURIComponent(String(postcode).trim());
  return `https://carbu.com/belgique/liste-stations-service/${fuel.code}/${cityEnc}/${pc}/BE_foi_2580`;
}
