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

// Stops with a section on the page. `at` is the index in `stations`.
export const stops = [
  { id: 'event', name: 'Event', at: 0 },
  { id: 'about', name: 'About', at: 5 },
  { id: 'history', name: 'History', at: 9 },
  { id: 'faq', name: 'FAQ', at: 14 },
  { id: 'sponsors', name: 'Sponsors', at: 16 },
  { id: 'join', name: 'Join', at: 18 },
]

// Ride position (0 to 5) to station position (0 to 18).
export function stationAt(p) {
  const i = Math.min(Math.floor(p), stops.length - 2)
  return stops[i].at + (stops[i + 1].at - stops[i].at) * (p - i)
}
