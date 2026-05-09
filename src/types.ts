import { Timestamp } from 'firebase/firestore';

export enum UserRole {
  MASTER_ADMIN = 'MASTER_ADMIN',
  COMPANY_OWNER = 'COMPANY_OWNER',
  EMPLOYEE = 'EMPLOYEE',
  CUSTOMER = 'CUSTOMER'
}

export enum CompanyStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  BLOCKED = 'BLOCKED',
  TRIAL = 'TRIAL',
  EXPIRED = 'EXPIRED',
  OVERDUE = 'OVERDUE',
  INADIMPLENTE = 'INADIMPLENTE',
  DELETED = 'DELETED'
}

export enum AppointmentStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
  NOSHOW = 'NOSHOW',
  RESCHEDULED = 'RESCHEDULED'
}

export enum Gender {
  MALE = 'MALE',
  FEMALE = 'FEMALE',
  NON_BINARY = 'NON_BINARY',
  OTHER = 'OTHER',
  NOT_INFORMED = 'NOT_INFORMED'
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  /** Set after admin updates password; used to hide first-login security banner */
  passwordChanged?: boolean;
  companyId?: string;
  unitId?: string;
  cpf?: string;
  birthDate?: string;
  phone?: string;
  whatsapp?: string;
  photoUrl?: string;
  firstLogin?: boolean;
  active?: boolean;
  insurance?: {
    hasInsurance: boolean;
    provider?: string;
    cardNumber?: string;
    validity?: string;
  };
  documents?: {
    rgUrl?: string;
    cpfUrl?: string;
    insuranceCardUrl?: string;
  };
  lgpdConsent?: boolean;
  lgpdConsentAt?: Timestamp;
  status?: 'ACTIVE' | 'BLOCKED';
  location?: {
    lat: number;
    lng: number;
    city: string;
    neighborhood: string;
  };
  createdAt: Timestamp;
}

export interface Unit {
  id: string;
  companyId: string;
  name: string;
  address: string;
  phone: string;
  active: boolean;
  createdAt: Timestamp;
}

export interface Company {
  id: string;
  name: string;
  fantasyName?: string;
  ownerEmail?: string;
  /** Legacy / registration shape from RegisterCompany */
  contact?: { email?: string; phone?: string };
  slug: string;
  bookingLink?: string;
  cnpj_cpf?: string;
  email: string;
  phone: string;
  whatsapp: string;
  address: {
    street: string;
    number: string;
    complement?: string;
    neighborhood: string;
    city: string;
    state: string;
    zip: string;
  };
  social?: {
    instagram?: string;
    facebook?: string;
    website?: string;
  };
  description?: string;
  bannerUrl?: string;
  workingHours?: {
    [key: string]: { 
      active: boolean; 
      start: string; 
      end: string; 
    };
  };
  segment: string;
  isHealthSector?: boolean;
  availableInsurances?: string[];
  planId: string;
  status: CompanyStatus;
  trialEndsAt?: Timestamp;
  logoUrl?: string;
  rating?: number;
  location?: {
    lat: number;
    lng: number;
  };
  colors?: {
    primary: string;
    secondary: string;
  };
  notes?: string;
  createdAt: Timestamp;
  expiresAt: Timestamp;
  stats?: {
    appointmentsCount: number;
  };
}

export interface Notification {
  id: string;
  recipientId: string;
  senderId?: string;
  companyId?: string;
  type: 'APPOINTMENT_CHANGE' | 'DOCUMENT_UPLOAD' | 'EXAM_READY' | 'GENERAL_ALERT' | 'CHAT_MESSAGE';
  title: string;
  message: string;
  read: boolean;
  link?: string;
  createdAt: Timestamp;
}

export interface UserDocument {
  id: string;
  userId?: string; // Legacy field
  recipientId?: string | null;
  clientCpf?: string | null;
  companyId: string;
  companyName?: string;
  type: string;
  title?: string;
  description?: string;
  fileName: string;
  fileUrl: string;
  fileType?: string;
  fileSize?: number;
  uploadedBy?: string; // UID or Email
  uploadedByType?: 'COMPANY' | 'CUSTOMER';
  status?: 'SENT' | 'VIEWED' | 'DOWNLOADED';
  createdAt: Timestamp;
  updatedAt?: Timestamp;
}

export interface Service {
  id: string;
  companyId: string;
  name: string;
  description: string;
  duration: number;
  price: number;
  active: boolean;
  category: string;
}

export interface Employee {
  id: string;
  companyId: string;
  unitId?: string;
  userId?: string;
  name: string;
  photo?: string;
  gender: Gender;
  specialty: string;
  workingHours: {
    [key: string]: { 
      active: boolean; 
      start: string; 
      end: string; 
      breaks: { start: string; end: string }[] 
    };
  };
  active: boolean;
}

export interface Appointment {
  id: string;
  companyId: string;
  unitId?: string;
  serviceId: string;
  serviceName?: string;
  employeeId: string;
  employeeName?: string;
  clientId: string;
  clientName: string;
  clientPhone: string;
  clientEmail: string;
  date: string;
  startTime: string;
  endTime: string;
  status: AppointmentStatus;
  insuranceId?: string;
  insuranceName?: string;
  insuranceCardNumber?: string;
  insuranceValidity?: string;
  protocol?: string;
  isRecurring?: boolean;
  recurrenceRule?: 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY';
  checkedIn?: boolean;
  checkInTime?: Timestamp;
  createdAt: Timestamp;
}

export interface Plan {
  id: string;
  name: string;
  description: string;
  price: number;
  maxEmployees: number;
  maxAppointments: number;
  features: string[];
  interval: 'monthly' | 'yearly';
  active: boolean;
  createdAt: Timestamp;
}

export interface NicheTemplate {
  id: string;
  name: string;
  niche: string;
  segment?: string;
  description: string;
  scope: 'GLOBAL' | 'SPECIFIC';
  linkedCompanyIds?: string[];
  services: {
    name: string;
    description: string;
    duration: number;
    price: number;
    category: string;
  }[];
  active: boolean;
  createdAt: Timestamp;
}

export interface AuditLog {
  id: string;
  adminId: string;
  adminName: string;
  action: string;
  targetId: string;
  targetType: 'COMPANY' | 'USER' | 'SYSTEM';
  details: string;
  createdAt: Timestamp;
}
