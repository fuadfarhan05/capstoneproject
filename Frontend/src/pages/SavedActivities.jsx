import { useState } from 'react'
import {
  VStack,
  Box,
  Heading,
  Text,
  HStack,
  Button,
  ButtonGroup,
  Center,
  Spinner,
} from '@chakra-ui/react'

import { Users } from 'lucide-react'
import AuthModal from '../components/AuthModal'
import { useAuth } from '../AuthContext'
import { useSavedEvents } from '../SavedEventsContext'
import Filter from '../components/Filter'
import EventCard from '../components/EventCard'
import { getEventKey } from '../utils/eventIdentity'

const cityAliases = {
  'new-york-city': ['new york city', 'new york', 'nyc'],
  chicago: ['chicago', 'chicago, il', 'chicago, illinois'],
  'san-francisco': [
    'san francisco',
    'san francisco, ca',
    'san francisco, california',
    'sf',
  ],
}

const SavedActivities = () => {
  const { user, loading: authLoading } = useAuth()
  const { savedEvents } = useSavedEvents()

  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState('login')

  const [city, setCity] = useState('')
  const [distance, setDistance] = useState('')
  const [price, setPrice] = useState('')
  const [sort, setSort] = useState('')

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

        <Heading size='2xl'>Log in to view saved activities</Heading>

        <Text color='fg.muted' maxW='md'>
          View your saved activities, keep track of places you love, and plan
          your next adventure.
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

  // Filter saved activities.
  const filteredActivities = [...savedEvents]
    .filter((activity) => {
      if (!city) return true

      const eventCity = (activity.city ?? '').trim().toLowerCase()
      const acceptedCities = cityAliases[city] ?? []

      return acceptedCities.includes(eventCity)
    })
    .filter(
      (activity) =>
        !distance ||
        (activity.distance != null &&
          Number(activity.distance) <= Number(distance))
    )
    .filter(
      (activity) =>
        !price ||
        (activity.price != null && Number(activity.price) <= Number(price))
    )
    .sort((a, b) => {
      if (sort === 'price-asc') {
        return (a.price ?? Infinity) - (b.price ?? Infinity)
      }

      if (sort === 'price-desc') {
        return (b.price ?? -Infinity) - (a.price ?? -Infinity)
      }

      if (sort === 'distance') {
        return (a.distance ?? Infinity) - (b.distance ?? Infinity)
      }

      if (sort === 'rating') {
        return (b.rating ?? 0) - (a.rating ?? 0)
      }

      return 0
    })

  return (
    <VStack align='stretch' gap={8} w='100%'>
      <Box>
        <Heading size={{ base: 'xl', md: '2xl' }}>Saved Activities</Heading>

        <Text color='gray.500'>Let's find something to do today</Text>
      </Box>

      <HStack gap={3} wrap='wrap'>
        <Text>Filters:</Text>

        <Filter filter='city' onChange={setCity} />
        <Filter filter='distance' onChange={setDistance} />
        <Filter filter='price' onChange={setPrice} />
        <Filter filter='sort' onChange={setSort} />
      </HStack>

      {filteredActivities.length > 0 ? (
        <Box
          display='grid'
          gridTemplateColumns='repeat(auto-fill, minmax(min(100%, 280px), 1fr))'
          gap={6}
        >
          {filteredActivities.map((event) => (
            <EventCard key={getEventKey(event)} event={event} view='gallery' />
          ))}
        </Box>
      ) : (
        <Box py={8} textAlign='center'>
          <Text color='gray.500'>
            {savedEvents.length === 0
              ? "You haven't saved any activities yet."
              : 'No saved activities match your selected filters.'}
          </Text>
        </Box>
      )}
    </VStack>
  )
}

export default SavedActivities
