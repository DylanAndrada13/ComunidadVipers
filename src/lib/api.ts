import { backendReady, call, uploadImage } from './client';
import {
  DEMO_CHAMPIONS,
  DEMO_COMMUNITY,
  DEMO_MATCHES,
  DEMO_RANKING,
  DEMO_REGISTRATIONS,
  DEMO_TEAMS,
  DEMO_TOURNAMENT_SUMMARIES,
} from './demo';
import type {
  Champion,
  CommunitySettings,
  HomeData,
  PointMovement,
  RankingTeam,
  Team,
  TeamProfileData,
  TournamentDetailData,
  TournamentSummary,
} from '../types';

const live = backendReady;

function demoHomeData(): HomeData {
  const next = DEMO_TOURNAMENT_SUMMARIES.find((item) => item.status === 'upcoming') ?? null;
  return {
    stats: {
      tournaments: DEMO_TOURNAMENT_SUMMARIES.filter((item) => item.status === 'finished').length,
      teams: DEMO_TEAMS.length,
      champions: DEMO_CHAMPIONS.length,
    },
    nextTournament: next,
    featuredTournament: next,
    topTeams: DEMO_RANKING.slice(0, 3),
    champions: DEMO_CHAMPIONS.slice(0, 4),
  };
}

export async function getHomeData(): Promise<HomeData> {
  if (!(await live())) return demoHomeData();
  return call<HomeData>('home');
}

export async function getRanking(): Promise<RankingTeam[]> {
  if (!(await live())) return DEMO_RANKING;
  return call<RankingTeam[]>('ranking');
}

export async function getChampionHistory(): Promise<Champion[]> {
  if (!(await live())) return DEMO_CHAMPIONS;
  return call<Champion[]>('championHistory');
}

export async function getTeamProfile(slug: string): Promise<TeamProfileData | null> {
  if (!(await live())) {
    const team = DEMO_TEAMS.find((item) => item.slug === slug);
    if (!team) return null;
    const ranking = DEMO_RANKING.find((item) => item.id === team.id) ?? null;
    const matches = DEMO_MATCHES.filter(
      (match) => match.team_a_id === team.id || match.team_b_id === team.id,
    ).map((match) => {
      const tournament = DEMO_TOURNAMENT_SUMMARIES.find(
        (item) => item.id === match.tournament_id,
      );
      return {
        ...match,
        tournament: tournament
          ? { name: tournament.name, slug: tournament.slug, status: tournament.status }
          : null,
      };
    });
    const champions = DEMO_CHAMPIONS.filter((champion) => champion.team_id === team.id);
    const registrations = DEMO_REGISTRATIONS.filter((registration) => registration.team_id === team.id)
      .map((registration) => ({
        ...registration,
        tournament:
          DEMO_TOURNAMENT_SUMMARIES.find(
            (tournament) => tournament.id === registration.tournament_id,
          ) ?? null,
      }))
      .sort(
        (a, b) =>
          new Date(b.tournament?.start_at ?? 0).getTime() -
          new Date(a.tournament?.start_at ?? 0).getTime(),
      );
    return { team, ranking, matches, champions, registrations };
  }
  return call<TeamProfileData | null>('teamProfile', { slug });
}

export async function getPointMovements(teamId: string): Promise<PointMovement[]> {
  if (!(await live())) return [];
  return call<PointMovement[]>('pointMovements', { teamId });
}

export async function getTournaments(): Promise<TournamentSummary[]> {
  if (!(await live())) return DEMO_TOURNAMENT_SUMMARIES;
  return call<TournamentSummary[]>('tournaments');
}

export async function getTournamentDetail(slug: string): Promise<TournamentDetailData | null> {
  if (!(await live())) {
    const tournament = DEMO_TOURNAMENT_SUMMARIES.find((item) => item.slug === slug);
    if (!tournament) return null;
    return {
      tournament,
      registrations: DEMO_REGISTRATIONS.filter(
        (registration) => registration.tournament_id === tournament.id,
      ),
      matches: DEMO_MATCHES.filter((match) => match.tournament_id === tournament.id),
      champion:
        DEMO_CHAMPIONS.find((champion) => champion.tournament_id === tournament.id) ?? null,
    };
  }
  return call<TournamentDetailData | null>('tournamentDetail', { slug });
}

const FALLBACK_COMMUNITY: CommunitySettings = DEMO_COMMUNITY;

export async function getCommunitySettings(): Promise<CommunitySettings> {
  if (!(await live())) return DEMO_COMMUNITY;
  return (await call<CommunitySettings | null>('community')) ?? FALLBACK_COMMUNITY;
}

export async function registerForTournament(tournamentId: string): Promise<void> {
  await call('register', { tournamentId });
}

export async function withdrawFromTournament(tournamentId: string): Promise<void> {
  await call('withdraw', { tournamentId });
}

export async function isTeamNameTaken(name: string): Promise<boolean> {
  if (!(await live())) {
    return DEMO_TEAMS.some((team) => team.name.toLowerCase() === name.trim().toLowerCase());
  }
  return call<boolean>('teamNameTaken', { name });
}

/** Sube un escudo (se comprime a WebP en el navegador). */
export async function uploadTeamLogo(file: File, _userId?: string): Promise<string> {
  return uploadImage(file, 512);
}

export async function updateMyTeam(
  teamId: string,
  values: { name: string; description: string | null; logo_url: string | null },
): Promise<Team> {
  return call<Team>('updateMyTeam', { teamId, ...values });
}
