import { Box } from '@chakra-ui/react'

import FullCalendar from '@fullcalendar/react'
import dayGridPlugin from '@fullcalendar/daygrid'
import timeGridPlugin from '@fullcalendar/timegrid'
import interactionPlugin from '@fullcalendar/interaction'

// Converts a date into YYYY-MM-DD format.
const formatDate = (date) => {
  if (!date) return null

  // Firestore Timestamp
  if (typeof date.toDate === 'function') {
    date = date.toDate()
  }

  // Date object
  if (date instanceof Date) {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')

    return `${year}-${month}-${day}`
  }

  // Date string
  if (typeof date === 'string') {
    return date.slice(0, 10)
  }

  return null
}

// Adds one day because FullCalendar's event end date is exclusive.
const addOneDay = (dateString) => {
  const [year, month, day] = dateString.split('-').map(Number)

  const date = new Date(Date.UTC(year, month - 1, day + 1))

  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, '0'),
    String(date.getUTCDate()).padStart(2, '0'),
  ].join('-')
}

const TripCalendar = ({ plannedTrips = [] }) => {
  // Convert planned trips into FullCalendar events.
  const tripEvents = plannedTrips
    .map((trip) => {
      const startDate = formatDate(trip.travelDate)
      const returnDate = formatDate(trip.returnDate)

      // Skip trips without valid dates.
      if (!startDate || !returnDate) return null

      return {
        id: String(trip.id),
        title: trip.name || 'My Trip',
        start: startDate,
        end: addOneDay(returnDate),
        allDay: true,
        backgroundColor: '#EDE9FE',
        borderColor: '#C4B5FD',
        textColor: '#5B21B6',
      }
    })
    .filter(Boolean)

  return (
    <Box mx='auto' w='100%' bg='white' p={6} borderRadius='xl'>
      <FullCalendar
        plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
        initialView='dayGridMonth'
        headerToolbar={{
          left: 'prev,next today',
          center: 'title',
          right: 'dayGridMonth,timeGridWeek,timeGridDay',
        }}
        allDayText='All day'
        events={tripEvents}
        height='auto'
        selectable={true}
        editable={true}
      />
    </Box>
  )
}

export default TripCalendar
