import type { ContractDirection, RaBillStatus } from '@prisma/client';

export const MAX_CONTRACT_ITEMS = 500;
export const MAX_ADJUSTMENT_RULES = 20;
export const MAX_MEASUREMENTS_PER_ITEM = 300;
export const MAX_NOTE_LENGTH = 1000;

/** A bill is open while it can still change; a contract has at most one open bill at a time. */
export const OPEN_BILL_STATUSES: RaBillStatus[] = ['DRAFT', 'SUBMITTED', 'CHANGES_REQUESTED'];
export const EDITABLE_BILL_STATUSES: RaBillStatus[] = ['DRAFT', 'CHANGES_REQUESTED'];

export const BILL_EVENTS = {
  created: 'Created',
  submitted: 'Submitted',
  changesRequested: 'Sent back for changes',
  certified: 'Certified',
  reopened: 'Reopened for correction',
  cancelled: 'Cancelled',
  openingBalance: 'Opening balance imported',
  measurementsImported: 'Measurements imported',
} as const;

export const DIRECTION_PARTY: Record<ContractDirection, string> = { CLIENT: 'Client', SUBCONTRACT: 'Subcontractor' };

export const MAX_VARIATIONS_PER_CONTRACT = 300;
export const MAX_VARIATION_ATTACHMENTS = 10;
export const MAX_VARIATION_ATTACHMENT_BYTES = 20 * 1024 * 1024;
/** Site photos, the client's instruction letter, and rate analysis sheets. */
export const VARIATION_ATTACHMENT_MIME_TYPES = [
  'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/msword',
];

export const MAX_INDEX_SERIES = 60;
export const MAX_INDEX_VALUES_PER_SAVE = 1200;
export const MAX_ESCALATION_COMPONENTS = 12;
/** CPWD bills escalation quarterly; a year is the longest period that still reads as one bill. */
export const MAX_ESCALATION_PERIOD_MONTHS = 12;

export const MAX_CONSUMPTION_NORMS = 300;
export const MAX_NORM_COMPONENTS = 10;
/** CPWD's permissible variation is a few percent; anything near this is a typo, not a norm. */
export const MAX_WASTAGE_PERCENT = 50;
export const MAX_CLIENT_SUPPLIED_MATERIALS = 20;
