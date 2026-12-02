import { useState } from 'react'
import {
  Box,
  Badge,
  Button,
  Dialog,
  Flex,
  Heading,
  Link,
  Portal,
  Text,
  CloseButton,
} from '@chakra-ui/react'

import FullCalendar from '@fullcalendar/react'
import dayGridPlugin from '@fullcalendar/daygrid'
import timeGridPlugin from '@fullcalendar/timegrid'
import interactionPlugin from '@fullcalendar/interaction'

import usePlans from '../context/usePlans'

// Converts a date into YYYY-MM-DD format.
const formatDate = (date) => {
  if (!date) return null

  if (typeof date.toDate === 'function') {
    date = date.toDate()
  }

  if (date instanceof Date) {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')

    return `${year}-${month}-${day}`
  }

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

// Gets the activity cover image.
const getActivityImage = (activity) => {
  const photos = activity.photos ?? []

  return (
    photos.find((url) => url.includes('RETINA_LANDSCAPE_16_9')) ??
    photos.find((url) => url.includes('16_9')) ??
    photos[0] ??
    null
  )
}

const formatDisplayDate = (date) => {
  const formattedDate = formatDate(date)
  if (!formattedDate) return ''

  const [year, month, day] = formattedDate.split('-').map(Number)

  return new Date(year, month - 1, day).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

const formatDisplayTime = (time) => {
  const match = /^(\d{2}):(\d{2})/.exec(time ?? '')
  if (!match) return ''

  const hours = Number(match[1])
  const period = hours >= 12 ? 'PM' : 'AM'
  const displayHour = hours % 12 || 12

  return `${displayHour}:${match[2]} ${period}`
}

const formatActivityPrice = (activity) => {
  if (typeof activity.price === 'number') {
    return activity.price === 0 ? 'Free' : `$${activity.price.toFixed(2)}`
  }

  const pricing = (activity.pricing ?? '').trim()

  if (!pricing || pricing.toLowerCase() === 'unknown') {
    return 'Price TBA'
  }

  if (pricing.toLowerCase() === 'free') return 'Free'
  if (pricing.toLowerCase() === 'paid') return 'Paid'

  return pricing
}

// Removes the Sphere pricing and safety disclaimer from descriptions.
const getActivityDescription = (activity) => {
  const description = activity.description ?? ''

  const disclaimerIndex = description
    .toLowerCase()
    .indexOf('please note: pricing is all-in')

  return disclaimerIndex === -1
    ? description.trim()
    : description.slice(0, disclaimerIndex).trim()
}

const TripCalendar = ({ plannedTrips = [] }) => {
  const { updatePlan } = usePlans()

  const [selectedActivity, setSelectedActivity] = useState(null)
  const [removing, setRemoving] = useState(false)
  const [removeError, setRemoveError] = useState('')

  // Convert planned trips into FullCalendar events.
  const tripEvents = plannedTrips
    .map((trip) => {
      const startDate = formatDate(trip.travelDate)
      const returnDate = formatDate(trip.returnDate)

      if (!startDate || !returnDate) return null

      return {
        id: `trip-${trip.id}`,
        title: trip.name || 'My Trip',
        start: startDate,
        end: addOneDay(returnDate),
        allDay: true,
        backgroundColor: '#2879CF',
        borderColor: '#1E65B0',
        textColor: '#FFFFFF',
      }
    })
    .filter(Boolean)

  // Convert saved activities into FullCalendar events.
  const activityEvents = plannedTrips.flatMap((trip) =>
    (trip.activities || [])
      .map((activity, index) => {
        const originalDate = formatDate(activity.date)
        const activityDate = originalDate || formatDate(activity.scheduledDate)

        if (!activityDate) return null

        const activityTime =
          originalDate &&
          typeof activity.time === 'string' &&
          /^\d{2}:\d{2}(:\d{2})?$/.test(activity.time)
            ? activity.time
            : null

        return {
          id: `activity-${trip.id}-${activity.id ?? index}`,
          title: activity.title || activity.name || 'Saved Activity',
          start: activityTime
            ? `${activityDate}T${activityTime}`
            : activityDate,
          allDay: !activityTime,
          backgroundColor: '#DBEAFE',
          borderColor: '#93C5FD',
          textColor: '#1E40AF',

          extendedProps: {
            activity,
            tripId: trip.id,
            activityKey: activity.id ?? index,
            tripName: trip.name,
          },
        }
      })
      .filter(Boolean)
  )

  const calendarEvents = [...tripEvents, ...activityEvents]

  // Open the activity popup when an activity is clicked.
  const handleEventClick = (info) => {
    const activity = info.event.extendedProps.activity

    if (!activity) return

    setRemoveError('')

    setSelectedActivity({
      ...activity,
      tripId: info.event.extendedProps.tripId,
      activityKey: info.event.extendedProps.activityKey,
      tripName: info.event.extendedProps.tripName,
    })
  }

  // Remove the selected activity from its trip.
  const handleRemoveActivity = async () => {
    if (!selectedActivity || removing) return

    const trip = plannedTrips.find(
      (plan) => String(plan.id) === String(selectedActivity.tripId)
    )

    if (!trip) {
      setRemoveError('Could not find this trip. Please refresh and try again.')
      return
    }

    const updatedActivities = (trip.activities || []).filter(
      (activity, index) =>
        String(activity.id ?? index) !== String(selectedActivity.activityKey)
    )

    setRemoving(true)
    setRemoveError('')

    try {
      await updatePlan({
        ...trip,
        activities: updatedActivities,
      })

      setSelectedActivity(null)
    } catch (error) {
      console.error('Could not remove activity:', error)
      setRemoveError('Could not remove this activity. Please try again.')
    } finally {
      setRemoving(false)
    }
  }

  const activityImage = selectedActivity
    ? getActivityImage(selectedActivity)
    : null

  const activityDescription = selectedActivity
    ? getActivityDescription(selectedActivity)
    : ''

  return (
    <>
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
          events={calendarEvents}
          eventClick={handleEventClick}
          height='auto'
          selectable={true}
          editable={true}
        />
      </Box>

      {/* Activity details popup */}
      <Dialog.Root
        open={Boolean(selectedActivity)}
        onOpenChange={(details) => {
          if (!details.open && !removing) {
            setSelectedActivity(null)
            setRemoveError('')
          }
        }}
        size='md'
        placement='center'
      >
        <Portal>
          <Dialog.Backdrop />

          <Dialog.Positioner>
            <Dialog.Content
              w='90vw'
              maxW='462px'
              maxH='calc(100dvh - 32px)'
              mx={4}
              borderRadius='2xl'
              overflow='hidden'
              display='flex'
              flexDirection='column'
            >
              {selectedActivity && (
                <>
                  {/* Activity cover image */}
                  <Box
                    h='160px'
                    minH='160px'
                    flexShrink={0}
                    w='100%'
                    position='relative'
                    background={
                      activityImage
                        ? `center / cover no-repeat url("${activityImage}")`
                        : selectedActivity.gradient ||
                          'linear-gradient(135deg, #6366f1 0%, #0ea5e9 100%)'
                    }
                  >
                    {selectedActivity.category && (
                      <Badge
                        position='absolute'
                        top={3}
                        left={3}
                        bg='white'
                        color='gray.800'
                        px={3}
                        py={1}
                        borderRadius='full'
                      >
                        {selectedActivity.category.replace(
                          /\b\w/g,
                          (character) => character.toUpperCase()
                        )}
                      </Badge>
                    )}

                    <Dialog.CloseTrigger
                      position='absolute'
                      top={2}
                      right={2}
                      asChild
                    >
                      <CloseButton bg='white' borderRadius='full' size='md' />
                    </Dialog.CloseTrigger>
                  </Box>

                  <Dialog.Body p={4} flex='1' minH='0' overflow='visible'>
                    {/* Date and time */}
                    {(selectedActivity.date ||
                      selectedActivity.scheduledDate ||
                      selectedActivity.time) && (
                      <Text
                        color='blue.600'
                        fontSize='xs'
                        fontWeight='semibold'
                        mb={2}
                      >
                        {formatDisplayDate(
                          selectedActivity.date ||
                            selectedActivity.scheduledDate
                        )}
                        {selectedActivity.time &&
                          ` · ${formatDisplayTime(selectedActivity.time)}`}
                      </Text>
                    )}

                    {/* Activity title */}
                    <Heading size='lg' mb={2}>
                      {selectedActivity.title ||
                        selectedActivity.name ||
                        'Saved Activity'}
                    </Heading>

                    {/* Location */}
                    {(selectedActivity.venue ||
                      selectedActivity.neighborhood ||
                      selectedActivity.city ||
                      selectedActivity.address) && (
                      <Box mb={3}>
                        {selectedActivity.venue && (
                          <Text fontWeight='semibold' fontSize='sm'>
                            {selectedActivity.venue}
                          </Text>
                        )}

                        {(selectedActivity.neighborhood ||
                          selectedActivity.city) && (
                          <Text color='gray.500' fontSize='xs'>
                            {[
                              selectedActivity.neighborhood,
                              selectedActivity.city,
                            ]
                              .filter(Boolean)
                              .join(', ')}
                          </Text>
                        )}

                        {selectedActivity.address && (
                          <Text color='gray.500' fontSize='xs'>
                            {selectedActivity.address}
                          </Text>
                        )}
                      </Box>
                    )}

                    {/* Description */}
                    {activityDescription && (
                      <Text
                        color='gray.600'
                        fontSize='sm'
                        mb={4}
                        lineHeight='1.6'
                      >
                        {activityDescription}
                      </Text>
                    )}

                    {/* Price and tickets */}
                    <Flex
                      justify='space-between'
                      align='center'
                      wrap='wrap'
                      gap={2}
                    >
                      <Text fontWeight='semibold' fontSize='sm'>
                        {formatActivityPrice(selectedActivity)}
                      </Text>

                      {selectedActivity.ticket_link && (
                        <Button
                          asChild
                          size='sm'
                          bg='#2879CF'
                          color='white'
                          _hover={{ bg: '#1E65B0' }}
                        >
                          <Link
                            href={selectedActivity.ticket_link}
                            target='_blank'
                            rel='noopener noreferrer'
                          >
                            Get tickets
                          </Link>
                        </Button>
                      )}
                    </Flex>

                    {selectedActivity.tripName && (
                      <Text color='gray.500' fontSize='xs' mt={4}>
                        Part of your trip: {selectedActivity.tripName}
                      </Text>
                    )}

                    {/* Remove activity */}
                    <Box mt={4} pt={3} borderTopWidth='1px'>
                      {removeError && (
                        <Text color='red.500' fontSize='xs' mb={2}>
                          {removeError}
                        </Text>
                      )}

                      <Button
                        w='full'
                        size='sm'
                        colorPalette='red'
                        variant='outline'
                        loading={removing}
                        disabled={removing}
                        onClick={handleRemoveActivity}
                      >
                        Remove from trip
                      </Button>
                    </Box>
                  </Dialog.Body>
                </>
              )}
            </Dialog.Content>
          </Dialog.Positioner>
        </Portal>
      </Dialog.Root>
    </>
  )
}

export default TripCalendar
