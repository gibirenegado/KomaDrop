import { DayOfWeek, SeriesEntry } from '../types';

function shiftDay(base: number, offset: number): DayOfWeek {
  return (((base + offset) % 7) + 7) % 7 as DayOfWeek;
}

function pad2(num: number): string {
  return String(num).padStart(2, '0');
}

export function createStarterSeries(referenceDate: Date = new Date()): SeriesEntry[] {
  const today = referenceDate.getDay() as DayOfWeek;
  const nowMinutes = referenceDate.getHours() * 60 + referenceDate.getMinutes();

  // Make one title dropped shortly ago today, and one dropping later today
  const recentMinutes = Math.max(0, nowMinutes - 20);
  const recentTime = `${pad2(Math.floor(recentMinutes / 60))}:${pad2(recentMinutes % 60)}`;

  const upcomingMinutes = Math.min(23 * 60 + 45, nowMinutes + 195);
  const upcomingTime = `${pad2(Math.floor(upcomingMinutes / 60))}:${pad2(upcomingMinutes % 60)}`;

  const nowIso = referenceDate.toISOString();

  return [
    {
      id: 'starter-solo-ragnarok',
      title: 'Solo Leveling: Ragnarok',
      type: 'Manhwa',
      sourceUrl: 'https://tapas.io/series/solo-leveling-ragnarok',
      dayOfWeek: today,
      dropTime: recentTime,
      currentNumber: 46,
      coverUrl: '/src/assets/images/cover_solo_ragnarok_1796552728651.jpg',
      status: 'Reading',
      hasNewDrop: true,
      notes: 'Sung Suho enters the shadow realm trials.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'starter-frieren',
      title: "Frieren: Beyond Journey's End",
      type: 'Anime',
      sourceUrl: 'https://www.crunchyroll.com/series/GG5H5XQX4/frieren-beyond-journeys-end',
      dayOfWeek: today,
      dropTime: upcomingTime,
      currentNumber: 28,
      coverUrl: '/src/assets/images/cover_frieren_journey_1796552728763.jpg',
      status: 'Watching',
      hasNewDrop: false,
      notes: 'Northern Plateau arc · Simulcast sub',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'starter-omniscient-reader',
      title: "Omniscient Reader's Viewpoint",
      type: 'Manhwa',
      sourceUrl: 'https://www.webtoons.com/en/action/omniscient-reader/list?title_no=2154',
      dayOfWeek: shiftDay(today, 2),
      dropTime: '20:00',
      currentNumber: 241,
      coverUrl: '/src/assets/images/cover_omniscient_reader_1796552729591.jpg',
      status: 'Reading',
      hasNewDrop: true,
      notes: 'Constellation banquet scenario',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'starter-chainsaw-man',
      title: 'Chainsaw Man',
      type: 'Manga',
      sourceUrl: 'https://mangaplus.shueisha.co.jp/titles/100037',
      dayOfWeek: shiftDay(today, 4),
      dropTime: '15:00',
      currentNumber: 189,
      coverUrl: '/src/assets/images/cover_chainsaw_urban_1796552728436.jpg',
      status: 'Reading',
      hasNewDrop: false,
      notes: 'Part 2 bi-weekly release on MANGA Plus',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}
