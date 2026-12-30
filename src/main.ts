import '@fontsource/marcellus/latin-400.css';
import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/alegreya-sans/latin-500.css';
import './ui/styles.css';
import { Game } from './game';

const game = new Game(document.querySelector<HTMLCanvasElement>('#layar')!, document.querySelector<HTMLElement>('#ui')!);
// Pintu uji otomatis: dipakai tools/pipeline/*.mjs dan tidak mengubah permainan.
if (new URLSearchParams(location.search).has('uji')) (window as unknown as { terra: Game }).terra = game;
void game.start();
