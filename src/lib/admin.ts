import { call, uploadImage } from './client';
import type {
  AdminDashboardData,
  AdminLog,
  Champion,
  CommunitySettings,
  Match,
  RankingTeam,
  Registration,
  Team,
  Tournament,
  TournamentSummary,
} from '../types';

export interface AdminTeam extends Team {
  owner?: { email: string; captain_name: string } | null;
}

export interface TournamentInput {
  name: string;
  description: string | null;
  rules: string | null;
  image_url: string | null;
  game: string;
  format: string;
  status: 'upcoming' | 'ongoing' | 'finished';
  max_teams: number;
  start_at: string;
  end_at: string | null;
  registration_open: boolean;
}

export interface MatchInput {
  tournament_id: string;
  round_name: string;
  match_order: number;
  team_a_id: string | null;
  team_b_id: string | null;
  score_a: number | null;
  score_b: number | null;
  status: 'scheduled' | 'live' | 'finished';
  scheduled_at: string | null;
}

export interface ChampionInput {
  tournament_id: string;
  team_id: string;
  title: string;
  highlighted: boolean;
}

export async function getAdminDashboard(): Promise<AdminDashboardData> {
  return call<AdminDashboardData>('adminDashboard');
}

export async function getAdminTeams(): Promise<AdminTeam[]> {
  return call<AdminTeam[]>('adminTeams');
}

export async function createTournament(input: TournamentInput, _userId?: string): Promise<Tournament> {
  return call<Tournament>('createTournament', { ...input });
}

export async function updateTournament(id: string, input: TournamentInput): Promise<Tournament> {
  return call<Tournament>('updateTournament', { id, ...input });
}

export async function deleteTournament(id: string): Promise<void> {
  await call('deleteTournament', { id });
}

export async function deleteAllTournaments(confirmation: string): Promise<number> {
  return Number(await call<number>('deleteAllTournaments', { confirmation }));
}

export async function uploadTournamentImage(file: File): Promise<string> {
  return uploadImage(file, 1280);
}

export async function updateTeamByAdmin(
  id: string,
  values: { name: string; description: string | null; logo_url: string | null },
): Promise<Team> {
  return call<Team>('updateTeamByAdmin', { id, ...values });
}

export async function deleteTeam(id: string): Promise<void> {
  await call('deleteTeam', { id });
}

export async function adjustTeamPoints(teamId: string, delta: number, reason: string): Promise<number> {
  return Number(await call<number>('adjustPoints', { teamId, delta, reason }));
}

export async function getAdminMatches(tournamentId: string): Promise<Match[]> {
  return call<Match[]>('adminMatches', { tournamentId });
}

export async function getTournamentRegistrations(tournamentId: string): Promise<Registration[]> {
  return call<Registration[]>('tournamentRegistrations', { tournamentId });
}

export async function getAllApprovedRegistrations(): Promise<Registration[]> {
  return call<Registration[]>('allApprovedRegistrations');
}

export async function createMatch(input: MatchInput): Promise<Match> {
  return call<Match>('createMatch', { ...input });
}

export async function updateMatch(id: string, input: MatchInput): Promise<Match> {
  return call<Match>('updateMatch', { id, ...input });
}

export async function deleteMatch(id: string): Promise<void> {
  await call('deleteMatch', { id });
}

export async function getAdminChampions(): Promise<Champion[]> {
  return call<Champion[]>('adminChampions');
}

export async function saveChampion(input: ChampionInput, _userId?: string): Promise<Champion> {
  return call<Champion>('saveChampion', { ...input });
}

export async function deleteChampion(id: string): Promise<void> {
  await call('deleteChampion', { id });
}

export async function getAdminLogs(limit = 100): Promise<AdminLog[]> {
  return call<AdminLog[]>('adminLogs', { limit });
}

export async function updateCommunitySettings(
  values: Omit<CommunitySettings, 'id' | 'updated_at'>,
  _userId?: string,
): Promise<CommunitySettings> {
  return call<CommunitySettings>('updateCommunity', { ...values });
}

export async function getTournamentSummariesForAdmin(): Promise<TournamentSummary[]> {
  return call<TournamentSummary[]>('tournamentSummariesForAdmin');
}

export async function getRankingForAdmin(): Promise<RankingTeam[]> {
  return call<RankingTeam[]>('rankingForAdmin');
}
