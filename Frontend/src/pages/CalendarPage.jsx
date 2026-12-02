import { useContext, useState } from 'react'
import PlansContext from '../context/PlansContext'
import { useAuth } from '../AuthContext'
import { TripCalendar } from '../components/index'
import AuthModal from '../components/AuthModal'

import {
  Box,
  VStack,
  Heading,
  Text,
  Button,
  ButtonGroup,
  Center,
  Spinner,
} from '@chakra-ui/react'

import { Users } from 'lucide-react'

const CalendarPage = () => {
  const { user, loading: authLoading } = useAuth()
  const { plans, loading: plansLoading } = useContext(PlansContext)

  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState('login')

  // Wait for Firebase to check the user's login status.
  if (authLoading) {
    return (
      <Center pt='25vh'>
        <Spinner size='lg' />
      </Center>
    )
  }

  // Display login message if the user is not logged in.
  if (!user) {
    return (
      <VStack gap={4} pt={{ base: '10vh', md: '15vh' }} textAlign='center'>
        <Center boxSize={20} borderRadius='full' bg='bg.muted'>
          <Users size={36} />
        </Center>

        <Heading size='2xl'>Log in to view your calendar</Heading>

        <Text color='fg.muted' maxW='md'>
          View your planned trips, keep track of activities, and organize your
          upcoming adventures.
        </Text>

        <ButtonGroup mt={2}>
          <Button
            bg='#2879CF'
            color='white'
            boxShadow='0 8px 20px rgba(40,121,207,0.25)'
            _hover={{
              bg: '#1E65B0',
              transform: 'translateY(-2px)',
              boxShadow: '0 10px 24px rgba(40,121,207,0.32)',
            }}
            onClick={() => {
              setAuthMode('login')
              setAuthOpen(true)
            }}
          >
            Log in
          </Button>

          <Button
            bg='white'
            color='black'
            boxShadow='0 8px 20px rgba(40,121,207,0.25)'
            _hover={{
              bg: 'gray.100',
              transform: 'translateY(-2px)',
              boxShadow: '0 10px 24px rgba(40,121,207,0.32)',
            }}
            onClick={() => {
              setAuthMode('signup')
              setAuthOpen(true)
            }}
          >
            Sign up
          </Button>
        </ButtonGroup>

        <AuthModal
          open={authOpen}
          mode={authMode}
          onModeChange={setAuthMode}
          onClose={() => setAuthOpen(false)}
        />
      </VStack>
    )
  }

  // Wait for the user's trips to load.
  if (plansLoading) {
    return (
      <Center pt='25vh'>
        <Spinner size='lg' />
      </Center>
    )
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
