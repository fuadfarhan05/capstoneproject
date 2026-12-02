import { useEffect, useMemo, useState } from 'react'
import {
  Box,
  Flex,
  HStack,
  Heading,
  Text,
  Button,
  VStack,
  Skeleton,
  SkeletonText,
} from '@chakra-ui/react'
import { motion, AnimatePresence } from 'motion/react'
import {
  ChevronLeft,
  ChevronRight,
  LayoutList,
  LayoutGrid,
  SearchX,
  CloudOff,
} from 'lucide-react'
import EventGroupCard from './EventGroupCard'
import { fetchEventGroups } from '../api/events'
import { getMinPrice } from '../utils/eventDisplay'
import { cityOptions } from '../data/filterOptions'

const PAGE_SIZE = 20

// Events with no known price go last for current-page price sorting.
const byNumber = (getValue, direction) => (a, b) => {
  const [x, y] = [getValue(a), getValue(b)]
  if (x === null) return y === null ? 0 : 1
  if (y === null) return -1
  return direction * (x - y)
}

// Finds the lowest known occurrence price for current-page group sorting.
const getGroupMinPrice = (group) => {
  const knownPrices = (group.occurrences ?? [])
    .map(getMinPrice)
    .filter((price) => price !== null)
  return knownPrices.length > 0 ? Math.min(...knownPrices) : null
}

const sorters = {
  'price-asc': byNumber(getGroupMinPrice, 1),
  'price-desc': byNumber(getGroupMinPrice, -1),
}

const ViewToggle = ({ view, onChange }) => (
  <HStack gap={1} p={1} bg='white' borderRadius='full'>
    {[
      { value: 'list', label: 'List', Icon: LayoutList },
      { value: 'gallery', label: 'Gallery', Icon: LayoutGrid },
    ].map(({ value, label, Icon }) => (
      <Button
        key={value}
        size='sm'
        bg={view === value ? '#2879CF' : 'white'}
        color={view === value ? 'white' : 'gray.600'}
        variant='ghost'
        borderRadius='full'
        _hover={{
          bg: view === value ? '#2879CF' : 'gray.100',
        }}
        onClick={() => onChange(value)}
        aria-pressed={view === value}
      >
        <Icon size={16} />
        {label}
      </Button>
    ))}
  </HStack>
)

// Builds gallery or list layouts without stretching cards to row height.
const layoutStyle = (view) =>
  view === 'gallery'
    ? {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))',
        gap: '24px',
        alignItems: 'start',
      }
    : { display: 'flex', flexDirection: 'column', gap: '16px' }

// Placeholder cards shaped like the real ones while events load
const LoadingCards = ({ view }) => (
  <Box style={layoutStyle(view)} aria-busy='true' aria-label='Loading events'>
    {Array.from({ length: 6 }, (_, i) => (
      <Flex
        key={i}
        direction={view === 'list' ? { base: 'column', sm: 'row' } : 'column'}
        borderWidth='1px'
        borderRadius='2xl'
        overflow='hidden'
      >
        <Skeleton
          {...(view === 'list'
            ? { w: { base: '100%', sm: '280px' }, h: '170px' }
            : { aspectRatio: 16 / 10 })}
          borderRadius={0}
        />
        <VStack align='stretch' gap={3} p={5} flex='1'>
          <Skeleton h='3' w='35%' />
          <Skeleton h='5' w='85%' />
          <SkeletonText noOfLines={2} gap={2} />
        </VStack>
      </Flex>
    ))}
  </Box>
)

const Message = ({ icon: Icon, title, children }) => (
  <VStack py={16} gap={3} color='fg.muted' textAlign='center'>
    <Icon size={40} />
    <Heading size='md' color='fg'>
      {title}
    </Heading>
    {children}
  </VStack>
)

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
}
const item = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' } },
}

const EventResults = ({
  query,
  filters,
  view,
  onViewChange,
  onClearFilters,
  onRequireAuth,
}) => {  // Loads, filters, sorts, and paginates live events for the results page.
  const { city, category, sort } = filters
  const [pagination, setPagination] = useState({ filterKey: null, page: 0 })
  const [retryCount, setRetryCount] = useState(0)

  const filterKey = JSON.stringify([query, city, category, sort])
  const page = pagination.filterKey === filterKey ? pagination.page : 0
  const changePage = (getNextPage) =>  // Moves pages while keeping the current filter set attached.
    setPagination((current) => {
      const currentPage = current.filterKey === filterKey ? current.page : 0
      return { filterKey, page: getNextPage(currentPage) }
    })

  // Which request the current state belongs to. When the search or filters
  // change, the key changes and we're "loading" until the new result lands.
  const requestKey = JSON.stringify([filterKey, page, retryCount])
  const [result, setResult] = useState({
    key: null,
    groups: [],
    hasNext: false,
    warnings: [],
    error: null,
  })
  const loading = result.key !== requestKey

  useEffect(() => {
    const controller = new AbortController()
    fetchEventGroups(
      { city, category, query, sort, page, size: PAGE_SIZE },
      { signal: controller.signal }
    )
      .then(({ groups, hasNext, warnings }) =>
        setResult({
          key: requestKey,
          groups,
          hasNext,
          warnings,
          error: null,
        })
      )
      .catch((err) => {
        if (err.name === 'AbortError') return // a newer request replaced it
        console.error('Could not load events:', err)
        setResult({
          key: requestKey,
          groups: [],
          hasNext: false,
          warnings: [],
          error: err.message,
        })
      })
    return () => controller.abort()
  }, [city, category, query, sort, page, requestKey])

  const groups = useMemo(
    () =>
      sort && sorters[sort]
        ? [...result.groups].sort(sorters[sort])
        : result.groups,
    [result.groups, sort]
  )

  const cityLabel = cityOptions.find((o) => o.value === city)?.label ?? city
  const heading = query
    ? `Results for “${query}”`
    : cityLabel
    ? `Things to do in ${cityLabel}`
    : 'Popular activities'
  const hasFilters = Boolean(city || category || sort)
  const hasPreviousPage = page > 0
  const hasNextPage = result.hasNext

  let body
  if (loading) {
    body = <LoadingCards view={view} />
  } else if (result.error) {
    body = (
      <Message icon={CloudOff} title="Couldn't load activities">
        <Text maxW='md'>{result.error}</Text>
        <Button
          variant='outline'
          size='sm'
          onClick={() => setRetryCount((n) => n + 1)}
        >
          Try again
        </Button>
      </Message>
    )
  } else if (groups.length === 0) {
    body = (
      <Message
        icon={SearchX}
        title={
          hasFilters
            ? 'No activities match these filters'
            : 'No activities found'
        }
      >
        {hasFilters && (
          <Button variant='outline' size='sm' onClick={onClearFilters}>
            Clear filters
          </Button>
        )}
      </Message>
    )
  } else {
    body = (
      <AnimatePresence mode='wait'>
        <motion.div
          key={view + requestKey}
          variants={container}
          initial='hidden'
          animate='show'
          exit={{ opacity: 0, transition: { duration: 0.15 } }}
          style={layoutStyle(view)}
        >
          {groups.map((group) => (
            <motion.div
              key={group.group_id}
              variants={item}
              layout='position'
              style={{ alignSelf: 'start', width: '100%' }}
            >
              <EventGroupCard
                group={group}
                view={view}
                onRequireAuth={onRequireAuth}
              />
            </motion.div>
          ))}
        </motion.div>
      </AnimatePresence>
    )
  }

  return (
    <Box width='100%'>
      <Flex
        justify='space-between'
        align={{ base: 'flex-start', sm: 'flex-end' }}
        direction={{ base: 'column', sm: 'row' }}
        gap={3}
        mb={6}
      >
        <Box>
          <Heading size='2xl' letterSpacing='tight'>
            {heading}
          </Heading>
          <Text color='fg.muted' mt={1}>
            {loading
              ? 'Searching…'
              : result.error
              ? ' '
              : `${groups.length} ${
                  groups.length === 1 ? 'activity' : 'activities'
                } on page ${page + 1}`}
          </Text>
        </Box>
        <ViewToggle view={view} onChange={onViewChange} />
      </Flex>
      {!loading && !result.error && result.warnings.length > 0 && (
        <Box
          role='status'
          mb={5}
          px={4}
          py={3}
          borderWidth='1px'
          borderColor='orange.200'
          borderRadius='xl'
          bg='orange.50'
          color='orange.800'
        >
          {result.warnings.map((warning) => (
            <Text key={warning} fontSize='sm'>
              {warning}
            </Text>
          ))}
        </Box>
      )}
      {body}
      {!loading && !result.error && (groups.length > 0 || hasPreviousPage) && (
        <HStack justify='center' gap={3} mt={8}>
          <Button
            variant='outline'
            onClick={() => changePage((current) => Math.max(0, current - 1))}
            disabled={!hasPreviousPage}
          >
            <ChevronLeft size={16} />
            Previous
          </Button>
          <Text color='fg.muted' minW='80px' textAlign='center'>
            Page {page + 1}
          </Text>
          <Button
            variant='outline'
            onClick={() => changePage((current) => current + 1)}
            disabled={!hasNextPage}
          >
            Next
            <ChevronRight size={16} />
          </Button>
        </HStack>
      )}
    </Box>
  )
}

export default EventResults
