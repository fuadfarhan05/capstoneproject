// Filter dropdown options shared by the home page and the search page.
// Values are sent straight to GET /api/events, so they must be names
// Ticketmaster understands (city names, classification/segment names).

export const cityOptions = [
  { label: 'New York City', value: 'New York' },
  { label: 'Chicago', value: 'Chicago' },
  { label: 'San Francisco', value: 'San Francisco' },
  { label: 'Los Angeles', value: 'Los Angeles' },
]

export const categoryOptions = [
  { label: 'Music', value: 'Music' },
  { label: 'Sports', value: 'Sports' },
  { label: 'Arts & Theatre', value: 'Arts & Theatre' },
  { label: 'Film', value: 'Film' },
  { label: 'Miscellaneous', value: 'Miscellaneous' },
]

// Date sorting is global through the API; price sorting applies to one page.
export const sortOptions = [
  { label: 'Date: soonest', value: 'date' },
  { label: 'Price: low to high (this page)', value: 'price-asc' },
  { label: 'Price: high to low (this page)', value: 'price-desc' },
]

export const emptyFilters = { city: '', category: '', sort: '' }
