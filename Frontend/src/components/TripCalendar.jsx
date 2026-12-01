import { Box } from '@chakra-ui/react'

import FullCalendar from '@fullcalendar/react'
import dayGridPlugin from '@fullcalendar/daygrid'
import timeGridPlugin from '@fullcalendar/timegrid'
import interactionPlugin from '@fullcalendar/interaction'

const TripCalendar = ({ plannedTrips = [] }) => {
  const formatDate = (date) => {
    if (typeof date === 'string') {
      return date.slice(0, 10)
    }

    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')

    return `${year}-${month}-${day}`
  }

  const handleDayMount = (info) => {
    const currentDate = formatDate(info.date)

    const hasTrip = plannedTrips.some((trip) => {
      const startDate = formatDate(trip.travelDate)
      const endDate = formatDate(trip.returnDate)

      return currentDate >= startDate && currentDate <= endDate
    })

    if (hasTrip) {
      info.el.style.backgroundColor = '#EDE9FE'
    }
  }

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
        events={[]}
        dayCellDidMount={handleDayMount}
        height='auto'
        selectable={true}
        editable={true}
      />
    </Box>
  )
}

export default TripCalendar
