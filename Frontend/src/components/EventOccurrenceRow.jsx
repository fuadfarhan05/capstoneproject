import { Box, Button, Flex, HStack, Link, Text } from '@chakra-ui/react'
import { CalendarDays, Ticket } from 'lucide-react'
import SaveButton from './SaveButton'
import {
  formatEventDate,
  formatEventTime,
  formatPricing,
} from '../utils/eventDisplay'

// Renders one real event occurrence with its own save, plan, and ticket actions.
const EventOccurrenceRow = ({ event, onRequireAuth, onAddToPlan }) => (
  <Flex
    direction={{ base: 'column', md: 'row' }}
    align={{ base: 'stretch', md: 'center' }}
    justify='space-between'
    gap={3}
    py={3}
    borderTopWidth='1px'
  >
    <Box minW={0}>
      <Text fontSize='xs' fontWeight='semibold' color='fg.muted'>
        {formatEventDate(event.date)}
        {event.time && ` · ${formatEventTime(event.time)}`}
      </Text>
      <Text fontWeight='semibold' lineClamp={2}>
        {event.title}
      </Text>
      <Text fontSize='sm' color='fg.muted'>
        {formatPricing(event)}
      </Text>
    </Box>

    <HStack gap={2} flexShrink={0} wrap='wrap'>
      <SaveButton event={event} onRequireAuth={onRequireAuth} />
      <Button
        size='sm'
        variant='outline'
        onClick={(clickEvent) => {
          clickEvent.stopPropagation()
          onAddToPlan(event)
        }}
      >
        <CalendarDays size={15} />
        Add to plan
      </Button>
      {event.ticket_link && (
        <Link
          href={event.ticket_link}
          target='_blank'
          rel='noopener noreferrer'
          onClick={(clickEvent) => clickEvent.stopPropagation()}
        >
          <Button size='sm' colorPalette='blue'>
            <Ticket size={15} />
            Tickets
          </Button>
        </Link>
      )}
    </HStack>
  </Flex>
)

export default EventOccurrenceRow
