export type Day = string // YYYY-MM-DD, in the user's own timezone
export type Sharing = 'private' | 'cheer' | 'ours'
export type Part = 'morning' | 'afternoon' | 'evening'
export type Result = 'full' | 'floor' | 'skipped'
export type Method = 'ikigai' | 'odyssey' | 'eighty'
export type LagType = 'sum' | 'latest' | 'yesno'

export interface Profile { id: string; name: string }
export interface Settings { id: string; timezone: string; couple_mode: boolean; review_day: 0 | 1; journey_emails: boolean; reminder_emails: boolean; emails_paused_until: Day | null }
export interface Couple { id: string; member_a: string; member_b: string; shared_vision: string }
export interface Invite { code: string; created_by: string; expires_at: string }
export interface Journey {
  id: string; pace: 'deep' | 'small'; days_done: Record<string, Day>; parked: number[]
  reflect_anchor: string; reflect_time: string; commitment: string; because: string
  committed_at: Day | null; started_on: Day
}
export interface LifeDesign { id: string; method: Method; answers: Record<string, string> }
export interface LifetimeGoal {
  id: string; owner_id: string; text: string; area_keys: string[]
  status: 'active' | 'resting' | 'achieved' | 'retired'; shown_to_partner: boolean; ours: boolean; position: number
}
export interface Plan { id: string; owner_id: string; year: number; vision: string; why: string }
export interface Area { id: string; owner_id: string; year: number; name: string; identity: string; sharing: Sharing; active: boolean; position: number }
export interface Rating { id: string; owner_id: string; area_id: string; rating: number; date: Day }
export interface Wig {
  id: string; owner_id: string; area_id: string; lifetime_goal_id: string | null; partner_goal_id: string | null
  title: string; from_value: number; to_value: number; unit: string; lag_type: LagType
  start_date: Day; deadline: Day; obstacle: string; if_then: string; archived: boolean
}
export interface Pause { from: Day; to: Day }
export interface Lead {
  id: string; owner_id: string; wig_id: string | null; assignee: string | null; everyone: boolean
  kind: 'step' | 'reflect'; anchor: string; action: string; floor: string; part: Part; remind_at: string
  days: number[]; increment: number | null; floor_increment: number | null
  status: 'draft' | 'active' | 'archived'; pauses: Pause[]; start_date: Day
  grown_at: Day | null; grow_asked_at: Day | null
}
export interface Checkin { id: string; lead_id: string; user_id: string; date: Day; result: Result; done_at: string }
export interface LagEntry { id: string; wig_id: string; user_id: string | null; date: Day; value: number; note: string; checkin_id: string | null }
export interface Cheer { id: string; checkin_id: string; from_user: string }
export interface Review { id: string; owner_id: string; date: Day; win: string; change: string; share_win: boolean }

export interface Tables {
  profiles: Profile; settings: Settings; couples: Couple; couple_invites: Invite; journeys: Journey; life_designs: LifeDesign
  lifetime_goals: LifetimeGoal; plans: Plan; areas: Area; ratings: Rating; wigs: Wig; leads: Lead
  checkins: Checkin; lag_entries: LagEntry; cheers: Cheer; reviews: Review
}
export type TableName = keyof Tables
