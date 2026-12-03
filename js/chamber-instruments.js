// Original engraved figures for the physiology folios. The adjacent text and
// signed clinical links carry the mechanism; the figure identifies its setting.
(function () {
  'use strict';

  const figures = {
    lung: `
      <path d="M88 8v15m8-15v15M87 12h10m-10 5h10m-10 5h10M92 23l-15 14m15-14 15 14"/>
      <g class="ab-engrave-tissue"><path class="ab-engrave-fill" d="M84 23c-7-7-17-1-23 9-8 13-13 30-9 33 3 3 22-3 29-9 3-3 4-18 3-33Zm16 0c7-7 17-1 23 9 8 13 13 30 9 33-3 3-22-3-29-9-3-3-4-18-3-33Z"/>
      <path class="ab-engrave-fine" d="m80 34-9 9-9 3m9-3-3 10m9-15-1 12-4 7m32-23 9 9 9 3m-9-3 3 10m-9-15 1 12 4 7"/></g>
      <path class="ab-engrave-light" d="M51 71q20-10 41-8t41 8"/> `,
    kidney: `
      <path class="ab-engrave-fill" d="M80 11c-16-5-28 3-32 18-4 14 4 29 17 31 9 1 14-7 10-13-3-4-8-6-7-12s11-7 14-13c2-4 1-8-2-11Z"/>
      <path class="ab-engrave-fine" d="M72 16c-15-1-23 17-17 28m18-25-6 8m-7 2 5 4m-6 7 6-2m1 13 2-6m7-11 14-4"/>
      <path d="M77 35c15-9 23-14 27-7 4 8-12 10-8 17 3 6 10 2 11 12l1 6c2 9 12 9 13-1l1-26c0-6 8-7 9-1l1 16"/>
      <path class="ab-engrave-light" d="M96 45c3 6 10 2 11 12l1 6c2 9 12 9 13-1l1-26"/> `,
    gut: `
      <path class="ab-engrave-fill" d="M62 63V30c-1-10 6-15 12-11 3-4 8-4 12-1 4-4 9-3 12 0 4-4 9-4 13 0 6-4 14-1 14 6v25c0 8-5 13-12 13-6 0-10 1-12 7"/>
      <path d="M69 54V31c0-4 3-5 6-4l7 1c4 1 8-2 12-1l9 1c7 2 11-3 14 0v21c0 5-2 7-7 7-7 0-13 4-15 12"/>
      <path class="ab-engrave-light" d="M78 38c-3-5 4-8 8-4l14 9c4 3 10-2 5-6l-7-4m-19 9 17 10c4 3 1 8-4 6l-13-7c-5-3-9 2-4 5l7 4"/>
      <path class="ab-engrave-fine" d="m62 32 5 1m-5 9h5m-4 10 4-1m6-30 1 5m10-5 1 4m10-4v4m11-4 1 4m12 8 5-1m-5 10h5m-6 10 4 1"/> `,
    dialysis: `
      <g transform="rotate(-17 92 40)"><path d="M88 7V3h8v4m-8 62v5h8v-5"/>
      <path class="ab-engrave-fill" d="M73 18l7-9h24l7 9v39l-7 11H80l-7-11Z"/>
      <path d="M73 18h38m-38 39h38m-38-32h-9v7h9m38 13h9v7h-9"/>
      <path class="ab-engrave-fine" d="M79 20v35m5-35v35m5-35v35m6-35v35m5-35v35m5-35v35"/>
      <path class="ab-engrave-light" d="M84 21v32m11-32v32"/></g> `,
    metabolism: `
      <g transform="rotate(-15 92 40)"><path class="ab-engrave-fill" d="M49 40c0-18 21-26 45-25 25 1 42 14 41 29-2 17-25 24-47 21-24-3-39-11-39-25Z"/>
      <path d="M56 40c-1-10 9-17 18-18 6-1 3 9 9 11 6 3 7-11 12-11s3 17 9 17c6 1 7-12 12-10 10 4 15 13 9 19-4 5-9-2-14 1-5 4 0 10-6 10-6 1-6-12-11-13-8-1-6 13-11 11-6-1-6-13-11-14-6-1-8 6-13 2Z"/>
      <path class="ab-engrave-light" d="M74 22c6-1 3 9 9 11 6 3 7-11 12-11s3 17 9 17"/></g> `,
    balance: `
      <path class="ab-engrave-fill" d="M82 67h20l5 4H77Z"/><path d="M92 19v47m-5-49 5-8 5 8-5 7Zm-32 10 35-8 35 8"/>
      <path class="ab-engrave-fine" d="m57 28-12 22h24L57 28Zm70 0-12 22h24l-12-22Z"/>
      <path class="ab-engrave-fill" d="M44 51h26q-12 17-26 0Zm70 0h26q-12 17-26 0Z"/>
      <path class="ab-engrave-light" d="m58 26 34-7 34 7"/> `
  };

  function illustrate(figure, motif) {
    if (!Object.hasOwn(figures, motif)) return;
    const plate = document.createElement('div');
    plate.className = 'ab-engraving';
    plate.dataset.motif = motif;
    plate.setAttribute('aria-hidden', 'true');
    plate.innerHTML = `<svg viewBox="0 0 184 78" fill="none" stroke="currentColor" stroke-width="1.7"
      stroke-linejoin="round" stroke-linecap="round" focusable="false">
      <g class="ab-engrave-graticule"><path d="M6 39h29m114 0h29M23 36v6m139-6v6"/><ellipse cx="92" cy="39" rx="67" ry="34" stroke-dasharray="1 6"/></g>
      ${figures[motif]}</svg>`;
    figure.append(plate);
  }

  window.NQChamberInstruments = Object.freeze({ illustrate });
})();
