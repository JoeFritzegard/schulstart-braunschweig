import type { APIRoute, GetStaticPaths } from 'astro';
import { schoolList, seasonEvents, type SchoolEvent } from '../lib/data';
import { byDate, confirmed, toIcs, upcoming } from '../lib/calendar';

export const getStaticPaths: GetStaticPaths = () => [
  { params: { calendar: 'alle-termine' }, props: { events: seasonEvents.filter(event => confirmed(event) && upcoming(event)).sort(byDate) } },
  ...seasonEvents.map(event => ({ params: { calendar: event.id }, props: { events: [event] } })),
];
export const GET: APIRoute<{ events: SchoolEvent[] }> = ({ props }) =>
  new Response(toIcs(props.events, new Map(schoolList.map(school => [school.id, school.name]))), {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8' },
  });
