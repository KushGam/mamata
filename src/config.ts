/**
 * ✏️  EVENT DETAILS — edit this file to change the date on the RSVP page.
 *
 * Times are local to the event (Eastern Time in Centreville, VA).
 */
export interface EventConfig {
  /** Event title used for "Add to calendar" and sharing. */
  title: string;
  /** Start, as 'YYYY-MM-DDTHH:mm'. */
  start: string;
  /** Optional end, same format. Defaults to 4 hours after the start (used for the calendar entry). */
  end: string;
  address: string;
  mapsUrl: string;
}

export const EVENT: EventConfig = {
  title: 'Paudel Family Celebration',
  start: '2026-12-19T17:00',
  end: '',
  address: '5501 Sully Park Dr, Centreville, VA 20120',
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=5501+Sully+Park+Dr+Centreville+VA+20120',
};
