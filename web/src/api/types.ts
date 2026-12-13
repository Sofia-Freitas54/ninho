// Tipos da API, vindos do contrato gerado (schema.d.ts). Para atualizar: npm run gen:api
import type { components } from './schema';

type Schemas = components['schemas'];

export type User = Schemas['UserOut'];
export type TokenPair = Schemas['TokenPairOut'];
export type Message = Schemas['MessageOut'];

export type Room = Schemas['RoomOut'];
export type RoomCreate = Schemas['RoomCreate'];
export type RoomUpdate = Schemas['RoomUpdate'];

export type Item = Schemas['ItemOut'];
export type ItemCreate = Schemas['ItemCreate'];
export type ItemUpdate = Schemas['ItemUpdate'];
export type Priority = Schemas['Priority'];

export type Summary = Schemas['Summary'];
export type Totals = Schemas['Totals'];
export type RoomSummary = Schemas['RoomSummary'];
export type PrioritySummary = Schemas['PrioritySummary'];
