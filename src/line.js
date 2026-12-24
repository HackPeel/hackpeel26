// The 19 stops of the Hazel McCallion Line, south to north.
export const stations = [
  'Port Credit', 'Mineola', 'North Service', 'Queensway', 'Dundas', 'Cooksville', 'Fairview',
  'Burnhamthorpe', 'Robert Speck', 'Mississauga City Centre', 'Eglinton', 'Bristol', 'Matheson',
  'Britannia', 'Courtneypark', 'Derry', 'Ray Lawson', 'County Court', 'Brampton Gateway',
]

// Stops with a section on the page. `at` is the index in `stations`.
export const stops = [
  { id: 'port-credit', name: 'Port Credit', at: 0 },
  { id: 'cooksville', name: 'Cooksville', at: 5 },
  { id: 'city-centre', name: 'City Centre', at: 9 },
  { id: 'courtneypark', name: 'Courtneypark', at: 14 },
  { id: 'brampton-gateway', name: 'Brampton Gateway', at: 18 },
]

// Ride position (0 to 4) to station position (0 to 18).
export function stationAt(p) {
  const i = Math.min(Math.floor(p), stops.length - 2)
  return stops[i].at + (stops[i + 1].at - stops[i].at) * (p - i)
}
