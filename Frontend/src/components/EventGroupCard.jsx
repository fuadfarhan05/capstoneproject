import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Badge,
  Box,
  Button,
  CloseButton,
  Dialog,
  Flex,
  Heading,
  HStack,
  Link,
  Portal,
  Text,
} from '@chakra-ui/react'
import { CalendarDays, MapPin, Ticket } from 'lucide-react'
import SaveButton from './SaveButton'
import usePlans from '../context/usePlans'
import {
  formatCategory,
  formatEventDate,
  formatEventTime,
  getCoverBackground,
} from '../utils/eventDisplay'

const cardStyles = {
  borderRadius: '2xl',
  borderWidth: '1px',
  bg: 'bg',
  overflow: 'hidden',
  transition: 'transform 0.2s ease, box-shadow 0.2s ease',
  _hover: { transform: 'translateY(-4px)', shadow: 'lg' },
}

// Displays a grouped event with save, trip, and ticket actions.
const EventGroupCard = ({ group, view, onRequireAuth }) => {
  const occurrences = group.occurrences ?? []
  const representative = occurrences[0]

  const [selectedOccurrence, setSelectedOccurrence] = useState(null)
  const [selectedPlanId, setSelectedPlanId] = useState(null)

  const navigate = useNavigate()
  const { plans, addActivityToPlan } = usePlans()

  if (!representative) return null

  const coverEvent = {
    ...representative,
    photos: group.photos?.length ? group.photos : representative.photos,
  }

  // Opens the trip picker for the representative event.
  const openPlanDialog = () => {
    setSelectedOccurrence(representative)
    setSelectedPlanId(null)
  }

  // Closes the trip picker.
  const closePlanDialog = () => {
    setSelectedOccurrence(null)
    setSelectedPlanId(null)
  }

  // Adds the selected event to the chosen trip.
  const handleAddToPlan = () => {
    if (!selectedOccurrence || !selectedPlanId) return

    addActivityToPlan(selectedPlanId, selectedOccurrence)
    closePlanDialog()
  }

  const cover = (
    <Box
      position='relative'
      flexShrink={0}
      bg='bg.muted'
      style={{ background: getCoverBackground(coverEvent) }}
      {...(view === 'list'
        ? {
            w: { base: '100%', sm: '220px', md: '280px' },
            minH: { base: '180px', sm: '100%' },
          }
        : { aspectRatio: 16 / 10 })}
    >
      <Badge
        position='absolute'
        top={3}
        left={3}
        borderRadius='full'
        px={3}
        py={1}
        bg='whiteAlpha.900'
        color='gray.900'
        fontWeight='semibold'
        fontSize='xs'
      >
        {formatCategory(group.category)}
      </Badge>

      {/* Save event button in the top-right corner */}
      <SaveButton
        event={representative}
        onRequireAuth={onRequireAuth}
        position='absolute'
        top={2.5}
        right={2.5}
      />
    </Box>
  )

  const content = (
    <Flex direction='column' gap={2} p={5} flex='1' minW={0}>
      <Text
        fontSize='xs'
        fontWeight='semibold'
        letterSpacing='wider'
        textTransform='uppercase'
        color='fg.muted'
      >
        Next: {formatEventDate(representative.date)}
        {representative.time && ` · ${formatEventTime(representative.time)}`}
      </Text>

      <Heading size={view === 'list' ? 'xl' : 'lg'} lineClamp={2}>
        {group.group_title}
      </Heading>

      <HStack gap={1.5} color='fg.muted' fontSize='sm'>
        <MapPin size={14} />
        <Text truncate>
          {[group.venue, group.city].filter(Boolean).join(' · ')}
        </Text>
      </HStack>

      <Text fontSize='sm' color='fg.muted' lineClamp={2}>
        {representative.title}
      </Text>

      {/* Add to Trip and Find Tickets replace View Event Options */}
      <HStack mt='auto' pt={3} gap={2} wrap='nowrap'>
        <Button
          size='sm'
          px={3}
          py={1.5}
          fontSize='sm'
          variant='outline'
          onClick={openPlanDialog}
        >
          <CalendarDays size={16} />
          Add to Trip
        </Button>

        {representative.ticket_link && (
          <Link
            href={representative.ticket_link}
            target='_blank'
            rel='noopener noreferrer'
            onClick={(event) => event.stopPropagation()}
            _hover={{ textDecoration: 'none' }}
          >
            <Button size='sm' px={3} py={1.5} fontSize='sm' colorPalette='blue'>
              <Ticket size={16} />
              Find Tickets
            </Button>
          </Link>
        )}
      </HStack>
    </Flex>
  )

  return (
    <>
      <Flex
        {...cardStyles}
        direction={view === 'list' ? { base: 'column', sm: 'row' } : 'column'}
        h={view === 'gallery' ? '100%' : undefined}
      >
        {cover}
        {content}
      </Flex>

      {/* Add to planned trip dialog */}
      <Dialog.Root
        open={Boolean(selectedOccurrence)}
        onOpenChange={(details) => {
          if (!details.open) closePlanDialog()
        }}
        placement='center'
      >
        <Portal>
          <Dialog.Backdrop />
          <Dialog.Positioner>
            <Dialog.Content borderRadius='2xl' mx={4} maxW='450px'>
              <Dialog.Header>
                <Dialog.Title>Add event to planned trip</Dialog.Title>
              </Dialog.Header>

              <Dialog.Body>
                <Text fontSize='sm' color='fg.muted' mb={4}>
                  {selectedOccurrence?.title}
                </Text>

                {plans.length > 0 ? (
                  <Flex direction='column' gap={3}>
                    {plans.map((plan) => (
                      <Button
                        key={plan.id}
                        variant={
                          selectedPlanId === plan.id ? 'solid' : 'outline'
                        }
                        justifyContent='flex-start'
                        onClick={() => setSelectedPlanId(plan.id)}
                      >
                        {plan.name} · {plan.destination}
                      </Button>
                    ))}
                  </Flex>
                ) : (
                  <Text color='fg.muted'>
                    Create a trip before adding this event.
                  </Text>
                )}
              </Dialog.Body>

              <Dialog.Footer>
                <Button variant='outline' onClick={closePlanDialog}>
                  Cancel
                </Button>

                {plans.length > 0 ? (
                  <Button
                    colorPalette='blue'
                    disabled={!selectedPlanId}
                    onClick={handleAddToPlan}
                  >
                    Add event
                  </Button>
                ) : (
                  <Button
                    colorPalette='blue'
                    onClick={() => {
                      closePlanDialog()
                      navigate('/plans')
                    }}
                  >
                    Create a trip
                  </Button>
                )}
              </Dialog.Footer>

              <Dialog.CloseTrigger asChild>
                <CloseButton size='sm' />
              </Dialog.CloseTrigger>
            </Dialog.Content>
          </Dialog.Positioner>
        </Portal>
      </Dialog.Root>
    </>
  )
}

export default EventGroupCard
