import { useContext } from 'react'
import PlansContext from '../context/PlansContext'
import { TripCalendar } from '../components/index'
import { Box, VStack, Heading, Text } from '@chakra-ui/react'

const CalendarPage = () => {
  const { plans, loading } = useContext(PlansContext)

  if (loading) {
    return <div>Loading calendar...</div>
  }

  return (
    <VStack align='stretch' gap={8} w='100%'>
      <Box>
        <Heading size={{ base: 'xl', md: '2xl' }}>My Calendar</Heading>

        <Text color='gray.500'>Plan your activities and upcoming trips</Text>
      </Box>

      <TripCalendar plannedTrips={plans} />
    </VStack>
  )
}

export default CalendarPage
