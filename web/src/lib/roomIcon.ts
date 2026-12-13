import { IconBath, IconBed, IconDoor, IconPot, IconSofa, IconWasher } from '../components/icons';

const normalize = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const RULES: [RegExp, typeof IconPot][] = [
  [/cozinha|copa/, IconPot],
  [/sala|estar|jantar/, IconSofa],
  [/quarto|suite|dormitorio/, IconBed],
  [/banheiro|lavabo/, IconBath],
  [/servico|lavanderia/, IconWasher],
];

/** Ícone do cômodo pelo nome; cômodos novos usam uma porta. */
export function roomIcon(name: string) {
  const key = normalize(name);
  return RULES.find(([pattern]) => pattern.test(key))?.[1] ?? IconDoor;
}
