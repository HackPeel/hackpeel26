// The 19 stops of the Hazel McCallion Line, south to north.
export const stations = [
  'Port Credit', 'Mineola', 'North Service', 'Queensway', 'Dundas', 'Cooksville', 'Fairview',
  'Burnhamthorpe', 'Robert Speck', 'Mississauga City Centre', 'Eglinton', 'Bristol', 'Matheson',
  'Britannia', 'Courtneypark', 'Derry', 'Ray Lawson', 'County Court', 'Brampton Gateway',
]

// The street that crosses Hurontario just north of each station.
export const crossStreets = [
  'Park St', 'Mineola Rd', 'North Service Rd', 'Queensway', 'Dundas St', 'Hillcrest Ave', 'Fairview Rd',
  'Burnhamthorpe Rd', 'Robert Speck Pkwy', 'City Centre Dr', 'Eglinton Ave', 'Bristol Rd', 'Matheson Blvd',
  'Britannia Rd', 'Courtneypark Dr', 'Derry Rd', 'Ray Lawson Blvd', 'County Court Blvd', 'Steeles Ave',
]

// Transit routes that cross the line, for the map. `at` is the index in `stations`.
export const crossings = [
  { at: 0, route: 'go' }, // Lakeshore West
  { at: 4, route: 'dundas' },
  { at: 5, route: 'go' }, // Milton
  { at: 9, route: 'transitway' },
  { at: 18, route: 'zum' },
]

// Stops with a section on the page. `at` is the index in `stations`.
export const stops = [
  { id: 'event', name: 'Event', at: 0 },
  { id: 'about', name: 'About', at: 5 },
  { id: 'history', name: 'History', at: 9 },
  { id: 'faq', name: 'FAQ', at: 14 },
  { id: 'sponsors', name: 'Sponsors', at: 18 },
  // A bus covers the last stretch, from Brampton Gateway to The Woodlands.
  { id: 'join', name: 'Join', at: 21 },
]

export const LAST_STATION = stations.length - 1
export const MAP_END = stops.at(-1).at
// Ride position at which the bus trip starts
export const TRANSFER = stops.length - 2

// The bus trip, in seconds. Boarding and getting off are at walking pace.
const trip = { approach: 2.6, on: 7.1, drive: 18, off: 2.7, reveal: 2.8 }
export const TRIP_SECONDS = Object.values(trip).reduce((a, b) => a + b)

// How far through each part of the trip the rider is (0 to 1), from the share of the whole trip
export function tripAt(f) {
  let left = f * TRIP_SECONDS
  return Object.fromEntries(Object.entries(trip).map(([part, seconds]) => {
    const share = Math.min(Math.max(left / seconds, 0), 1)
    left -= seconds
    return [part, share]
  }))
}

// Ride position (0 to 5) to map position (0 to 21).
export function stationAt(p) {
  const i = Math.min(Math.floor(p), stops.length - 2)
  // The bus only leaves once the rider is aboard.
  const f = i === TRANSFER ? tripAt(p - i).drive : p - i
  return stops[i].at + (stops[i + 1].at - stops[i].at) * f
}
