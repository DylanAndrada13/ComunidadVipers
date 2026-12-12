export type UserRole = 'admin' | 'team';
export type TournamentStatus = 'upcoming' | 'ongoing' | 'finished';
export type RegistrationStatus = 'pending' | 'approved' | 'rejected' | 'withdrawn';
export type MatchStatus = 'scheduled' | 'live' | 'finished';

export interface Profile {
  id: string;
  email: string;
  captain_name: string;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface Team {
  id: string;
  owner_id?: string;
  name: string;
  slug: string;
  description: string | null;
  logo_url: string | null;
  points: number;
  created_at?: string;
  updated_at?: string;
}

export interface TeamRef {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  points?: number;
}

export interface RankingTeam extends Team {
  position: number;
  tournaments_played: number;
  wins: number;
  losses: number;
  win_rate: number;
}

export interface Tournament {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  rules: string | null;
  image_url: string | null;
  game: string;
  format: string;
  status: TournamentStatus;
  max_teams: number;
  start_at: string;
  end_at: string | null;
  registration_open: boolean;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface TournamentSummary extends Tournament {
  registration_count: number;
  champion?: Champion | null;
}

export interface Registration {
  id: string;
  tournament_id: string;
  team_id: string;
  status: RegistrationStatus;
  registered_at: string;
  reviewed_at?: string | null;
  team?: TeamRef | null;
  tournament?: Tournament | null;
}

export interface Match {
  id: string;
  tournament_id: string;
  round_name: string;
  match_order: number;
  team_a_id: string | null;
  team_b_id: string | null;
  score_a: number | null;
  score_b: number | null;
  winner_team_id: string | null;
  status: MatchStatus;
  scheduled_at: string | null;
  team_a?: TeamRef | null;
  team_b?: TeamRef | null;
  tournament?: Pick<Tournament, 'name' | 'slug' | 'status'> | null;
}

export interface Champion {
  id: string;
  tournament_id: string;
  team_id: string;
  title: string;
  highlighted: boolean;
  created_at: string;
  team?: TeamRef | null;
  tournament?: Pick<Tournament, 'name' | 'slug' | 'start_at' | 'status'> | null;
}

export interface PointMovement {
  id: string;
  team_id: string;
  delta: number;
  reason: string;
  admin_id: string | null;
  created_at: string;
}

export interface CommunitySettings {
  id: number;
  community_name: string;
  tagline: string;
  description: string;
  about_text: string;
  whatsapp_url: string | null;
  instagram_url: string | null;
  tiktok_url: string | null;
  contact_email: string | null;
  updated_at?: string;
}

export interface AdminLog {
  id: number;
  admin_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  description: string | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  created_at: string;
  admin?: Pick<Profile, 'email' | 'captain_name'> | null;
}

export interface HomeData {
  stats: {
    tournaments: number;
    teams: number;
    champions: number;
  };
  nextTournament: TournamentSummary | null;
  featuredTournament: TournamentSummary | null;
  topTeams: RankingTeam[];
  champions: Champion[];
}

export interface TeamProfileData {
  team: Team;
  ranking: RankingTeam | null;
  matches: Match[];
  champions: Champion[];
  registrations: Registration[];
}

export interface TournamentDetailData {
  tournament: Tournament;
  registrations: Registration[];
  matches: Match[];
  champion: Champion | null;
}

export interface AdminDashboardData {
  tournaments: number;
  teams: number;
  champions: number;
  latestTournament: Tournament | null;
  recentTournaments: Tournament[];
  teamList: Team[];
  logs: AdminLog[];
}
