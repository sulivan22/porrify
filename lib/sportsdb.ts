import { CompetitionKey } from "@/lib/types";

type SportsDbResponse<T> = {
  schedule?: T[] | null;
  events?: T[] | null;
  lookup?: T[] | null;
  list?: T[] | null;
};

export type SportsDbEvent = {
  idEvent: string;
  idHomeTeam?: string | null;
  idAwayTeam?: string | null;
  strEvent?: string | null;
  strFilename?: string | null;
  dateEvent?: string | null;
  strHomeTeam?: string | null;
  strAwayTeam?: string | null;
  strHomeTeamBadge?: string | null;
  strAwayTeamBadge?: string | null;
  intHomeScore?: string | null;
  intAwayScore?: string | null;
  intHomeScoreExtra?: string | null;
  intAwayScoreExtra?: string | null;
  strStatus?: string | null;
  strResult?: string | null;
};

export type SportsDbTeam = {
  idTeam: string;
  strTeam?: string | null;
  strBadge?: string | null;
};

export type SportsDbPlayer = {
  idPlayer: string;
  strPlayer?: string | null;
  idTeam?: string | null;
  strTeam?: string | null;
  strPosition?: string | null;
  strThumb?: string | null;
  strCutout?: string | null;
  strRender?: string | null;
};

export type SportsDbEventResult = {
  idEvent?: string | null;
  idPlayer?: string | null;
  idTeam?: string | null;
  strPlayer?: string | null;
  strEvent?: string | null;
  dateEvent?: string | null;
  intPosition?: string | null;
  intPoints?: string | null;
};

export type SportsDbLeague = {
  idLeague?: string;
  strLeague?: string | null;
  strBadge?: string | null;
  strCurrentSeason?: string | null;
};

export const competitionApiConfig: Record<
  CompetitionKey,
  { leagueId: string; season: string; seasonStart: string; seasonEnd: string; leagueName: string }
> = {
  "world-cup": {
    leagueId: "4429",
    season: "2026",
    seasonStart: "2026-06-11",
    seasonEnd: "2026-07-19",
    leagueName: "FIFA World Cup"
  },
  "la-liga": {
    leagueId: "4335",
    season: "2026-2027",
    seasonStart: "2026-08-01",
    seasonEnd: "2027-06-01",
    leagueName: "Spanish La Liga"
  },
  "champions-league": {
    leagueId: "4480",
    season: "2025-2026",
    seasonStart: "2025-09-01",
    seasonEnd: "2026-06-15",
    leagueName: "UEFA Champions League"
  },
  "premier-league": {
    leagueId: "4328",
    season: "2025-2026",
    seasonStart: "2025-08-15",
    seasonEnd: "2026-05-31",
    leagueName: "English Premier League"
  },
  "formula-1": {
    leagueId: "4370",
    season: "2026",
    seasonStart: "2026-01-01",
    seasonEnd: "2026-12-31",
    leagueName: "Formula 1"
  }
};

function getApiKey() {
  return process.env.THESPORTSDB_API_KEY || "";
}

function getBaseUrl() {
  return "https://www.thesportsdb.com/api/v2/json";
}

async function fetchSportsDb<T>(path: string) {
  const apiKey = getApiKey();
  const response = await fetch(`${getBaseUrl()}${path}`, {
    cache: "no-store",
    headers: {
      Accept: "application/json",
      ...(apiKey ? { "X-API-KEY": apiKey } : {})
    }
  });

  if (!response.ok) {
    throw new Error(`TheSportsDB respondió con ${response.status}`);
  }

  return (await response.json()) as SportsDbResponse<T>;
}

/**
 * Reads only completed league matches through TheSportsDB's public v1 endpoint.
 * It does not request schedules, teams, badges or other paid-tier fields.
 */
export async function fetchFreeLeagueResults(competitionKey: CompetitionKey) {
  const config = competitionApiConfig[competitionKey];
  const url = new URL("https://www.thesportsdb.com/api/v1/json/123/eventsseason.php");
  url.searchParams.set("id", config.leagueId);
  url.searchParams.set("s", config.season);

  const response = await fetch(url, {
    cache: "no-store",
    headers: { Accept: "application/json" }
  });

  if (!response.ok) {
    throw new Error(`TheSportsDB respondió con ${response.status}`);
  }

  const payload = (await response.json()) as SportsDbResponse<SportsDbEvent>;
  return (payload.events ?? [])
    .filter((event) => {
      if (!event.dateEvent || event.dateEvent < config.seasonStart || event.dateEvent > config.seasonEnd) {
        return false;
      }

      const homeScore = event.intHomeScore;
      const awayScore = event.intAwayScore;
      return (
        homeScore !== null && homeScore !== undefined && homeScore !== "" && Number.isFinite(Number(homeScore)) &&
        awayScore !== null && awayScore !== undefined && awayScore !== "" && Number.isFinite(Number(awayScore))
      );
    })
    .map((event) => ({
      idEvent: event.idEvent,
      idHomeTeam: event.idHomeTeam,
      idAwayTeam: event.idAwayTeam,
      strEvent: event.strEvent,
      dateEvent: event.dateEvent,
      strHomeTeam: event.strHomeTeam,
      strAwayTeam: event.strAwayTeam,
      intHomeScore: event.intHomeScore,
      intAwayScore: event.intAwayScore,
      intHomeScoreExtra: event.intHomeScoreExtra,
      intAwayScoreExtra: event.intAwayScoreExtra,
      strStatus: event.strStatus,
      strResult: event.strResult
    }));
}

export async function fetchCompetitionSeasonEvents(competitionKey: CompetitionKey) {
  const config = competitionApiConfig[competitionKey];
  const payload = await fetchSportsDb<SportsDbEvent>(`/schedule/league/${config.leagueId}/${config.season}`);
  const events = payload.schedule ?? [];

  return events.filter((event) => {
    if (!event.dateEvent) {
      return false;
    }

    return event.dateEvent >= config.seasonStart && event.dateEvent <= config.seasonEnd;
  });
}

export async function fetchLeagueDetails(competitionKey: CompetitionKey) {
  const config = competitionApiConfig[competitionKey];
  const payload = await fetchSportsDb<SportsDbLeague>(`/lookup/league/${config.leagueId}`);
  return payload.lookup?.[0] ?? null;
}

export async function fetchLeagueTeams(competitionKey: CompetitionKey) {
  const config = competitionApiConfig[competitionKey];
  const payload = await fetchSportsDb<SportsDbTeam>(`/list/teams/${config.leagueId}`);
  return payload.list ?? [];
}

export async function fetchTeamPlayers(teamId: string) {
  const payload = await fetchSportsDb<SportsDbPlayer>(`/list/players/${teamId}`);
  return payload.list ?? [];
}

export async function fetchEventResults(eventId: string) {
  const payload = await fetchSportsDb<SportsDbEventResult>(`/lookup/event_results/${eventId}`);
  return payload.lookup ?? [];
}

export async function fetchEventById(eventId: string) {
  const payload = await fetchSportsDb<SportsDbEvent>(`/lookup/event/${eventId}`);
  return payload.lookup?.[0] ?? null;
}
