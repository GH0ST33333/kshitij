import type { ComponentType } from 'react';
import { Atlas } from './Atlas.tsx';
import { LsqFlow } from './LsqFlow.tsx';
import { Notes } from './Notes.tsx';
import { Outreach } from './Outreach.tsx';

/** Working previews, by project id. */
export const DEMOS: Record<string, ComponentType | undefined> = {
  'lsq-flow': LsqFlow,
  'synapse-atlas': Atlas,
  'outreach-dashboard': Outreach,
  'counselling-workflows': Notes,
};
