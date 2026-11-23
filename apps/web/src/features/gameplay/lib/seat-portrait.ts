import portraitOne from '../ui/game-table/portraits/01.webp';
import portraitTwo from '../ui/game-table/portraits/02.webp';
import portraitThree from '../ui/game-table/portraits/03.webp';
import portraitFour from '../ui/game-table/portraits/04.webp';
import portraitFive from '../ui/game-table/portraits/05.webp';
import portraitSix from '../ui/game-table/portraits/06.webp';
import portraitSeven from '../ui/game-table/portraits/07.webp';
import portraitEight from '../ui/game-table/portraits/08.webp';
import portraitNine from '../ui/game-table/portraits/09.webp';
import portraitTen from '../ui/game-table/portraits/10.webp';

const portraits = [
  portraitOne,
  portraitTwo,
  portraitThree,
  portraitFour,
  portraitFive,
  portraitSix,
  portraitSeven,
  portraitEight,
  portraitNine,
  portraitTen,
];

export const seatPortrait = (seat: number) => portraits[seat % portraits.length];
