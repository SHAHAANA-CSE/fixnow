export type Role = "CUSTOMER" | "PROVIDER" | "ADMIN";
export type Trade = "ELECTRICIAN" | "MECHANIC";
export type Availability = "ONLINE" | "BUSY" | "OFFLINE";
export type BookingStatus = "REQUESTED" | "ACCEPTED" | "ON_THE_WAY" | "COMPLETED" | "REJECTED" | "CANCELLED";
export type Verification = "PENDING" | "VERIFIED" | "REJECTED";

export interface Review {
  id: string;
  rating: number;
  comment: string;
  createdAt: string;
  customer: { name: string };
}

export interface Provider {
  id: string;
  userId: string;
  name: string;
  trade: Trade;
  skills: string[];
  bio: string;
  yearsExp: number;
  pricePerVisit: number;
  area: string;
  lat: number;
  lng: number;
  availability: Availability;
  ratingAvg: number;
  ratingCount: number;
  jobsDone: number;
  verified: boolean;
  distanceKm?: number;
  reviews?: Review[];
}

export interface OwnProvider {
  id: string;
  trade: Trade;
  skills: string[];
  bio: string;
  yearsExp: number;
  pricePerVisit: number;
  area: string;
  lat: number;
  lng: number;
  availability: Availability;
  verification: Verification;
  idDocUrl: string | null;
  ratingAvg: number;
  ratingCount: number;
  jobsDone: number;
}

export interface Me {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
  phoneVerified: boolean;
  provider?: OwnProvider | null;
}

export interface Booking {
  id: string;
  customerId: string;
  customer: { id: string; name: string };
  providerId: string | null;
  provider: Provider | null;
  trade: Trade;
  issue: string;
  address: string;
  lat: number;
  lng: number;
  scheduledAt: string;
  urgent: boolean;
  sos: boolean;
  status: BookingStatus;
  price: number;
  paymentStatus: "UNPAID" | "PAID";
  createdAt: string;
  review: { id: string; rating: number } | null;
  noProviders?: boolean;
}

export interface Message {
  id: string;
  senderId: string;
  receiverId: string;
  text: string;
  createdAt: string;
}
