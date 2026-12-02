import { useId, useState } from 'react'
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
  Portal,
  Text,
} from '@chakra-ui/react'
import { ChevronDown, ChevronUp, MapPin } from 'lucide-react'
import EventCard from './EventCard'
import EventOccurrenceRow from './EventOccurrenceRow'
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

// Renders a recurring event group while retaining occurrence-level actions.
const EventGroupCard = ({ group, view, onRequireAuth }) => {
  const occurrences = group.occurrences ?? []
  const representative = occurrences[0]
  const isSeries =
    group.occurrence_count > 1 ||
    occurrences.length > 1 ||
    group.has_more_occurrences

  const [expanded, setExpanded] = useState(false)
  const [selectedOccurrence, setSelectedOccurrence] = useState(null)
  const [selectedPlanId, setSelectedPlanId] = useState(null)
  const detailsId = useId()
  const navigate = useNavigate()
  const { plans, addActivityToPlan } = usePlans()

  if (!representative) return null
  if (!isSeries) {
    return (
      <EventCard
        event={representative}
        view={view}
        onRequireAuth={onRequireAuth}
      />
    )
  }

  const coverEvent = {
    ...representative,
    photos: group.photos?.length ? group.photos : representative.photos,
  }

  // Opens the plan picker for the exact occurrence selected by the user.
  const openPlanDialog = (occurrence) => {
    setSelectedOccurrence(occurrence)
    setSelectedPlanId(null)
  }

  // Closes the plan picker and clears its occurrence-specific state.
  const closePlanDialog = () => {
    setSelectedOccurrence(null)
    setSelectedPlanId(null)
  }

  // Adds only the selected event occurrence to the chosen trip plan.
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

      <Button
        mt='auto'
        pt={3}
        variant='outline'
        onClick={() => setExpanded((current) => !current)}
        aria-expanded={expanded}
        aria-controls={detailsId}
      >
        {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        {expanded
          ? 'Hide event options'
          : `View ${group.occurrence_count} event options`}
      </Button>

      {expanded && (
        <Box id={detailsId} mt={2}>
          {occurrences.map((occurrence) => (
            <EventOccurrenceRow
              key={`${occurrence.source}:${occurrence.id}`}
              event={occurrence}
              view={view}
              onRequireAuth={onRequireAuth}
              onAddToPlan={openPlanDialog}
            />
          ))}
          {group.has_more_occurrences && (
            <Text pt={3} fontSize='sm' color='fg.muted'>
              More dates may be available through the ticket provider.
            </Text>
          )}
        </Box>
      )}
    </Flex>
  )

  return (
    <>
      <Flex
        {...cardStyles}
        direction={view === 'list' ? { base: 'column', sm: 'row' } : 'column'}
        w='100%'
        alignSelf='start'
      >
        {cover}
        {content}
      </Flex>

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
