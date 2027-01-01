// Licznik postępu budowy (plan rozwoju 9.4, W1; decyzje Ani 1.01.2027) – lista 7 kroków w jednym miejscu: strona (src/atom.js)
// i test (scripts/testy-atom.mjs). Bez importów – plik działa w przeglądarce i w Node.
// Liczy się tylko krok potwierdzony dokumentem. Kroki 1, 3 i 7 wynikają z zezwoleń Prezesa PAA (Prawo atomowe,
// Dz.U. 2026 poz. 1, art. 4 ust. 1 pkt 2; strona PAA „Licencjonowanie obiektów jądrowych”) – źródła przeczytane
// przez Anię 1.01.2027. Wynik to liczba potwierdzonych kroków, nie procent budowy ani szansa na termin.
export const KROKI_BUDOWY = [
  'zezwolenie_budowa', 'pierwszy_beton', 'zezwolenie_rozruch', 'zaladunek_paliwa', 'krytycznosc', 'energia_do_sieci', 'praca_komercyjna',
];
