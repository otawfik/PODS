import type { NavigatorScreenParams } from '@react-navigation/native';

export interface User {
  uid: string;
  displayName: string;
  email: string;
  university: string;
  /** Path in the avatars bucket (services/photos turns it into a URL). */
  profilePhoto?: string;
  bio?: string;
  major: string;
  /** Free-text interests (chips on the profile); feed pod recommendations. */
  interests: string[];
  joinDate: string;
  podsJoined: string[];
  commendations: number;
  postsCount: number;
  /** Behind their initials when there is no photo. */
  avatarColor?: string;
  /** The strip across the top of their profile. */
  coverColor?: string;
  /** Graduation year. */
  classYear?: number;
  pronouns?: string;
}

export interface Pod {
  podId: string;
  name: string;
  description: string;
  category: PodCategory;
  createdBy: string;
  createdAt: string;
  memberCount: number;
  visibility: 'public' | 'private';
  members: string[];
  admins: string[];
  bannerColor: string;
  bannerPattern: BannerPattern;
  /** Path in the banners bucket (services/photos turns it into a URL). */
  bannerPhoto?: string;
  /** Short shareable code for joining private pods (also mirrored to podInvites). */
  inviteCode: string;
}

/** Drawn over the banner color when there is no photo. */
export type BannerPattern = 'plain' | 'doodles' | 'dots' | 'stripes';

export interface Activity {
  activityId: string;
  podId: string;
  hostId: string;
  hostName: string;
  title: string;
  category: ActivityCategory;
  tags: string[];
  startTime: string;
  expiresAt: string;
  maxParticipants: number;
  currentParticipants: number;
  participants: string[];
  pendingRequests: string[];
  status: 'active' | 'expired';
  visibility: 'pod' | 'university';
  /** Creator's university — powers university-wide discovery. */
  university: string;
  autoApprove: boolean;
  /** Next week's is posted when this one ends. */
  repeatsWeekly?: boolean;
  /** Where the activity happens, if the host added a place. */
  location?: ActivityLocation | null;
}

/** A pinned place for an activity. Coordinates are always set together. */
export interface ActivityLocation {
  /** What the host typed, e.g. "Mugar Library, 3rd floor". */
  name: string;
  /** Street address resolved from the pin, when available. */
  address: string | null;
  latitude: number;
  longitude: number;
}

/** A GIF from KLIPY. The link is theirs, stored and loaded as they gave it. */
export interface Gif {
  url: string;
  width: number;
  height: number;
  slug: string;
}

export interface Message {
  messageId: string;
  activityId?: string;
  podId?: string;
  senderId: string;
  senderName: string;
  message: string;
  timestamp: number;
  /** User id to emoji, one each. */
  reactions?: Record<string, string>;
  /** Shown instead of the text. */
  gif?: Gif;
  /** Your own message on its way out; unset once the server has it. */
  status?: 'sending' | 'failed';
  /** Why it failed. */
  error?: string;
  /** Arrived (or was sent) while the chat was open, so it may animate in. */
  live?: boolean;
}

export interface ChatRoom {
  activityId: string;
  activityTitle: string;
  expiresAt: string;
  lastMessage?: string;
  lastMessageTime?: number;
  memberCount: number;
}

export type PodCategory = 'Sports' | 'Study' | 'Social' | 'Food' | 'Gaming' | 'Other';
export type ActivityCategory = 'Study' | 'Gym' | 'Social' | 'Sports' | 'Food' | 'Other';

// Navigation param lists
export type RootStackParamList = {
  Auth: undefined;
  VerifyEmail: undefined;
  Main: NavigatorScreenParams<MainTabParamList>;
};

export type AuthStackParamList = {
  Welcome: undefined;
  Register: undefined;
  Login: undefined;
};

export type MainTabParamList = {
  Discover: NavigatorScreenParams<DiscoverStackParamList>;
  MyPods: NavigatorScreenParams<PodsStackParamList>;
  Messages: NavigatorScreenParams<MessagesStackParamList>;
  Profile: NavigatorScreenParams<ProfileStackParamList>;
};

export type DiscoverStackParamList = {
  DiscoverFeed: undefined;
  ActivityDetail: { activityId: string };
  CreateActivity: { podId?: string };
  JoinRequests: { activityId: string; activityTitle: string };
  PodDiscovery: undefined;
  /** `code`: the invite code from a link to a private pod. */
  PodDetail: { podId: string; code?: string };
  EditPod: { podId: string };
};

export type PodsStackParamList = {
  MyPods: undefined;
  PodDiscovery: undefined;
  CreatePod: undefined;
  /** `code`: the invite code from a link to a private pod. */
  PodDetail: { podId: string; code?: string };
  EditPod: { podId: string };
  CreateActivity: { podId?: string };
  ActivityDetail: { activityId: string };
  JoinRequests: { activityId: string; activityTitle: string };
};

export type MessagesStackParamList = {
  MessagesList: undefined;
  /** Title and expiry are missing when opened from a link or notification; the screen loads them. */
  Chat: { activityId: string; activityTitle?: string; expiresAt?: string };
};

export type ProfileStackParamList = {
  ProfileMain: undefined;
  EditProfile: undefined;
  JoinRequests: { activityId: string; activityTitle: string };
};
