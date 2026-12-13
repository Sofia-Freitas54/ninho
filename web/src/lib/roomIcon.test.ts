import { describe, expect, it } from 'vitest';

import { IconBath, IconBed, IconDoor, IconPot, IconSofa, IconWasher } from '../components/icons';
import { roomIcon } from './roomIcon';

describe('ícone do cômodo', () => {
  it.each([
    ['Cozinha', IconPot],
    ['Sala de jantar', IconSofa],
    ['Quarto do casal', IconBed],
    ['Suíte', IconBed],
    ['Banheiro', IconBath],
    ['Área de serviço', IconWasher],
    ['Varanda', IconDoor],
  ])('%s', (name, icon) => {
    expect(roomIcon(name)).toBe(icon);
  });
});
